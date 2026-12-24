import '@fontsource-variable/commissioner/wght.css'
import './style.css'
import { emptyHouse, isComplete, yearlyCost } from './calc'
import type { Estimate, House, YearlyCost } from './calc'
import { BUILDING, HEATING, PRICES_AS_OF } from './data'
import type { Building, Heating } from './data'
import { escapeHtml, euro, parseNumber } from './format'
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
type Field = 'rent' | 'area' | 'heating' | 'building' | 'charges' | 'heatingBill' | 'heatingInCharges' | 'exposed' | 'solar'
const FIELDS: Field[] = ['rent', 'area', 'heating', 'building', 'charges', 'heatingBill', 'heatingInCharges', 'exposed', 'solar']

interface Entry {
  house: House
  place: Place
  /** Ό,τι έγραψε ο χρήστης στα αριθμητικά πεδία, όπως το έγραψε */
  typed: Partial<Record<Field, string>>
  /** Τα πεδία που βρέθηκαν στην αγγελία: τα δείχνουμε μαζεμένα, δεν τα ξαναζητάμε */
  found: Field[]
  url: string | null
  /** false = περιμένουμε σύνδεσμο, true = φόρμα */
  open: boolean
  editing: boolean
  message: string
}
/** Θέση στη λίστα: 0 = σπίτι Α */
type Side = number
interface State { tab: Side; done: boolean; entries: Entry[] }

const newEntry = (place: Place = 'athens'): Entry => ({ house: emptyHouse(), place, typed: {}, found: [], url: null, open: false, editing: false, message: '' })
const newState = (place?: Place): State => ({ tab: 0, done: false, entries: [newEntry(place), newEntry(place)] })

const STORAGE = 'posopaeitonoiki:3'
/** Σύγκριση που άνοιξε από σύνδεσμο. Μένει στον σύνδεσμο, ώστε να μη σβήσει τα δικά σου σπίτια. */
let borrowed = false
let state = fromLink() ?? load() ?? newState()

function fromLink(): State | null {
  const list = decode(location.hash, MAX)
  borrowed = list !== null
  return list && { tab: 0, done: true, entries: list.map(({ place, house }) => ({ ...newEntry(place), house, open: true })) }
}
const complete = () => state.entries.filter((e) => isComplete(e.house))

function load(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as State | null
    // Παλιότερα η περιοχή ήταν μία για όλα τα σπίτια.
    s?.entries?.forEach((e) => { e.place = toPlace(e.place ?? (e as { region?: string }).region) ?? 'athens'; e.house = { ...emptyHouse(), ...e.house } })
    const valid = s && s.entries?.length >= 1 && s.entries.length <= MAX && s.tab < s.entries.length &&
      s.entries.every((e) => e.house.heating in HEATING && e.house.building in BUILDING && Array.isArray(e.found))
    return valid ? s : null
  } catch { return null }
}
function save() {
  if (borrowed) {
    if (complete().length) history.replaceState(null, '', `#${encode(complete())}`)
    return
  }
  try { localStorage.setItem(STORAGE, JSON.stringify(state)) } catch { /* ιδιωτική περιήγηση */ }
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null
const sides = (): Side[] => state.entries.map((_, i) => i)
const untouched = (e: Entry) => !e.open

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
    case 'solar': return 'ηλιακός'
  }
}

const numberInput = (s: Side, f: Field, label: string, hint: string) =>
  `<div><label class="label" for="${f}${s}">${label} <i>${hint}</i></label><input id="${f}${s}" data-side="${s}" data-field="${f}" inputmode="decimal" autocomplete="off"><p class="check" id="check-${f}${s}" role="status"></p></div>`

const chip = (s: Side, f: 'heating' | 'building', value: string, label: string) =>
  `<label class="${value}"><input type="radio" name="${f}${s}" value="${value}" data-side="${s}" data-field="${f}"><span>${label}</span></label>`

function fieldHtml(s: Side, f: Field): string {
  switch (f) {
    case 'rent': return numberInput(s, f, 'Ενοίκιο', '€/μήνα')
    case 'area': return numberInput(s, f, 'Εμβαδόν', 'τ.μ.')
    case 'charges': return numberInput(s, f, 'Κοινόχρηστα', '€/μήνα, αν τα ξέρεις')
    case 'heatingBill': return numberInput(s, f, 'Θέρμανση πέρσι', '€ όλο τον χειμώνα, αν το ξέρεις')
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
    case 'exposed': return toggle(s, f, 'Τελευταίος όροφος ή πάνω από πιλοτή')
    case 'solar': return toggle(s, f, 'Ηλιακός θερμοσίφωνας')
  }
}
const toggle = (s: Side, f: Field, label: string): string =>
  `<label><input type="checkbox" id="${f}${s}" data-side="${s}" data-field="${f}"><span>${label}</span></label>`

