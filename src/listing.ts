import type { House } from './calc'
import type { Building, Heating } from './data'
import { parseNumber } from './format'

/** Όσα βρέθηκαν. Ό,τι δεν βρέθηκε λείπει, δεν μαντεύεται. */
export type Found = Partial<House>

/** Ελληνικά γράμματα και τα ίδια στην όψη λατινικά. */
const CLASS_LETTER: Record<string, Building> = {
  Α: 'classA', A: 'classA', Β: 'classB', B: 'classB', Γ: 'classC', Δ: 'classD', D: 'classD',
  Ε: 'classE', E: 'classE', Ζ: 'classZ', Z: 'classZ', Η: 'classH', H: 'classH',
}

const AMOUNT = '(\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d+)?'
const PRICE = `(?:€\\s?${AMOUNT}|${AMOUNT}\\s?(?:€|ευρω))`

/**
 * Ο σύνδεσμος της Χρυσής Ευκαιρίας τελειώνει σε «…-ΕΝΟΙΚΙΟ-ΤΕΤΡΑΓΩΝΙΚΑ».
 * Διαβάζουμε μόνο τη διεύθυνση, δεν ανοίγουμε τη σελίδα.
 */
export function readLink(url: string): Found {
  if (!/^(?:https?:\/\/)?(?:[\w-]+\.)*xe\.gr\//.test(url)) return {}
  const m = /-(\d{2,5})-(\d{2,3})\/?(?:[?#]|$)/.exec(url)
  return m && +m[1] >= 100 ? { rent: +m[1], area: +m[2] } : {}
}

export function readText(raw: string): Found {
  // Χωρίς τόνους. Το «cased» κρατάει κεφαλαία, γιατί η κλάση είναι πάντα κεφαλαίο γράμμα.
  const cased = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00a0/g, ' ')
  const text = cased.toLowerCase().replace(/ς/g, 'σ')
  const found: Found = {}

  const rent = findRent(text)
  if (rent !== null) found.rent = rent

  const area = /(\d{2,3})(?:[.,]\d+)?\s*(?:τ\.?\s?μ|m2|m²|sqm|τετραγ)/.exec(text)
  if (area) found.area = +area[1]

  const charges = /μηνιαια κοινοχρηστα\s*:?\s*€?\s?(\d+)/.exec(text) ?? /κοινοχρηστα[^\d\n]{0,25}(\d{1,3})\s?(?:€|ευρω)/.exec(text)
  if (charges) found.charges = +charges[1]
  else if (/(?:χωρισ|δεν (?:εχει|υπαρχουν)|μηδενικα) κοινοχρηστα/.test(text)) found.charges = 0

  const building = findClass(cased) ?? findYear(text)
  if (building) found.building = building

  const heating = findHeating(text)
  if (heating) found.heating = heating

  if (/αυτονομ/.test(text)) found.autonomy = 'autonomous'
  else if (/κεντρικη[^\n]{0,12}(?:θερμ|\()|θερμανση[^\n.]{0,15}κεντρικη/.test(text)) found.autonomy = 'central'

  // Κάποια σάιτ γράφουν ΟΛΑ τα πιθανά χαρακτηριστικά σε κάθε αγγελία, ένα ανά γραμμή,
  // ακόμα κι όσα δεν υπάρχουν. Γι' αυτό μετράνε μόνο μέσα σε κανονικές προτάσεις.
  const prose = text.split('\n').filter((line) => line.length > 45).join('\n')
  if (/ηλιακο(?:σ|υ|ν)?(?![α-ω])/.test(prose) && !/χωρισ ηλιακο/.test(prose)) found.water = 'solar'
  if (/ρετιρε|τελευται(?:οσ|ου|ο)[^.\n]{0,8} ?οροφο|πανω απο πιλοτη/.test(prose)) found.exposed = true

  return found
}

function findRent(text: string): number | null {
  const inRange = (s: string | undefined, min: number) => {
    const n = parseNumber(s ?? '')
    return n !== null && n >= min && n <= 20000 ? n : null
  }
  const labelled =
    new RegExp(`${PRICE}\\s*(?:/|τον|ανα|το)\\s*μην`).exec(text) ??
    new RegExp(`(?:ενοικιο|μισθωμα|τιμη)\\s*:?\\s*(?:€\\s?)?${AMOUNT}\\s*(?:€|ευρω|\\n|$)`).exec(text)
  if (labelled) return inRange(labelled[1] ?? labelled[2], 50)

  // Αλλιώς το πρώτο λογικό ποσό που δεν είναι τιμή ανά τ.μ. ή κοινόχρηστα.
  for (const m of text.matchAll(new RegExp(`${PRICE}(?!\\s*/\\s*τ)`, 'g'))) {
    const n = inRange(m[1] ?? m[2], 100)
    if (n !== null && !/κοινοχρηστα[^\n\d]{0,20}$/.test(text.slice(0, m.index))) return n
  }
  return null
}

function findClass(cased: string): Building | undefined {
  const m =
    /ενεργειακ\S*\s+(?:κλαση|κατηγορια|αποδοση)[ςσ]?\s*:?\s*([Α-ΩA-Zα-ωa-z])(?![Α-Ωα-ωA-Za-z])/i.exec(cased) ??
    /κλασης\s+([Α-ΗA-H])(?![Α-Ωα-ωA-Za-z])/.exec(cased)
  return m ? CLASS_LETTER[m[1]] : undefined
}

function findYear(text: string): Building | undefined {
  const m =
    /(?:ετοσ|ετουσ) κατασκευησ\s*:?\s*((?:19|20)\d\d)/.exec(text) ??
    /κατασκευ[^\d\n]{0,20}((?:19|20)\d\d)/.exec(text) ??
    /κτισμ[^\d\n]{0,20}((?:19|20)\d\d)/.exec(text)
  if (!m) return undefined
  const year = +m[1]
  return year < 1980 ? 'pre1980' : year <= 2010 ? 'from1980' : 'post2010'
}

function fuel(s: string): Heating | undefined {
  if (/πετρελ/.test(s)) return 'oil'
  if (/αντλια/.test(s)) return 'heatPump'
  if (/υγραερ/.test(s)) return undefined // δεν έχουμε τιμές για υγραέριο
  if (/αερι/.test(s)) return 'gas'
  if (/πελετ|pellet/.test(s)) return 'pellet'
  if (/ξυλα|ενεργειακο τζακι/.test(s)) return 'wood'
  if (/κλιματ|inverter|a\/c/.test(s)) return 'airCon'
  if (/ρευμα|ηλεκτρικ|θερμοσυσσ|υπερυθ/.test(s)) return 'electric'
  return undefined
}

function findHeating(text: string): Heating | undefined {
  // 1. Το πεδίο «Σύστημα/Μέσο θέρμανσης»
  for (const m of text.matchAll(/(?:συστημα|μεσο)[^\n]{0,8} θερμανσησ\s*:?\s*([^\n]+)/g)) {
    const f = fuel(m[1])
    if (f) return f
  }
  // 2. Κοντά στη λέξη «θέρμανση», στην ίδια γραμμή
  for (const m of text.matchAll(/θερμανσ/g)) {
    const near = text.slice(Math.max(0, m.index - 25), m.index + 45).replace(/ενδοδαπεδια θερμανση/, '')
    const f = fuel(near.split('\n').find((line) => /θερμανσ/.test(line)) ?? '')
    if (f) return f
  }
  // 3. Οπουδήποτε, μόνο για λέξεις που δεν σημαίνουν κάτι άλλο
  if (/πετρελαι/.test(text)) return 'oil'
  if (/φυσικο αεριο/.test(text)) return 'gas'
  if (/αντλια θερμ/.test(text)) return 'heatPump'
  return undefined
}

/** Ό,τι κι αν βάλει κάποιος στο πεδίο: σύνδεσμο, κείμενο ή και τα δύο μαζί. */
export function readListing(input: string): { found: Found; url: string | null; place: string | null } {
  let url = /(?:https?:\/\/|www\.)\S+|\b(?:spitogatos|xe)\.gr\/\S+/.exec(input)?.[0] ?? null
  const text = (url ? input.replace(url, ' ') : input).trim()
  if (url && !/^https?:/.test(url)) url = `https://${url}`
  const found = { ...(url ? readLink(url) : {}), ...(text.length > 8 ? readText(text) : {}) }
  return { found, url: url?.startsWith('https://') ? url : null, place: readPlace(text) }
}

/** Η περιοχή, για να έχει το σπίτι ένα όνομα που θυμάσαι. */
export function readPlace(raw: string): string | null {
  // «Υποπεριοχή, Περιοχή (Ευρύτερη περιοχή)» ή «Περιοχή (Υποπεριοχή)»
  for (const line of raw.split('\n').map((l) => l.trim())) {
    const m = /^(?:[^,()]{2,40}, )?([Α-ΩΆΈΉΊΌΎΏ][^,()\d:.]{2,28}) \([^()\d]{3,40}\)$/.exec(line)
    if (m && !/^(κεντρική|αυτόνομη|ατομική)/i.test(m[1])) return m[1].trim()
  }
  return null
}
