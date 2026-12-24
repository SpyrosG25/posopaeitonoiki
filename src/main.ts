import '@fontsource-variable/geologica/wght.css'
import './style.css'
import a0 from './buildings/a.webp'
import a1 from './buildings/a-lit.webp'
import b0 from './buildings/b.webp'
import b1 from './buildings/b-lit.webp'
import c0 from './buildings/c.webp'
import c1 from './buildings/c-lit.webp'
import { emptyHouse, yearlyCost } from './calc'
import type { Estimate, House, YearlyCost } from './calc'
import { BUILDING, HEATING, PRICES_AS_OF, REGION } from './data'
import type { Building, Heating, Region } from './data'
import { escapeHtml, euro, parseNumber } from './format'
import { readListing } from './listing'
import { questions } from './questions'
import { rank } from './rank'

const PICTURES = [[a0, a1], [b0, b1], [c0, c1]] as const

/** Πεδία που μπορεί να βρει η αγγελία. */
const FIELDS = ['rent', 'area', 'heating', 'building', 'charges', 'heatingInCharges', 'exposed', 'solar'] as const
type Field = (typeof FIELDS)[number]

interface Entry { id: number; name: string; house: House; found: Field[]; url: string | null }
interface State { region: Region; nextId: number; entries: Entry[] }

const STORAGE = 'posopaeitonoiki:2'
const state: State = load() ?? { region: 'central', nextId: 1, entries: [] }

function load(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as State | null
    const valid = s && s.region in REGION && Array.isArray(s.entries) &&
      s.entries.every((e) => e.house.rent && e.house.area && e.house.heating in HEATING && e.house.building in BUILDING && Array.isArray(e.found))
    return valid ? s : null
  } catch { return null }
}
function save() { try { localStorage.setItem(STORAGE, JSON.stringify(state)) } catch { /* ιδιωτική περιήγηση */ } }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const perMonth = (r: Estimate) => `${Math.round(r.low / 12)}–${euro(r.high / 12)}`

/* ---------- σελίδα ---------- */

let shareText = ''

function render() {
  save()
  const list = state.entries
  document.body.classList.toggle('empty', list.length === 0)
  if (!list.length) {
    $('title').textContent = 'Πόσο πάει το νοίκι;'
    $('detail').textContent = 'Το νοίκι είναι μόνο η αρχή. Βάλε ένα σπίτι και δες τι θα πληρώνεις πραγματικά. Βάλε κι άλλα και δες ποιο συμφέρει.'
    $('fill').hidden = true
    $('street').innerHTML = PICTURES.map(([off]) => `<li><img src="${off}" alt="" width="800" height="1090"></li>`).join('')
    return
  }

  const costs = list.map((e) => yearlyCost(e.house, state.region))
  const r = rank(list.map((e, i) => ({ name: e.name, cost: costs[i] })))

  $('title').innerHTML = `${escapeHtml(r.title[0])}<em>${escapeHtml(r.title[1])}</em>${escapeHtml(r.title[2])}`
  $('detail').textContent = r.detail
  const fill = $('fill')
  fill.hidden = r.missingCharges === null
  if (r.missingCharges !== null) {
    fill.textContent = 'Συμπλήρωσε τα κοινόχρηστα'
    fill.dataset.id = String(list[r.missingCharges].id)
  }

  $('street').innerHTML = r.order.map((i) => {
    const e = list[i]
    const [off, lit] = PICTURES[(e.id - 1) % PICTURES.length]
    return `<li class="${r.winner === i ? 'win' : ''}"><button data-action="edit" data-id="${e.id}" aria-label="Αλλαγή: ${escapeHtml(e.name)}">
      <img src="${r.winner === i ? lit : off}" alt="" width="800" height="1090">
      <strong>${euro(costs[i].total.mid / 12)}</strong><span>${escapeHtml(e.name)}, ${e.house.area} τ.μ.</span><span class="dim">ενοίκιο ${euro(costs[i].rent / 12)}${costs[i].charges === null ? ', λείπουν κοινόχρηστα' : ''}</span></button></li>`
  }).join('')

  $('rows').innerHTML = r.order.map((i) => row(list[i], costs[i], r.winner === i)).join('')
  $('questions').innerHTML = r.order.map((i) => `<section><h3>${escapeHtml(list[i].name)}</h3><ul>${
    questions(list[i].house).map((q) => `<li>${q}</li>`).join('')}</ul></section>`).join('')

  shareText = `${r.title.join('')}. ${r.detail}\n${r.order.map((i) =>
    `${list[i].name}: ${euro(costs[i].total.mid / 12)}/μήνα${costs[i].charges === null ? ' συν κοινόχρηστα' : ''}`).join('\n')}\n(Εκτίμηση με θέρμανση και ζεστό νερό)`
}

