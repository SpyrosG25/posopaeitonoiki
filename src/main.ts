import '@fontsource-variable/commissioner/wght.css'
import './style.css'
import { classKnown, emptyHouse, isComplete, yearlyCost } from './calc'
import type { House, YearlyCost } from './calc'
import { BUILDING, HEATING, HOT_WATER, PRICES_AS_OF } from './data'
import type { Building, Heating, Water } from './data'
import { escapeHtml, euro, parseNumber, roundTogether } from './format'
import { readListing } from './listing'
import { count } from './count'
import { landlordMessage } from './message'
import { AREA_NAMES, PLACES, placesIn, toPlace } from './places'
import type { Area, Place } from './places'
import { questions } from './questions'
import { rank, targets } from './rank'
import { decode, encode } from './share'

const pictures = import.meta.glob<string>('./buildings/*.webp', { eager: true, import: 'default' })
/** Τρία κτίρια που εναλλάσσονται: απόγευμα, νύχτα, νύχτα με φώτα. */
const picture = (side: number, look: 'day' | 'dark' | 'lit') => pictures[`./buildings/${side % 3}-${look}.webp`]

const LETTER = [...'ΑΒΓΔΕΖ']
const MAX = LETTER.length

/** Πεδία που μπορεί να βρει η αγγελία ή να συμπληρώσει ο χρήστης. */
type Field = 'rent' | 'area' | 'heating' | 'building' | 'charges' | 'heatingBill' | 'heatingInCharges' | 'exposed' | 'cooling' | 'water' | 'people'
const FIELDS: Field[] = ['rent', 'area', 'heating', 'building', 'charges', 'heatingBill', 'heatingInCharges', 'exposed', 'water']

interface Entry {
  house: House
  place: Place
  /** Ό,τι έγραψε ο χρήστης στα αριθμητικά πεδία, όπως το έγραψε */
  typed: Partial<Record<Field, string>>
  /** Τα πεδία που βρέθηκαν στην αγγελία: τα δείχνουμε μαζεμένα, δεν τα ξαναζητάμε */
  found: Field[]
  url: string | null
  /** Επιλογές που πάτησε ο χρήστης, ακόμα κι αν πάτησε «Δεν ξέρω» */
  answered: Field[]
  /** Είναι ανοιχτό το πεδίο για την αγγελία */
  pasting: boolean
  editing: boolean
  message: string
}
/** Θέση στη λίστα: 0 = σπίτι Α */
type Side = number
interface State { tab: Side; done: boolean; entries: Entry[] }

const newEntry = (place: Place = 'athens'): Entry => ({ house: emptyHouse(), place, typed: {}, found: [], url: null, answered: [], pasting: false, editing: false, message: '' })
/** Επόμενο σπίτι: ίδια περιοχή και ίδιοι άνθρωποι με το προηγούμενο. */
function another(): Entry {
  const last = state.entries.at(-1)
  const e = newEntry(last?.place)
  e.house.people = last?.house.people ?? null
  e.house.cooling = last?.house.cooling ?? null
  return e
}
const newState = (place?: Place): State => ({ tab: 0, done: false, entries: [newEntry(place), newEntry(place)] })

const STORAGE = 'posopaeitonoiki:3'
/** Σύγκριση που άνοιξε από σύνδεσμο. Μένει στον σύνδεσμο, ώστε να μη σβήσει τα δικά σου σπίτια. */
let borrowed = false
let state = fromLink() ?? load() ?? newState()

function fromLink(): State | null {
  const list = decode(location.hash, MAX)
  borrowed = list !== null
  return list && { tab: 0, done: true, entries: list.map(({ place, house }) => ({ ...newEntry(place), house })) }
}
const complete = () => state.entries.filter((e) => isComplete(e.house))

function load(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as State | null
    // Παλιότερα η περιοχή ήταν μία για όλα τα σπίτια.
    s?.entries?.forEach((e) => { e.place = toPlace(e.place ?? (e as { region?: string }).region) ?? 'athens'; 
      const { solar, ...h } = e.house as House & { solar?: boolean }
      e.house = { ...emptyHouse(), ...h, water: h.water ?? (solar ? 'solar' : 'unknown') }
      e.answered ??= []
      e.pasting = false
    })
    const valid = s && s.entries?.length >= 1 && s.entries.length <= MAX && s.tab < s.entries.length &&
      s.entries.every((e) => e.house.water in HOT_WATER && e.house.heating in HEATING && e.house.building in BUILDING && Array.isArray(e.found))
    return valid ? s : null
  } catch { return null }
}
function save() {
  if (borrowed) {
    if (complete().length) history.replaceState(history.state, '', `#${encode(complete())}`)
    return
  }
  try { localStorage.setItem(STORAGE, JSON.stringify(state)) } catch { /* ιδιωτική περιήγηση */ }
}