const placeOptions = (place: Place) =>
  placesIn(PLACES[place].area).map((p) => `<option value="${p}"${p === place ? ' selected' : ''}>${PLACES[p].label}</option>`).join('')
function placeHtml(s: Side): string {
  const { place } = state.entries[s]
  return `<fieldset><legend class="label">Πού είναι το σπίτι; <i>αλλάζει πολύ τη θέρμανση</i></legend><div class="where">
    <select id="area-name${s}" data-side="${s}" data-field="region" aria-label="Περιφέρεια">${
      AREA_NAMES.map((a) => `<option${a === PLACES[place].area ? ' selected' : ''}>${a}</option>`).join('')}</select>
    <select id="place${s}" data-side="${s}" data-field="place" aria-label="Πόλη ή περιοχή">${placeOptions(place)}</select></div>
    <p class="hint">Αν δεν το βρίσκεις, διάλεξε το κοντινότερο με παρόμοιο υψόμετρο.</p></fieldset>`
}

const button = (action: string, s: Side, label: string, cls = 'primary') =>
  `<button class="${cls}" data-action="${action}" data-side="${s}">${label}</button>`

/** Ενοίκιο και εμβαδόν δίπλα δίπλα όταν ζητάμε και τα δύο. */
function pair(s: Side, fields: Field[]): string {
  const both = fields.includes('rent') && fields.includes('area')
  const rest = both ? fields.filter((f) => f !== 'rent' && f !== 'area') : fields
  return (both ? `<div class="pair">${fieldHtml(s, 'rent')}${fieldHtml(s, 'area')}</div>` : '') + rest.map((f) => fieldHtml(s, f)).join('')
}

/** Φτιάχνει από την αρχή τις πολυκατοικίες και τις κάρτες, όταν αλλάζει το πλήθος τους. */
function build() {
  $('houses').style.setProperty('--n', String(state.entries.length))
  $('street').innerHTML = sides().map((s) => `<button class="house" id="tab${s}" data-action="tab" data-side="${s}" data-tone="${s % 3}" style="--i:${s + 1}">
    <img src="${picture(s, 'day')}" alt="" width="780" height="960"><span class="sign" id="sign${s}"></span></button>`).join('')
  $('cards').innerHTML = sides().map((s) => `<section class="entry" id="entry${s}" data-tone="${s % 3}" style="--i:${s + 1}" aria-label="Σπίτι ${LETTER[s]}"></section>`).join('')
  sides().forEach(renderEntry)
  $('add').hidden = state.entries.length >= MAX
  $('add').textContent = `Πρόσθεσε σπίτι ${LETTER[state.entries.length] ?? ''}`
  render()
}