function row(e: Entry, c: YearlyCost, win: boolean): string {
  const h = e.house
  const about = [`${h.area} τ.μ.`, h.heating === 'unknown' ? '' : HEATING[h.heating].label.toLowerCase(), h.building === 'unknown' ? '' : BUILDING[h.building].label.toLowerCase().replace(/([α-ω])$/, (l) => (h.building.startsWith('class') ? l.toUpperCase() : l))]
  const cell = (label: string, value: string) => `<td data-label="${label}">${value}</td>`
  return `<tr class="${win ? 'win' : ''}">
    <th scope="row">${escapeHtml(e.name)}<small>${about.filter(Boolean).join(', ')}</small></th>
    ${cell('Ενοίκιο', euro(c.rent / 12))}
    ${cell('Κοινόχρηστα', c.charges === null ? 'άγνωστα' : euro(c.charges / 12))}
    ${cell('Θέρμανση', h.heatingInCharges ? 'μέσα' : perMonth(c.heating))}
    ${cell('Ζεστό νερό', perMonth(c.hotWater))}
    <td class="sum" data-label="Τον μήνα">${euro(c.total.mid / 12)}${c.charges === null ? '<small>+ κοινόχρηστα</small>' : ''}</td>
    <td class="do">${e.url ? `<a href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">Αγγελία</a>` : ''}<button data-action="edit" data-id="${e.id}">Αλλαγή</button></td></tr>`
}

/* ---------- φόρμα ενός σπιτιού ---------- */

const dialog = $<HTMLDialogElement>('sheet')
let draft: Entry | null = null

function summary(h: House, f: Field): string {
  switch (f) {
    case 'rent': return euro(h.rent ?? 0)
    case 'area': return `${h.area} τ.μ.`
    case 'heating': return HEATING[h.heating].label
    case 'building': return BUILDING[h.building].label
    case 'charges': return `Κοινόχρηστα ${euro(h.charges ?? 0)}`
    case 'heatingInCharges': return 'Θέρμανση στα κοινόχρηστα'
    case 'exposed': return 'Τελευταίος όροφος ή πιλοτή'
    case 'solar': return 'Ηλιακός'
  }
}

const number = (f: 'rent' | 'area' | 'charges', label: string, unit: string, value: number | null) =>
  `<div class="field" data-field="${f}"><label for="${f}">${label}</label><div class="unit"><input id="${f}" name="${f}" inputmode="decimal" autocomplete="off" value="${value === null ? '' : String(value).replace('.', ',')}"><span>${unit}</span></div></div>`
const choices = (name: string, options: [string, string][], value: string, cls = '') =>
  `<div class="choices ${cls}">${options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`
const tick = (f: 'heatingInCharges' | 'exposed' | 'solar', label: string, on: boolean) =>
  `<label class="tick" data-field="${f}"><input type="checkbox" name="${f}" ${on ? 'checked' : ''}><span>${label}</span></label>`

function openSheet(e: Entry, message = '') {
  draft = e
  const h = e.house
  const isNew = !state.entries.some((x) => x.id === e.id)
  // Σε νέα αγγελία ζητάμε μόνο όσα λείπουν. Στην αλλαγή φαίνονται όλα.
  const hide = isNew ? e.found : []
  $('fields').innerHTML = `
    <h2>${hide.length ? 'Συμπλήρωσε όσα λείπουν' : isNew ? 'Νέο σπίτι' : escapeHtml(e.name)}</h2>
    ${message ? `<p class="message">${escapeHtml(message)}</p>` : ''}
    ${hide.length ? `<div class="found"><p>Από την αγγελία</p><ul>${hide.map((f) => `<li>${escapeHtml(summary(h, f))}</li>`).join('')}</ul><button type="button" data-action="show-all">Διόρθωση</button></div>` : ''}
    <div class="two">${number('rent', 'Ενοίκιο', '€/μήνα', h.rent)}${number('area', 'Εμβαδόν', 'τ.μ.', h.area)}</div>
    ${number('charges', 'Κοινόχρηστα, αν τα ξέρεις', '€/μήνα', h.charges)}
    <fieldset class="field" data-field="heating"><legend>Θέρμανση</legend>${choices('heating', Object.entries(HEATING).map(([k, v]) => [k, v.label]), h.heating)}</fieldset>
    <fieldset class="field" data-field="building"><legend>Ενεργειακή κλάση</legend>${
      choices('building', [['classA', 'Α'], ['classB', 'Β'], ['classC', 'Γ'], ['classD', 'Δ'], ['classE', 'Ε'], ['classZ', 'Ζ'], ['classH', 'Η']], h.building, 'letters')}
      <p>ή έτος κατασκευής, αν δεν τη γράφει</p>${
      choices('building', [['pre1980', 'Πριν το 1980'], ['from1980', '1980–2010'], ['post2010', 'Μετά το 2010'], ['unknown', 'Δεν ξέρω']], h.building)}</fieldset>
    <div class="ticks">${tick('solar', 'Ηλιακός θερμοσίφωνας', h.solar)}${tick('exposed', 'Τελευταίος όροφος ή πάνω από πιλοτή', h.exposed)}${tick('heatingInCharges', 'Η θέρμανση είναι μέσα στα κοινόχρηστα', h.heatingInCharges)}</div>
    <div class="field"><label for="name">Όνομα, για να το ξεχωρίζεις</label><input id="name" name="name" maxlength="28" autocomplete="off" value="${escapeHtml(e.name)}"></div>`
  for (const f of hide) $('fields').querySelector(`[data-field="${f}"]`)?.setAttribute('hidden', '')
  $('delete').hidden = isNew
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  const first = $('fields').querySelector<HTMLInputElement>('.field:not([hidden]) input[inputmode]')
  if (matchMedia('(hover: hover)').matches) first?.focus()
}

