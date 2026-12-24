import '@fontsource-variable/commissioner/wght.css'
import './style.css'
import { emptyHouse, isComplete, yearlyCost } from './calc'
import type { Estimate, House } from './calc'
import { BUILDING, HEATING, PRICES_AS_OF, REGION } from './data'
import type { Building, Heating, Region } from './data'
import { LETTER, escapeHtml, euro, other, parseNumber } from './format'
import type { Side } from './format'
import { readListing } from './listing'
import { questions } from './questions'
import { building } from './scene'
import { compare } from './verdict'

/** Πεδία που μπορεί να βρει η αγγελία ή να συμπληρώσει ο χρήστης. */
type Field = 'rent' | 'area' | 'heating' | 'building' | 'charges' | 'heatingInCharges' | 'exposed' | 'solar'
const FIELDS: Field[] = ['rent', 'area', 'heating', 'building', 'charges', 'heatingInCharges', 'exposed', 'solar']

interface Entry {
  house: House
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
interface State { region: Region; tab: Side; done: boolean; entries: [Entry, Entry] }

const newEntry = (): Entry => ({ house: emptyHouse(), typed: {}, found: [], url: null, open: false, editing: false, message: '' })
const newState = (region: Region = 'central'): State => ({ region, tab: 0, done: false, entries: [newEntry(), newEntry()] })

const STORAGE = 'posopaeitonoiki:1'
let state = load() ?? newState()

function load(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as State | null
    const valid = s && s.region in REGION && s.entries?.length === 2 &&
      s.entries.every((e) => e.house.heating in HEATING && e.house.building in BUILDING && Array.isArray(e.found))
    return valid ? s : null
  } catch { return null }
}
function save() { try { localStorage.setItem(STORAGE, JSON.stringify(state)) } catch { /* ιδιωτική περιήγηση */ } }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null
const SIDES: Side[] = [0, 1]

/* ---------- φόρμα ---------- */

function summary(h: House, f: Field): string {
  switch (f) {
    case 'rent': return euro(h.rent ?? 0)
    case 'area': return `${h.area} τ.μ.`
    case 'heating': return HEATING[h.heating].label
    case 'building': return BUILDING[h.building].label
    case 'charges': return `κοινόχρηστα ${euro(h.charges ?? 0)}`
    case 'heatingInCharges': return 'θέρμανση στα κοινόχρηστα'
    case 'exposed': return 'τελευταίος όροφος ή πιλοτή'
    case 'solar': return 'ηλιακός'
  }
}

const numberInput = (s: Side, f: Field, label: string, hint: string) =>
  `<div><label class="label" for="${f}${s}">${label} <i>${hint}</i></label><input id="${f}${s}" data-side="${s}" data-field="${f}" inputmode="decimal" autocomplete="off"></div>`

const chip = (s: Side, f: 'heating' | 'building', value: string, label: string) =>
  `<label class="${value}"><input type="radio" name="${f}${s}" value="${value}" data-side="${s}" data-field="${f}"><span>${label}</span></label>`