function renderEntry(s: Side) {
  const e = state.entries[s]
  const el = $(`entry${s}`)
  const message = `<p class="message" role="status">${escapeHtml(e.message)}</p>`

  if (!e.open) {
    const kept = find<HTMLTextAreaElement>(`listing${s}`)?.value ?? ''
    el.innerHTML = `<div><label class="label" for="listing${s}">Κείμενο της αγγελίας <i>αντέγραψε όλη τη σελίδα και επικόλλησέ τη εδώ</i></label>
      <textarea id="listing${s}" data-side="${s}" placeholder="Επικόλληση" autocomplete="off"></textarea></div>
      ${message}${button('read', s, 'Συνέχεια')}${button('manual', s, 'Τα γράφω εγώ', 'text')}
      ${state.entries.length > 2 ? button('remove', s, 'Αφαίρεση σπιτιού', 'text') : ''}`
    $<HTMLTextAreaElement>(`listing${s}`).value = kept
    return
  }

  const ask = FIELDS.filter((f) => e.editing || !e.found.includes(f))
  const toggles = ask.filter((f) => f === 'heatingInCharges' || f === 'exposed' || f === 'solar')
  const main = ask.filter((f) => !(toggles as Field[]).includes(f))
  const hasListing = e.found.length > 0 || e.url !== null
  const following = state.entries.findIndex((x, i) => i > s && untouched(x))

  el.innerHTML = `
    ${hasListing ? `<div class="found">
      ${e.found.length ? `<ul>${e.found.map((f) => `<li>${escapeHtml(summary(e.house, f))}</li>`).join('')}</ul>` : ''}
      <div>${e.found.length ? button('edit', s, e.editing ? 'Εντάξει' : 'Διόρθωση', 'text') : ''}
      ${e.url ? `<a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">Άνοιγμα</a>` : ''}
      ${button('reset', s, 'Άλλη αγγελία', 'text')}</div></div>` : ''}
    ${message}
    ${e.found.length && !e.editing ? '<h3>Συμπλήρωσε όσα λείπουν</h3>' : ''}
    ${placeHtml(s)}
    ${pair(s, main)}
    ${toggles.length ? `<fieldset><legend class="label">Ισχύει κάτι από αυτά;</legend><div class="chips ticks">${toggles.map((f) => fieldHtml(s, f)).join('')}</div></fieldset>` : ''}
    ${following > 0
      ? button('forward', s, `Επόμενο: σπίτι ${LETTER[following]}`, 'primary narrow') + button('next', s, 'Δες το αποτέλεσμα τώρα', 'text narrow')
      : button('next', s, 'Δες το αποτέλεσμα', 'primary narrow')}
    ${hasListing ? '' : button('reset', s, 'Έχω αγγελία', 'text')}
    ${state.entries.length > 2 ? button('remove', s, 'Αφαίρεση σπιτιού', 'text') : ''}`

  for (const f of ['rent', 'area', 'charges', 'heatingBill'] as const) {
    const input = find<HTMLInputElement>(`${f}${s}`)
    if (input) input.value = e.typed[f] ?? (e.house[f] === null ? '' : String(e.house[f]).replace('.', ','))
  }
  for (const [f, value] of [['heating', e.house.heating], ['building', e.house.building]] as const) {
    const radio = el.querySelector<HTMLInputElement>(`input[name="${f}${s}"][value="${value}"]`)
    if (radio) radio.checked = true
  }
  for (const f of ['heatingInCharges', 'exposed', 'solar'] as const) {
    const box = find<HTMLInputElement>(`${f}${s}`)
    if (box) box.checked = e.house[f]
  }
  check(s)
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
  Object.assign(e.house, found)
  e.found = FIELDS.filter((f) => found[f] !== undefined)
  e.url = url
  e.open = true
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

const perMonth = (r: Estimate) =>
  Math.round(r.low / 12) === Math.round(r.high / 12) ? euro(r.high / 12) : `${Math.round(r.low / 12)}–${euro(r.high / 12)}`
let shareText = ''
/** Σπίτι → ενοίκιο από το οποίο και κάτω συμφέρει */
let offers = new Map<Side, number>()

function render() {
  save()
  for (const s of sides()) {
    const h = state.entries[s].house
    const active = state.tab === s
    $(`tab${s}`).setAttribute('aria-pressed', String(active))
    $(`tab${s}`).classList.toggle('active', active)
    $(`entry${s}`).classList.toggle('active', active)
    $(`sign${s}`).innerHTML = `Σπίτι ${LETTER[s]}${h.rent ? `<small>${euro(h.rent)}${h.area ? `, ${h.area} τ.μ.` : ''}</small>` : ''}`
  }

  // Όσα δεν έχουν συμπληρωθεί δεν μπαίνουν στη σύγκριση. Φτάνει και ένα.
  const shown = sides().filter((s) => isComplete(state.entries[s].house))
  $('result').hidden = !state.done || !shown.length
  if (!state.done || !shown.length) return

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
    cost(s).winterMonth === null ? '' : `<span class="winter">χειμώνα έως ${euro(cost(s).winterMonth!)}</span>`}</div>`).join('')

  $('deal').hidden = !deals.length
  $('deals').innerHTML = deals.map((t) =>
    `<li>Το ${candidates[t.index].name} γίνεται φτηνότερο με ενοίκιο κάτω από <b>${euro(t.rent)}</b>, δηλαδή ${euro(t.drop)} λιγότερα.</li>`).join('')

  // Οι μπάρες έχουν όλες την ίδια κλίμακα, άρα το μήκος δείχνει πραγματικά ευρώ.
  const longest = Math.max(...shown.map((s) => cost(s).rent))
  const row = (label: string, amount: (s: Side) => number | null, text: (s: Side) => string) =>
    `<li><h3>${label}</h3>${shown.map((s) => {
      const n = amount(s)
      return `<div class="half" data-tone="${s % 3}"><span>${text(s)}</span><i class="${n === null ? 'unknown' : ''}" style="width:${n === null ? 12 : Math.min(100, (n / longest) * 100).toFixed(1)}%"></i></div>`
    }).join('')}</li>`
  $('rows').innerHTML =
    row('Ενοίκιο', (s) => cost(s).rent, (s) => euro(cost(s).rent / 12)) +
    row('Κοινόχρηστα', (s) => cost(s).charges, (s) => { const c = cost(s).charges; return c === null ? 'άγνωστα' : euro(c / 12) }) +
    row('Θέρμανση', (s) => cost(s).heating.mid, (s) => (house(s).heatingInCharges ? 'στα κοινόχρηστα' : perMonth(cost(s).heating))) +
    row('Ζεστό νερό', (s) => cost(s).hotWater.mid, (s) => perMonth(cost(s).hotWater))

  $('questions').innerHTML = shown.map((s) => `<section data-tone="${s % 3}"><h3>Σπίτι ${LETTER[s]}</h3><ul>${
    questions(house(s)).map((q) => `<li>${q}</li>`).join('')}</ul>${button('message', s, 'Μήνυμα στον ιδιοκτήτη', 'text')}</section>`).join('')
  offers = new Map(deals.map((t) => [shown[t.index], t.rent]))

  shareText = `${r.title.join('')}. ${r.detail} ${shown.map((s) =>
    `Σπίτι ${LETTER[s]}: ${euro(cost(s).total.mid / 12)}/μήνα${cost(s).charges === null ? ' χωρίς τα κοινόχρηστα' : ''}`).join(', ')} (εκτίμηση με θέρμανση και ζεστό νερό).${
    deals.map((t) => ` Το ${candidates[t.index].name} γίνεται φτηνότερο με ενοίκιο κάτω από ${euro(t.rent)}.`).join('')}`
}

/** Πάει στο πρώτο σπίτι που έχει ανοίξει και του λείπει κάτι. Αλλιώς δείχνει το αποτέλεσμα. */
function next(first: Side) {
  const lacks = (s: Side) => (['rent', 'area'] as const).find((f) => !state.entries[s].house[f])
  const order = [first, ...sides().filter((s) => s !== first)]
  const target = order.find((s) => state.entries[s].open && lacks(s)) ?? (sides().every((s) => untouched(state.entries[s])) ? first : undefined)
  if (target !== undefined) {
    const e = state.entries[target]
    const missing = e.open ? lacks(target) : undefined
    show(target)
    if (missing && !find(`${missing}${target}`)) { e.editing = true; renderEntry(target) }
    const input = $(missing ? `${missing}${target}` : `listing${target}`)
    input.setAttribute('aria-invalid', 'true')
    return input.focus()
  }
  state.done = true
  count('result')
  render()
  $('result').scrollIntoView({ block: 'start', behavior: motion() })
  $('result').focus({ preventScroll: true })
}

function show(s: Side) {
  state.tab = s
  renderEntry(s)
  render()
  $(`tab${s}`).scrollIntoView({ block: 'nearest', inline: 'center' })
}
const motion = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/* ---------- συμβάντα ---------- */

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
    case 'heating': e.house.heating = el.value as Heating; break
    case 'building': e.house.building = el.value as Building; break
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
      history.replaceState(null, '', location.pathname)
      borrowed = false
      state = load() ?? newState()
      $('borrowed').hidden = true
      build()
      return scrollTo(0, 0)
    case 'remove':
      state.entries.splice(s, 1)
      state.tab = Math.min(state.tab, state.entries.length - 1)
      return build()
    case 'manual': e.open = true; e.message = ''; renderEntry(s); render(); return $(`rent${s}`).focus()
    case 'edit': e.editing = !e.editing; return renderEntry(s)
    case 'reset': state.entries[s] = newEntry(e.place); renderEntry(s); return render()
  }
})

$('fill-charges').addEventListener('click', () => {
  const s = Number($('fill-charges').dataset.side)
  if (!find(`charges${s}`)) state.entries[s].editing = true
  show(s)
  $(`charges${s}`).scrollIntoView({ block: 'center', behavior: motion() })
  $(`charges${s}`).focus({ preventScroll: true })
})
$('add').addEventListener('click', () => {
  if (state.entries.length >= MAX) return
  state.entries.push(newEntry(state.entries.at(-1)?.place))
  build()
  show(state.entries.length - 1)
  $(`listing${state.entries.length - 1}`).focus()
})
$('compare').addEventListener('click', () => next(state.tab))
$('restart').addEventListener('click', () => {
  // Από ξένη σύγκριση γυρνάς στα δικά σου σπίτια, δεν τα σβήνουμε.
  state = borrowed ? load() ?? newState() : newState(state.entries[0].place)
  history.replaceState(null, '', location.pathname)
  borrowed = false
  $('borrowed').hidden = true
  build()
  scrollTo(0, 0)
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
addEventListener('hashchange', () => location.reload())

$('as-of').textContent = PRICES_AS_OF
$('borrowed').hidden = !borrowed
build()
if (borrowed) {
  count('opened-shared')
  $('result').scrollIntoView({ block: 'start' })
}