$<HTMLFormElement>('house-form').addEventListener('submit', (ev) => {
  ev.preventDefault()
  if (!draft) return
  const data = new FormData(ev.target as HTMLFormElement)
  const text = (k: string) => String(data.get(k) ?? '')
  const rent = parseNumber(text('rent'))
  const area = parseNumber(text('area'))
  for (const [id, value] of [['area', area], ['rent', rent]] as const) {
    const input = $<HTMLInputElement>(id)
    input.toggleAttribute('aria-invalid', !value)
    if (!value) { input.closest('.field')?.removeAttribute('hidden'); input.focus() }
  }
  if (!rent || !area) return

  draft.house = {
    ...draft.house, rent, area,
    charges: parseNumber(text('charges')),
    heating: text('heating') as Heating,
    building: text('building') as Building,
    solar: data.has('solar'), exposed: data.has('exposed'), heatingInCharges: data.has('heatingInCharges'),
  }
  draft.name = text('name').trim() || draft.name
  const at = state.entries.findIndex((e) => e.id === draft!.id)
  if (at < 0) { state.entries.push(draft); state.nextId++ } else state.entries[at] = draft
  dialog.close()
  render()
  scrollTo({ top: 0, behavior: 'smooth' })
})
dialog.addEventListener('close', () => { draft = null })

const blank = (): Entry => ({ id: state.nextId, name: `Σπίτι ${state.nextId}`, house: emptyHouse(), found: [], url: null })

function addFrom(input: string) {
  const { found, url, place } = readListing(input)
  const e = blank()
  Object.assign(e.house, found)
  e.found = FIELDS.filter((f) => found[f] !== undefined)
  e.url = url
  if (place) e.name = place
  openSheet(e, e.found.length ? '' : url
    ? 'Αυτό το σάιτ δεν αφήνει να διαβαστεί η αγγελία από τον σύνδεσμο. Συμπλήρωσε τα στοιχεία, ή κλείσε εδώ και επικόλλησε το κείμενό της.'
    : 'Δεν βρήκα στοιχεία σε αυτό το κείμενο. Συμπλήρωσέ τα εσύ.')
}

/* ---------- συμβάντα ---------- */

const listing = $<HTMLTextAreaElement>('listing')
$<HTMLFormElement>('add').addEventListener('submit', (ev) => {
  ev.preventDefault()
  const value = listing.value.trim()
  listing.value = ''
  if (value) addFrom(value)
  else openSheet(blank())
})
listing.addEventListener('paste', () => setTimeout(() => $<HTMLFormElement>('add').requestSubmit()))
listing.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') { ev.preventDefault(); $<HTMLFormElement>('add').requestSubmit() }
})

document.addEventListener('click', (ev) => {
  const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]')
  switch (b?.dataset.action) {
    case 'manual': return openSheet(blank())
    case 'close': return dialog.close()
    case 'show-all':
      $('fields').querySelectorAll('[hidden]').forEach((el) => el.removeAttribute('hidden'))
      return $('fields').querySelector('.found')?.remove()
    case 'edit': {
      const e = state.entries.find((x) => x.id === Number(b.dataset.id))
      if (!e) return
      openSheet(structuredClone(e))
      if (b.id === 'fill') $('charges').focus()
      return
    }
    case 'delete':
      state.entries = state.entries.filter((e) => e.id !== draft?.id)
      if (!state.entries.length) state.nextId = 1
      dialog.close()
      return render()
  }
})
dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close() })

$('copy').addEventListener('click', async () => {
  const b = $('copy')
  try { await navigator.clipboard.writeText(shareText); b.textContent = 'Αντιγράφηκε' } catch { b.textContent = 'Δεν επιτράπηκε' }
  setTimeout(() => (b.textContent = 'Αντιγραφή'), 1800)
})

const region = $<HTMLSelectElement>('region')
region.innerHTML = Object.entries(REGION).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')
region.value = state.region
region.addEventListener('change', () => { state.region = region.value as Region; render() })
$('as-of').textContent = PRICES_AS_OF
render()