function fieldHtml(s: Side, f: Field): string {
  switch (f) {
    case 'rent': return numberInput(s, f, 'Ενοίκιο', '€/μήνα')
    case 'area': return numberInput(s, f, 'Εμβαδόν', 'τ.μ.')
    case 'charges': return numberInput(s, f, 'Κοινόχρηστα', '€/μήνα, αν τα ξέρεις')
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

const button = (action: string, s: Side, label: string, cls = 'primary') =>
  `<button class="${cls}" data-action="${action}" data-side="${s}">${label}</button>`

/** Ενοίκιο και εμβαδόν δίπλα δίπλα όταν ζητάμε και τα δύο. */
function pair(s: Side, fields: Field[]): string {
  const both = fields.includes('rent') && fields.includes('area')
  const rest = both ? fields.filter((f) => f !== 'rent' && f !== 'area') : fields
  return (both ? `<div class="pair">${fieldHtml(s, 'rent')}${fieldHtml(s, 'area')}</div>` : '') + rest.map((f) => fieldHtml(s, f)).join('')
}

function renderEntry(s: Side) {
  const e = state.entries[s]
  const el = $(`entry${s}`)
  const message = `<p class="message" role="status">${escapeHtml(e.message)}</p>`

  if (!e.open) {
    const kept = find<HTMLTextAreaElement>(`listing${s}`)?.value ?? ''
    el.innerHTML = `<div><label class="label" for="listing${s}">Σύνδεσμος ή κείμενο της αγγελίας</label>
      <textarea id="listing${s}" data-side="${s}" placeholder="https://…" autocomplete="off"></textarea></div>
      ${message}${button('read', s, 'Συνέχεια')}${button('manual', s, 'Τα γράφω εγώ', 'text')}`
    $<HTMLTextAreaElement>(`listing${s}`).value = kept
    return
  }

  const ask = FIELDS.filter((f) => e.editing || !e.found.includes(f))
  const toggles = ask.filter((f) => f === 'heatingInCharges' || f === 'exposed' || f === 'solar')
  const main = ask.filter((f) => !(toggles as Field[]).includes(f))
  const hasListing = e.found.length > 0 || e.url !== null
  const last = s === 1 || state.entries[1].open

  el.innerHTML = `
    ${hasListing ? `<div class="found">
      ${e.found.length ? `<ul>${e.found.map((f) => `<li>${escapeHtml(summary(e.house, f))}</li>`).join('')}</ul>` : ''}
      <div>${e.found.length ? button('edit', s, e.editing ? 'Εντάξει' : 'Διόρθωση', 'text') : ''}
      ${e.url ? `<a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">Άνοιγμα</a>` : ''}
      ${button('reset', s, 'Άλλη αγγελία', 'text')}</div></div>` : ''}
    ${message}
    ${main.length && e.found.length && !e.editing ? '<h3>Συμπλήρωσε όσα λείπουν</h3>' : ''}
    ${pair(s, main)}
    ${toggles.length ? `<fieldset><legend class="label">Ισχύει κάτι από αυτά;</legend><div class="chips ticks">${toggles.map((f) => fieldHtml(s, f)).join('')}</div></fieldset>` : ''}
    ${button('next', s, last ? 'Δες ποιο συμφέρει' : 'Επόμενο: σπίτι Β', 'primary narrow')}
    ${hasListing ? '' : button('reset', s, 'Έχω σύνδεσμο ή κείμενο', 'text')}`

  for (const f of ['rent', 'area', 'charges'] as const) {
    const input = find<HTMLInputElement>(`${f}${s}`)
    if (input) input.value = e.typed[f] ?? (e.house[f] === null ? '' : String(e.house[f]).replace('.', ','))
  }
  for (const f of ['heating', 'building'] as const) {
    const radio = el.querySelector<HTMLInputElement>(`input[name="${f}${s}"][value="${e.house[f]}"]`)
    if (radio) radio.checked = true
  }
  for (const f of ['heatingInCharges', 'exposed', 'solar'] as const) {
    const box = find<HTMLInputElement>(`${f}${s}`)
    if (box) box.checked = e.house[f]
  }
}

function readEntry(s: Side) {
  const input = $<HTMLTextAreaElement>(`listing${s}`).value.trim()
  if (!input) {
    state.entries[s].message = 'Βάλε πρώτα τον σύνδεσμο ή το κείμενο της αγγελίας.'
    return renderEntry(s)
  }
  const { found, url } = readListing(input)
  const e = newEntry()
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

const perMonth = (r: Estimate) => `${Math.round(r.low / 12)}–${euro(r.high / 12)}`
let shareText = ''

function render() {
  save()
  const houses = state.entries.map((e) => e.house) as [House, House]
  const solar: [boolean, boolean] = [houses[0].solar, houses[1].solar]

  for (const s of SIDES) {
    const h = houses[s]
    const active = state.tab === s
    $(`tab${s}`).setAttribute('aria-pressed', String(active))
    $(`tab${s}`).classList.toggle('active', active)
    $(`entry${s}`).classList.toggle('active', active)
    $(`sign${s}`).innerHTML = h.rent ? euro(h.rent) + (h.area ? ` <small>${h.area} τ.μ.</small>` : '') : `Σπίτι ${LETTER[s]}`
    $(`house${s}`).innerHTML = building(s, { lit: false, solar: solar[s] })
  }

  const ready = state.done && houses.every(isComplete)
  $('result').hidden = !ready
  if (!ready) return

  const costs: [ReturnType<typeof yearlyCost>, ReturnType<typeof yearlyCost>] = [yearlyCost(houses[0], state.region), yearlyCost(houses[1], state.region)]
  const v = compare(houses, costs)
  $('verdict').textContent = v.title
  $('detail').textContent = v.detail
  const fill = $('fill-charges')
  fill.hidden = v.missingCharges === null
  if (v.missingCharges !== null) fill.textContent = `Βάλε τα κοινόχρηστα του ${LETTER[v.missingCharges]}`
  for (const s of SIDES) $(`night${s}`).innerHTML = building(s, { lit: v.winner === s, solar: solar[s], night: true })

  $('totals').innerHTML = SIDES.map((s) => `<div class="${v.winner === s ? 'win' : ''}"><span>Σπίτι ${LETTER[s]}</span><b>${euro(costs[s].total.mid / 12)}</b><span>${
    costs[s].charges === null ? '+ κοινόχρηστα' : 'τον μήνα'}</span></div>`).join('')

  // Οι μπάρες έχουν όλες την ίδια κλίμακα, άρα το μήκος δείχνει πραγματικά ευρώ.
  const longest = Math.max(costs[0].rent, costs[1].rent)
  const row = (label: string, amount: (s: Side) => number | null, text: (s: Side) => string) =>
    `<li><h3>${label}</h3>${SIDES.map((s) => {
      const n = amount(s)
      return `<div class="half side${s}"><span>${text(s)}</span><i class="${n === null ? 'unknown' : ''}" style="width:${n === null ? 12 : Math.min(100, (n / longest) * 100).toFixed(1)}%"></i></div>`
    }).join('')}</li>`
  $('rows').innerHTML =
    row('Ενοίκιο', (s) => costs[s].rent, (s) => euro(costs[s].rent / 12)) +
    row('Κοινόχρηστα', (s) => costs[s].charges, (s) => { const c = costs[s].charges; return c === null ? 'άγνωστα' : euro(c / 12) }) +
    row('Θέρμανση', (s) => costs[s].heating.mid, (s) => (houses[s].heatingInCharges ? 'στα κοινόχρηστα' : perMonth(costs[s].heating))) +
    row('Ζεστό νερό', (s) => costs[s].hotWater.mid, (s) => perMonth(costs[s].hotWater))

  $('questions').innerHTML = questions(houses)
    .map((q) => `<li>${q.side === null ? '' : `<b class="side${q.side}">Σπίτι ${LETTER[q.side]}</b> `}${q.text}</li>`).join('')

  shareText = `${v.title}. ${v.detail} ${SIDES.map((s) =>
    `Σπίτι ${LETTER[s]}: ${euro(costs[s].total.mid / 12)}/μήνα${costs[s].charges === null ? ' χωρίς τα κοινόχρηστα' : ''}`).join(', ')} (εκτίμηση με θέρμανση και ζεστό νερό).`
}

/** Ελέγχει πρώτα το σπίτι που συμπληρώνεις και μετά το άλλο. Πάει στο πρώτο που λείπει. */
function next(first: Side) {
  for (const s of [first, other(first)]) {
    const e = state.entries[s]
    const missing = e.open ? (['rent', 'area'] as const).find((f) => !e.house[f]) : undefined
    if (e.open && !missing) continue

    const moved = s !== first
    state.tab = s
    if (missing && !find(`${missing}${s}`)) e.editing = true
    renderEntry(s)
    render()
    if (moved) $('houses').scrollIntoView({ block: 'start', behavior: motion() })
    const input = $(missing ? `${missing}${s}` : `listing${s}`)
    if (missing && !moved) input.setAttribute('aria-invalid', 'true')
    if (!moved || wide()) input.focus({ preventScroll: moved })
    return
  }
  state.done = true
  render()
  $('result').scrollIntoView({ block: 'start', behavior: motion() })
  $('result').focus({ preventScroll: true })
}
const motion = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
const wide = () => matchMedia('(min-width: 820px)').matches

/* ---------- συμβάντα ---------- */

document.addEventListener('input', (ev) => {
  const el = ev.target as HTMLInputElement
  if (el.id === 'region') { state.region = el.value as Region; return render() }
  const f = el.dataset.field as Field | undefined
  if (!f) return
  const e = state.entries[Number(el.dataset.side) as Side]
  el.removeAttribute('aria-invalid')
  switch (f) {
    case 'rent': case 'area': case 'charges':
      e.typed[f] = el.value
      e.house[f] = parseNumber(el.value)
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
    case 'tab': state.tab = s; return render()
    case 'read': return readEntry(s)
    case 'next': return next(s)
    case 'manual': e.open = true; e.message = ''; renderEntry(s); render(); return $(`rent${s}`).focus()
    case 'edit': e.editing = !e.editing; return renderEntry(s)
    case 'reset': state.entries[s] = newEntry(); state.done = false; renderEntry(s); return render()
  }
})

$('fill-charges').addEventListener('click', () => {
  const s: Side = state.entries[0].house.charges === null ? 0 : 1
  state.tab = s
  if (!find(`charges${s}`)) { state.entries[s].editing = true; renderEntry(s) }
  render()
  $(`charges${s}`).scrollIntoView({ block: 'center', behavior: motion() })
  $(`charges${s}`).focus({ preventScroll: true })
})
$('compare').addEventListener('click', () => next(0))
$('restart').addEventListener('click', () => {
  state = newState(state.region)
  SIDES.forEach((s) => { $(`entry${s}`).innerHTML = ''; renderEntry(s) })
  render()
  scrollTo(0, 0)
})
$('copy').addEventListener('click', async () => {
  const b = $('copy')
  try { await navigator.clipboard.writeText(shareText); b.textContent = 'Αντιγράφηκε' } catch { b.textContent = 'Δεν επιτράπηκε' }
  setTimeout(() => (b.textContent = 'Αντιγραφή'), 1800)
})

const region = $<HTMLSelectElement>('region')
region.innerHTML = Object.entries(REGION).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')
region.value = state.region
$('as-of').textContent = PRICES_AS_OF
SIDES.forEach(renderEntry)
render()