/**
 * Δύο σελίδες: η φόρμα και το αποτέλεσμα. Η σελίδα γράφεται στο ιστορικό του browser,
 * ώστε το «πίσω» να γυρίζει από το αποτέλεσμα στη φόρμα.
 */
type View = 'form' | 'result'
let view: View = borrowed || history.state?.view === 'result' ? 'result' : 'form'
if (!complete().length) view = 'form'
history.replaceState({ view }, '')

function open(to: View) {
  if (view !== to) history.pushState({ view: to }, '')
  view = to
  render()
  scrollTo(0, 0)
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null
const sides = (): Side[] => state.entries.map((_, i) => i)
const untouched = ({ house: h, answered }: Entry) =>
  h.rent === null && h.area === null && h.charges === null && h.heatingBill === null && !answered.length

/* ---------- φόρμα ---------- */

function summary(h: House, f: Field): string {
  switch (f) {
    case 'rent': return euro(h.rent ?? 0)
    case 'area': return `${h.area} τ.μ.`
    case 'heating': return HEATING[h.heating].label
    case 'building': return BUILDING[h.building].label
    case 'charges': return `κοινόχρηστα ${euro(h.charges ?? 0)}`
    case 'heatingBill': return `θέρμανση ${euro(h.heatingBill ?? 0)} τον χειμώνα`
    case 'heatingInCharges': return 'θέρμανση στα κοινόχρηστα'
    case 'exposed': return 'τελευταίος όροφος ή πιλοτή'
    case 'people': return `${h.people} άτομα`
    case 'cooling': return h.cooling ? 'ψύξη το καλοκαίρι' : 'χωρίς ψύξη'
    case 'water': return `ζεστό νερό: ${HOT_WATER[h.water].label.toLowerCase()}`
  }
}

const EXPOSED_LABEL = 'Τελευταίος όροφος ή πάνω από πιλοτή'

const numberInput = (s: Side, f: Field, label: string, hint: string) =>
  `<div><label class="label" for="${f}${s}">${label} <i>${hint}</i></label><input id="${f}${s}" data-side="${s}" data-field="${f}" inputmode="decimal" autocomplete="off"><p class="check" id="check-${f}${s}" role="status"></p></div>`

const chip = (s: Side, f: 'heating' | 'building' | 'water' | 'people' | 'cooling', value: string, label: string) =>
  `<label class="${value}"><input type="radio" name="${f}${s}" value="${value}" data-side="${s}" data-field="${f}"><span>${label}</span></label>`

function fieldHtml(s: Side, f: Field): string {
  switch (f) {
    case 'rent': return numberInput(s, f, 'Ενοίκιο', '€/μήνα')
    case 'area': return numberInput(s, f, 'Εμβαδόν', 'τ.μ.')
    case 'charges': return numberInput(s, f, 'Κοινόχρηστα', '€/μήνα')
    case 'heatingBill': return numberInput(s, f, 'Θέρμανση πέρσι', '€ τον χειμώνα')
    case 'heating':
      return `<fieldset><legend class="label">Θέρμανση</legend><div class="chips">${
        Object.entries(HEATING).map(([k, v]) => chip(s, 'heating', k, v.label)).join('')}</div></fieldset>`
    case 'building':
      return `<fieldset><legend class="label">Ενεργειακή κλάση</legend><div class="chips scale">${
        ([['classA', 'Α'], ['classB', 'Β'], ['classC', 'Γ'], ['classD', 'Δ'], ['classE', 'Ε'], ['classZ', 'Ζ'], ['classH', 'Η']] as const)
          .map(([k, l]) => chip(s, 'building', k, l)).join('')
      }</div><p class="label"><i>ή έτος κατασκευής, αν δεν τη γράφει</i></p><div class="chips">${
        ([['pre1980', 'Πριν το 1980'], ['from1980', '1980–2010'], ['post2010', 'Μετά το 2010'], ['unknown', 'Δεν ξέρω']] as const)
          .map(([k, l]) => chip(s, 'building', k, l)).join('')}</div></fieldset>`
    case 'heatingInCharges': return toggle(s, f, 'Θέρμανση μέσα στα κοινόχρηστα')
    case 'exposed': return toggle(s, f, EXPOSED_LABEL)
    case 'water':
      return `<fieldset><legend class="label">Ζεστό νερό</legend><div class="chips">${
        Object.entries(HOT_WATER).map(([k, v]) => chip(s, 'water', k, v.label)).join('')}</div></fieldset>`
    case 'cooling':
      return `<fieldset><legend class="label">Κλιματιστικό το καλοκαίρι <i>για δροσιά, ό,τι θέρμανση κι αν έχει</i></legend><div class="chips yesno">${
        chip(s, 'cooling', 'yes', 'Θα το ανάβω')}${chip(s, 'cooling', 'no', 'Όχι')}</div></fieldset>`
    case 'people':
      return `<fieldset><legend class="label">Πόσοι θα μένετε; <i>για το ζεστό νερό</i></legend><div class="chips scale people">${
        [1, 2, 3, 4, 5].map((n) => chip(s, 'people', String(n), n === 5 ? '5+' : String(n))).join('')}</div></fieldset>`
  }
}
const toggle = (s: Side, f: Field, label: string): string =>
  `<label class="tick"><input type="checkbox" id="${f}${s}" data-side="${s}" data-field="${f}"><span>${label}</span></label>`

const placeOptions = (place: Place) =>
  placesIn(PLACES[place].area).map((p) => `<option value="${p}"${p === place ? ' selected' : ''}>${PLACES[p].label}</option>`).join('')
function placeHtml(s: Side): string {
  const { place } = state.entries[s]
  return `<fieldset><legend class="label">Περιοχή <i>αλλάζει πολύ τη θέρμανση</i></legend><div class="where">
    <select id="area-name${s}" data-side="${s}" data-field="region" aria-label="Περιφέρεια">${
      AREA_NAMES.map((a) => `<option${a === PLACES[place].area ? ' selected' : ''}>${a}</option>`).join('')}</select>
    <select id="place${s}" data-side="${s}" data-field="place" aria-label="Πόλη ή περιοχή">${placeOptions(place)}</select></div>
    <p class="hint">Αν δεν το βρίσκεις, διάλεξε το κοντινότερο με παρόμοιο υψόμετρο.</p></fieldset>`
}

const button = (action: string, s: Side, label: string, cls = 'primary') =>
  `<button class="${cls}" data-action="${action}" data-side="${s}">${label}</button>`

/** Δύο πεδία δίπλα δίπλα, ή ένα μόνο του αν το άλλο βρέθηκε στην αγγελία. */
function pair(s: Side, ask: Field[], ...fields: Field[]): string {
  const html = fields.filter((f) => ask.includes(f)).map((f) => fieldHtml(s, f))
  return html.length ? `<div class="pair">${html.join('')}</div>` : ''
}

/* ---------- πολυκατοικία με τα ποσά πάνω της ---------- */

type Part = 'rent' | 'charges' | 'heating' | 'cooling' | 'water'
/** Σε ποιο σημείο κάθε κτιρίου δείχνει το ποσό: x, y και ύψος της ετικέτας. */
const SPOTS: Record<Part, readonly [x: number, y: number, label: number]>[] = [
  { water: [545, 262, 190], cooling: [571, 362, 332], heating: [618, 440, 474], rent: [614, 625, 616], charges: [505, 800, 758] },
  { water: [584, 150, 112], cooling: [633, 303, 266], heating: [622, 467, 420], rent: [614, 600, 574], charges: [507, 783, 728] },
  { water: [490, 345, 200], cooling: [553, 455, 339], heating: [597, 530, 478], rent: [597, 625, 617], charges: [488, 810, 756] },
]
const PARTS: [Part, string][] = [['water', 'ζεστό νερό'], ['cooling', 'ψύξη'], ['heating', 'θέρμανση'], ['rent', 'ενοίκιο'], ['charges', 'κοινόχρηστα']]

/** Όσα ξέρουμε ως τώρα, σε € τον μήνα. null = δεν έχει απαντηθεί. */
function known(e: Entry): Record<Part, number | null> {
  const h = e.house
  const c = yearlyCost(h, e.place)
  const said = (f: 'heating' | 'water') => (state.done && isComplete(h)) || h[f] !== 'unknown' || e.answered.includes(f)
  return {
    rent: h.rent || null,
    charges: h.charges,
    heating: h.heatingInCharges || h.heatingBill !== null || (h.area && said('heating')) ? c.heating.mid / 12 : null,
    cooling: h.area && (h.cooling !== null || state.done) ? c.cooling.mid / 12 : null,
    water: said('water') && !untouched(e) ? c.hotWater.mid / 12 : null,
  }
}
const sum = (k: Record<Part, number | null>) => PARTS.reduce((n, [p]) => n + (k[p] ?? 0), 0)

function stageHtml(s: Side): string {
  return `<svg class="stage" viewBox="110 30 960 915" aria-hidden="true"><image href="${picture(s, 'day')}" width="780" height="960"/>${
    PARTS.map(([p, label]) => {
      const [x, y, at] = SPOTS[s % 3][p]
      return `<g id="${p}-at${s}"><path d="M${x} ${y}L${x + (770 - x) * 0.45} ${at}H786"/><circle cx="${x}" cy="${y}" r="8"/>
        <text class="what" x="800" y="${at - 17}">${label}</text><text class="much" x="799" y="${at + 46}"></text></g>`
    }).join('')}</svg>`
}

/** Γράφει τα ποσά πάνω στα κτίρια και στις κάρτες, και δείχνει ποιο προηγείται. */
function renderAmounts() {
  const all = state.entries.map(known)
  const started = sides().filter((s) => all[s].rent !== null)
  const shape = (s: Side) => PARTS.map(([p]) => all[s][p] !== null).join()
  // Συγκρίνουμε μόνο όταν ξέρουμε τα ίδια πράγματα για όλα.
  const fair = started.length > 1 && started.every((s) => shape(s) === shape(started[0]))
  const totals = started.map((s) => sum(all[s])).sort((a, b) => a - b)
  const ahead = fair && totals[1] - totals[0] >= 5 ? started.find((s) => sum(all[s]) === totals[0]) : undefined

  for (const s of sides()) {
    const shown = roundTogether(PARTS.map(([p]) => all[s][p] ?? 0))
    for (const [i, [p]] of PARTS.entries()) {
      const g = $(`${p}-at${s}`)
      const n = all[s][p]
      const text = n === null ? 'πόσο;' : p === 'heating' && state.entries[s].house.heatingInCharges ? 'μέσα' : euro(shown[i])
      const el = g.querySelector('.much')!
      if (el.textContent !== text) {
        // Στο πρώτο γέμισμα δεν κινείται τίποτα, μόνο όταν αλλάζει κάτι από τον χρήστη.
        g.classList.remove('new')
        if (el.textContent && n !== null) { void g.getBoundingClientRect(); g.classList.add('new') }
        el.textContent = text
      }
      g.classList.toggle('ask', n === null)
    }
    const full = PARTS.every(([p]) => all[s][p] !== null)
    const label = all[s].rent === null ? '' : `${ahead === s ? 'φτηνότερο ' : ''}${full ? 'τον μήνα' : 'μέχρι στιγμής'}`
    const amount = all[s].rent === null ? 'πόσο;' : euro(sum(all[s]))
    $(`sum${s}`).innerHTML = `<span>${label}</span><b>${amount}</b>`
    $(`tab${s}`).innerHTML = `Σπίτι ${LETTER[s]}<b>${amount}</b>`
    for (const id of ['sum', 'tab']) $(`${id}${s}`).classList.toggle('ahead', ahead === s)
  }
  $('ahead').textContent = ahead === undefined ? '' : `Μέχρι στιγμής φτηνότερο: Σπίτι ${LETTER[ahead]}`
  $('compare').textContent = started.length > 1 ? 'Δες ποιο συμφέρει' : 'Δες πόσο βγαίνει'
}

/** Φτιάχνει από την αρχή τις πολυκατοικίες και τις κάρτες, όταν αλλάζει το πλήθος τους. */
function build() {
  const n = state.entries.length
  $('houses').style.setProperty('--n', String(n))
  $('houses').classList.toggle('many', n > 2)
  $('tabs').innerHTML = sides().map((s) => `<button id="tab${s}" data-action="tab" data-side="${s}" data-tone="${s % 3}"></button>`).join('') +
    (n < MAX ? `<button class="plus" data-action="add" aria-label="Πρόσθεσε σπίτι ${LETTER[n]}">+</button>` : '')
  $('street').innerHTML = sides().map((s) => `<div class="house" id="house${s}" style="--i:${s + 1}">${stageHtml(s)}</div>`).join('')
  $('cards').innerHTML = sides().map((s) => `<section class="entry" id="entry${s}" data-tone="${s % 3}" style="--i:${s + 1}" aria-labelledby="name${s}">
    <div class="head"><h2 id="name${s}">Σπίτι ${LETTER[s]}</h2><div class="sum" id="sum${s}"></div></div><div class="form" id="form${s}"></div></section>`).join('')
  sides().forEach(renderEntry)
  $('add').hidden = n >= MAX
  $('add').textContent = `+ Πρόσθεσε σπίτι ${LETTER[n] ?? ''}`
  render()
}

function renderEntry(s: Side) {
  const e = state.entries[s]
  const el = $(`form${s}`)
  const ask = FIELDS.filter((f) => e.editing || !e.found.includes(f))
  const hasListing = e.found.length > 0 || e.url !== null
  const following = state.entries.findIndex((x, i) => i > s && untouched(x))
  const kept = find<HTMLTextAreaElement>(`listing${s}`)?.value ?? ''

  const listing = hasListing ? `<div class="found">
      ${e.found.length ? `<ul>${e.found.map((f) => `<li>${escapeHtml(summary(e.house, f))}</li>`).join('')}</ul>` : ''}
      <div>${e.found.length ? button('edit', s, e.editing ? 'Εντάξει' : 'Διόρθωση', 'text') : ''}
      ${e.url ? `<a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">Άνοιγμα</a>` : ''}
      ${button('reset', s, 'Άλλη αγγελία', 'text')}</div></div>`
    : e.pasting ? `<div class="paste"><label class="label" for="listing${s}">Κείμενο της αγγελίας <i>αντέγραψε όλη τη σελίδα και επικόλλησέ τη εδώ</i></label>
      <textarea id="listing${s}" data-side="${s}" placeholder="Επικόλληση" autocomplete="off"></textarea>
      <div>${button('read', s, 'Συμπλήρωσε τα στοιχεία', 'primary')}${button('close-paste', s, 'Κλείσιμο', 'text')}</div></div>`
    : `<button class="have" data-action="paste" data-side="${s}">Έχεις αγγελία; <u>Επικόλλησέ τη</u></button>`

  el.innerHTML = `
    ${listing}
    <p class="message" role="status">${escapeHtml(e.message)}</p>
    ${e.found.length && !e.editing ? '<h3>Συμπλήρωσε όσα λείπουν</h3>' : ''}
    ${placeHtml(s)}
    ${pair(s, ask, 'rent', 'area')}
    ${pair(s, ask, 'charges', 'heatingInCharges')}
    ${ask.includes('heating') ? fieldHtml(s, 'heating') : ''}
    ${ask.includes('building') ? fieldHtml(s, 'building') : ''}
    ${pair(s, ask, 'heatingBill', 'exposed')}
    ${fieldHtml(s, 'cooling')}
    ${ask.includes('water') ? fieldHtml(s, 'water') : ''}
    ${fieldHtml(s, 'people')}
    ${following > 0
      ? button('forward', s, `Επόμενο: σπίτι ${LETTER[following]}`, 'primary narrow') + button('next', s, 'Δες πόσο βγαίνει τώρα', 'text narrow')
      : button('next', s, 'Δες το αποτέλεσμα', 'primary narrow')}
    ${state.entries.length > 1 ? button('remove', s, 'Αφαίρεση σπιτιού', 'text') : ''}`

  const box = find<HTMLTextAreaElement>(`listing${s}`)
  if (box) box.value = kept
  for (const f of ['rent', 'area', 'charges', 'heatingBill'] as const) {
    const input = find<HTMLInputElement>(`${f}${s}`)
    if (input) input.value = e.typed[f] ?? (e.house[f] === null ? '' : String(e.house[f]).replace('.', ','))
  }
  for (const f of ['heating', 'building', 'water'] as const) {
    const value = e.house[f]
    if (value === 'unknown' && !e.answered.includes(f)) continue
    const radio = el.querySelector<HTMLInputElement>(`input[name="${f}${s}"][value="${value}"]`)
    if (radio) radio.checked = true
  }
  checkPeople(s)
  for (const f of ['heatingInCharges', 'exposed'] as const) {
    const input = find<HTMLInputElement>(`${f}${s}`)
    if (input) input.checked = e.house[f]
  }
  check(s)
}

function checkPeople(s: Side) {
  const { cooling } = state.entries[s].house
  const cool = cooling === null ? null : document.querySelector<HTMLInputElement>(`input[name="cooling${s}"][value="${cooling ? 'yes' : 'no'}"]`)
  if (cool) cool.checked = true
  const input = document.querySelector<HTMLInputElement>(`input[name="people${s}"][value="${state.entries[s].house.people}"]`)
  if (input) input.checked = true
}

/** Ποσά έξω από τα συνηθισμένα δεν τα κόβουμε, απλώς ρωτάμε. */
const USUAL = { rent: [100, 5000], area: [15, 400], charges: [0, 600], heatingBill: [30, 4000] } as const
function check(s: Side) {
  for (const f of ['rent', 'area', 'charges', 'heatingBill'] as const) {
    const el = find(`check-${f}${s}`)
    const n = state.entries[s].house[f]
    const odd = n !== null && (n < USUAL[f][0] || n > USUAL[f][1])
    if (el) el.textContent = odd ? `Σίγουρα ${n.toLocaleString('el-GR')} ${f === 'area' ? 'τ.μ.' : f === 'heatingBill' ? '€ τον χειμώνα' : '€ τον μήνα'};` : ''
  }
}

function readEntry(s: Side) {
  const input = $<HTMLTextAreaElement>(`listing${s}`).value.trim()
  if (!input) {
    state.entries[s].message = 'Επικόλλησε πρώτα το κείμενο της αγγελίας.'
    return renderEntry(s)
  }
  const { found, url } = readListing(input)
  const e = newEntry(state.entries[s].place)
  e.house.people = state.entries[s].house.people
  e.house.cooling = state.entries[s].house.cooling
  Object.assign(e.house, found)
  e.found = FIELDS.filter((f) => found[f] !== undefined)
  e.url = url
  if (!e.found.length) {
    e.message = url
      ? 'Αυτό το σάιτ δεν αφήνει να διαβαστεί η αγγελία από τον σύνδεσμο. Συμπλήρωσε τα στοιχεία ή επικόλλησε το κείμενό της.'
      : 'Δεν βρήκα στοιχεία σε αυτό το κείμενο. Συμπλήρωσέ τα εσύ.'
  }
  state.entries[s] = e
  renderEntry(s)
  render()
}

/* ---------- αποτέλεσμα ---------- */

let shareText = ''
/** Σπίτι → ενοίκιο από το οποίο και κάτω συμφέρει */
let offers = new Map<Side, number>()

function render() {
  save()
  for (const s of sides()) {
    const active = state.tab === s
    $(`tab${s}`).setAttribute('aria-pressed', String(active))
    for (const id of ['tab', 'house', 'entry']) $(`${id}${s}`).classList.toggle('active', active)
  }
  renderAmounts()
  for (const s of sides()) {
    const box = find<HTMLInputElement>(`exposed${s}`)
    if (!box) continue
    box.disabled = classKnown(state.entries[s].house)
    box.nextElementSibling!.textContent = box.disabled ? 'Ο όροφος μετράει ήδη στην κλάση' : EXPOSED_LABEL
  }

  // Όσα δεν έχουν συμπληρωθεί δεν μπαίνουν στη σύγκριση. Φτάνει και ένα.
  const shown = sides().filter((s) => isComplete(state.entries[s].house))
  if (!shown.length) view = 'form'
  $('result').hidden = view !== 'result'
  $('form').hidden = view !== 'form'
  if (view !== 'result') return

  const house = (s: Side) => state.entries[s].house
  const costs = new Map<Side, YearlyCost>(shown.map((s) => [s, yearlyCost(house(s), state.entries[s].place)]))
  const cost = (s: Side) => costs.get(s)!
  const candidates = shown.map((s) => ({ name: LETTER[s], cost: cost(s) }))
  const r = rank(candidates)
  const deals = targets(candidates, r.order)
  const winner = r.winner === null ? null : shown[r.winner]
  const missing = r.missingCharges === null ? null : shown[r.missingCharges]

  $('verdict').innerHTML = `${escapeHtml(r.title[0])}<em>${escapeHtml(r.title[1])}</em>${escapeHtml(r.title[2])}`
  $('detail').textContent = r.detail
  const fill = $('fill-charges')
  fill.hidden = missing === null
  if (missing !== null) {
    fill.textContent = `Βάλε τα κοινόχρηστα του ${LETTER[missing]}`
    fill.dataset.side = String(missing)
  }

  $('result').style.setProperty('--n', String(shown.length))
  $('result').classList.toggle('duo', shown.length === 2)
  $('night').innerHTML = shown.map((s) => `<img src="${picture(s, winner === s ? 'lit' : 'dark')}" alt="" width="780" height="960">`).join('')
  $('totals').innerHTML = shown.map((s) => `<div class="${winner === s ? 'win' : ''}"><span>Σπίτι ${LETTER[s]}</span><b>${euro(cost(s).total.mid / 12)}</b><span>${
    cost(s).charges === null ? '+ κοινόχρηστα' : 'τον μήνα'}</span>${
    cost(s).winterMonth === null ? '' : `<span class="winter">χειμώνα έως ${euro(cost(s).winterMonth!)}</span>`}${
    button('change', s, 'Αλλαγή', 'text')}</div>`).join('')
  const vacant = sides().find((s) => untouched(state.entries[s])) ?? state.entries.length
  $('more').hidden = vacant >= MAX
  $('more').textContent = shown.length === 1 ? 'Σύγκρινέ το με άλλο σπίτι' : 'Πρόσθεσε κι άλλο σπίτι'
  $('share').textContent = $('share').dataset.label = shown.length === 1 ? 'Στείλε το αποτέλεσμα' : 'Στείλε τη σύγκριση'
  $('restart').textContent = shown.length === 1 ? 'Νέος υπολογισμός' : 'Νέα σύγκριση'

  $('deal').hidden = !deals.length
  $('deals').innerHTML = deals.map((t) =>
    `<li>Το ${candidates[t.index].name} γίνεται φτηνότερο με ενοίκιο κάτω από <b>${euro(t.rent)}</b>, δηλαδή ${euro(t.drop)} λιγότερα.</li>`).join('')

  // Ένα ποσό σε κάθε γραμμή, ώστε να προστίθενται με το μάτι. Το εύρος μπαίνει μόνο στο σύνολο.
  const columns = shown.map((s) => {
    const c = cost(s)
    const n = roundTogether([c.rent, c.charges ?? 0, c.heating.mid, c.cooling.mid, c.hotWater.mid].map((x) => x / 12))
    const season = (year: number, when: string) => (year >= 1 ? `${euro(year)} ${when}` : '')
    return [
      [euro(n[0])],
      [c.charges === null ? 'άγνωστα' : euro(n[1])],
      house(s).heatingInCharges ? ['στα κοινόχρηστα'] : [euro(n[2]), season(c.heating.mid, 'τον χειμώνα')],
      [euro(n[3]), season(c.cooling.mid, 'το καλοκαίρι')],
      [euro(n[4])],
      [euro(c.total.mid / 12), `από ${euro(c.total.low / 12)} έως ${euro(c.total.high / 12)}`],
    ]
  })
  const lines = ['Ενοίκιο', 'Κοινόχρηστα', 'Θέρμανση', 'Ψύξη', 'Ζεστό νερό', 'Σύνολο τον μήνα']
  $('rows').innerHTML = `<table><thead><tr><td></td>${shown.map((s) => `<th scope="col" data-tone="${s % 3}">Σπίτι ${LETTER[s]}</th>`).join('')}</tr></thead><tbody>${
    lines.map((label, i) => `<tr><th scope="row">${label}</th>${columns.map((c) => `<td>${c[i][0]}${c[i][1] ? `<small>${c[i][1]}</small>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`

  $('questions').innerHTML = shown.map((s) => `<section data-tone="${s % 3}"><h3>Σπίτι ${LETTER[s]}</h3><ul>${
    questions(house(s)).map((q) => `<li>${q}</li>`).join('')}</ul>${button('message', s, 'Μήνυμα στον ιδιοκτήτη', 'text')}</section>`).join('')
  offers = new Map(deals.map((t) => [shown[t.index], t.rent]))

  shareText = `${r.title.join('')}. ${r.detail} ${shown.map((s) =>
    `Σπίτι ${LETTER[s]}: ${euro(cost(s).total.mid / 12)}/μήνα${cost(s).charges === null ? ' χωρίς τα κοινόχρηστα' : ''}`).join(', ')} (εκτίμηση με θέρμανση, ψύξη και ζεστό νερό).${
    deals.map((t) => ` Το ${candidates[t.index].name} γίνεται φτηνότερο με ενοίκιο κάτω από ${euro(t.rent)}.`).join('')}`
}

/** Πάει στο πρώτο σπίτι που έχει ανοίξει και του λείπει κάτι. Αλλιώς δείχνει το αποτέλεσμα. */
function next(first: Side) {
  const lacks = (s: Side) => (['rent', 'area'] as const).find((f) => !state.entries[s].house[f])
  const order = [first, ...sides().filter((s) => s !== first)]
  const target = order.find((s) => !untouched(state.entries[s]) && lacks(s)) ?? (sides().every((s) => untouched(state.entries[s])) ? first : undefined)
  if (target !== undefined) {
    const missing = lacks(target) ?? 'rent'
    show(target)
    if (!find(`${missing}${target}`)) { state.entries[target].editing = true; renderEntry(target) }
    const input = $(`${missing}${target}`)
    input.setAttribute('aria-invalid', 'true')
    return input.focus()
  }
  state.done = true
  count('result')
  open('result')
  $('result').focus({ preventScroll: true })
}

function show(s: Side) {
  state.tab = s
  renderEntry(s)
  render()
  const tab = $(`tab${s}`)
  $('tabs').scrollLeft = tab.offsetLeft - ($('tabs').clientWidth - tab.offsetWidth) / 2
}
const motion = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/* ---------- συμβάντα ---------- */

function answer(e: Entry, f: Field) { if (!e.answered.includes(f)) e.answered.push(f) }

document.addEventListener('input', (ev) => {
  const el = ev.target as HTMLInputElement
  const f = el.dataset.field as Field | 'region' | 'place' | undefined
  if (!f) return
  const e = state.entries[Number(el.dataset.side) as Side]
  el.removeAttribute('aria-invalid')
  switch (f) {
    case 'rent': case 'area': case 'charges': case 'heatingBill':
      e.typed[f] = el.value
      e.house[f] = parseNumber(el.value)
      check(Number(el.dataset.side))
      break
    case 'region': case 'place':
      e.place = f === 'place' ? el.value as Place : placesIn(el.value as Area)[0]
      if (f === 'region') $(`place${el.dataset.side}`).innerHTML = placeOptions(e.place)
      // Συνήθως ψάχνεις στην ίδια περιοχή: την παίρνουν και τα σπίτια που δεν έχεις ανοίξει.
      state.entries.filter(untouched).forEach((x) => { x.place = e.place })
      break
    case 'heating': e.house.heating = el.value as Heating; answer(e, f); break
    case 'building': e.house.building = el.value as Building; answer(e, f); break
    case 'cooling':
      e.house.cooling = el.value === 'yes'
      // Ίδια συνήθεια και στα υπόλοιπα, εκτός αν έχει απαντηθεί κάτι άλλο.
      state.entries.forEach((x) => { x.house.cooling ??= e.house.cooling })
      sides().forEach(checkPeople)
      break
    case 'people':
      // Ίδιοι άνθρωποι, όποιο σπίτι κι αν διαλέξουν.
      state.entries.forEach((x) => { x.house.people = +el.value })
      sides().forEach(checkPeople)
      break
    case 'water': e.house.water = el.value as Water; answer(e, f); break
    default: e.house[f] = el.checked
  }
  render()
})

document.addEventListener('paste', (ev) => {
  const el = ev.target as HTMLElement
  if (el.id?.startsWith('listing')) setTimeout(() => readEntry(Number(el.dataset.side) as Side))
})

document.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]')
  if (!b) return
  const s = Number(b.dataset.side) as Side
  const e = state.entries[s]
  switch (b.dataset.action) {
    case 'tab': return show(s)
    case 'read': return readEntry(s)
    case 'next': return next(s)
    case 'forward': {
      const lacking = (['rent', 'area'] as const).find((f) => !e.house[f])
      if (lacking) return next(s)
      show(state.entries.findIndex((x, i) => i > s && untouched(x)))
      return $('houses').scrollIntoView({ block: 'start', behavior: motion() })
    }
    case 'message':
      count('message')
      $('letter-title').textContent = `Μήνυμα για το σπίτι ${LETTER[s]}`
      $<HTMLTextAreaElement>('letter-text').value = landlordMessage(e.house, offers.get(s) ?? null)
      return $<HTMLDialogElement>('letter').showModal()
    case 'close-letter': return $<HTMLDialogElement>('letter').close()
    case 'mine':
      history.replaceState(history.state, '', location.pathname)
      borrowed = false
      state = load() ?? newState()
      $('borrowed').hidden = true
      view = complete().length ? 'result' : 'form'
      history.replaceState({ view }, '')
      build()
      return scrollTo(0, 0)
    case 'remove':
      state.entries.splice(s, 1)
      state.tab = Math.min(state.tab, state.entries.length - 1)
      return build()
    case 'add': return add()
    case 'change': return edit(s)
    case 'home': return open('form')
    case 'paste': e.pasting = true; renderEntry(s); return $(`listing${s}`).focus()
    case 'close-paste': e.pasting = false; e.message = ''; return renderEntry(s)
    case 'edit': e.editing = !e.editing; return renderEntry(s)
    case 'reset': state.entries[s] = { ...newEntry(e.place), pasting: true }; Object.assign(state.entries[s].house, { people: e.house.people, cooling: e.house.cooling }); renderEntry(s); render(); return $(`listing${s}`).focus()
  }
})

$('fill-charges').addEventListener('click', () => {
  const s = Number($('fill-charges').dataset.side)
  open('form')
  if (!find(`charges${s}`)) state.entries[s].editing = true
  show(s)
  $(`charges${s}`).scrollIntoView({ block: 'center', behavior: motion() })
  $(`charges${s}`).focus({ preventScroll: true })
})
function add() {
  if (state.entries.length >= MAX) return
  state.entries.push(another())
  build()
  show(state.entries.length - 1)
  $(`rent${state.entries.length - 1}`).focus({ preventScroll: true })
}
$('add').addEventListener('click', add)

/** Από το αποτέλεσμα πίσω στη φόρμα ενός σπιτιού. */
function edit(s: Side) {
  open('form')
  show(s)
  $(`house${s}`).scrollIntoView({ block: 'start', inline: 'center' })
}
$('more').addEventListener('click', () => {
  const vacant = sides().find((s) => untouched(state.entries[s]))
  if (vacant === undefined) { state.entries.push(another()); build() }
  const s = vacant ?? state.entries.length - 1
  edit(s)
  $(`rent${s}`).focus({ preventScroll: true })
})
$('compare').addEventListener('click', () => next(state.tab))
$('restart').addEventListener('click', () => {
  // Από ξένη σύγκριση γυρνάς στα δικά σου σπίτια, δεν τα σβήνουμε.
  state = borrowed ? load() ?? newState() : newState(state.entries[0].place)
  borrowed = false
  $('borrowed').hidden = true
  open('form')
  history.replaceState(history.state, '', location.pathname)
  build()
})
async function copy(button: HTMLElement, text: string, done = 'Αντιγράφηκε') {
  const label = button.dataset.label ??= button.textContent ?? ''
  try { await navigator.clipboard.writeText(text); button.textContent = done } catch { button.textContent = 'Δεν επιτράπηκε' }
  setTimeout(() => (button.textContent = label), 2200)
}
$('copy').addEventListener('click', () => copy($('copy'), shareText))
$('letter-copy').addEventListener('click', () => copy($('letter-copy'), $<HTMLTextAreaElement>('letter-text').value))
$('letter').addEventListener('click', (ev) => { if (ev.target === $('letter')) $<HTMLDialogElement>('letter').close() })
$('share').addEventListener('click', async () => {
  count('share')
  const url = `${location.origin}${location.pathname}#${encode(complete())}`
  // Στο κινητό ανοίγει το μενού κοινοποίησης, στον υπολογιστή αντιγράφεται ο σύνδεσμος.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { return await navigator.share({ title: 'Πόσο Πάει το Νοίκι;', url }) }
    catch (e) { if ((e as DOMException).name === 'AbortError') return }
  }
  await copy($('share'), url, 'Ο σύνδεσμος αντιγράφηκε')
})
addEventListener('popstate', () => {
  if (!history.state?.view) return
  view = history.state.view
  render()
  scrollTo(0, 0)
})
// Άλλος σύνδεσμος στην ίδια καρτέλα. Όταν η αλλαγή είναι δική μας, υπάρχει το view.
addEventListener('hashchange', () => { if (!history.state?.view) location.reload() })

$('as-of').textContent = PRICES_AS_OF
$('borrowed').hidden = !borrowed
build()
if (borrowed) count('opened-shared')
