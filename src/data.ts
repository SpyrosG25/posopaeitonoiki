/**
 * Όλες οι τιμές και οι παραδοχές, σε ένα σημείο.
 * Όταν αλλάζουν οι τιμές ενέργειας, αλλάζει μόνο αυτό το αρχείο.
 */

export const PRICES_AS_OF = 'Δεκέμβριος 2026'

/** Από – έως. */
export type Range = readonly [low: number, high: number]

/**
 * € ανά kWh ρεύματος, με ρυθμιζόμενες χρεώσεις και φόρους.
 * Από φθηνό σταθερό (0,139 στην προμήθεια) έως μέσο πράσινο τιμολόγιο (0,314).
 */
export const ELECTRICITY: Range = [0.193, 0.375]

const perHeat = (best: number, worst: number): Range => [ELECTRICITY[0] / best, ELECTRICITY[1] / worst]

/**
 * € ανά kWh θερμότητας μέσα στο σπίτι.
 * Πετρέλαιο: 1,20–1,42 €/λίτρο, 10,1 kWh/λίτρο, απόδοση 88–75%.
 * Αέριο: από σταθερό πρόγραμμα έως διάμεσο κυμαινόμενο. Πέλετ, ξύλα: Selectra, Pricefox.
 */
export const HEATING = {
  oil: { label: 'Πετρέλαιο', cost: [0.135, 0.187] },
  gas: { label: 'Φυσικό αέριο', cost: [0.09, 0.134] },
  heatPump: { label: 'Αντλία θερμότητας', cost: perHeat(3.5, 2.8) },
  airCon: { label: 'Κλιματιστικό', cost: perHeat(3.8, 3) },
  electric: { label: 'Ηλεκτρικά σώματα', cost: ELECTRICITY },
  pellet: { label: 'Πέλετ', cost: [0.12, 0.141] },
  wood: { label: 'Ξύλα', cost: [0.079, 0.121] },
  unknown: { label: 'Δεν ξέρω', cost: [0.07, 0.187] },
} as const satisfies Record<string, { label: string; cost: Range }>
export type Heating = keyof typeof HEATING

/** € τον χρόνο πάγιο, όταν το σπίτι έχει δικό του μετρητή αερίου. */
export const GAS_FIXED: Range = [60, 190]

/**
 * kWh θερμότητας ανά τ.μ. για μία σεζόν στην Αθήνα, όπως πραγματικά θερμαίνονται τα σπίτια.
 * Οι κλάσεις είναι δική μας εκτίμηση, ρυθμισμένη ώστε το συνηθισμένο σπίτι (κλάση Ε) να πέφτει ανάμεσα
 * στα ~50 που βγάζουν τα στοιχεία Odyssee-Mure και στα ~70 των πιστοποιητικών (Αστεροσκοπείο Αθηνών).
 */
export const BUILDING = {
  pre1980: { label: 'Πριν το 1980', need: [55, 80] },
  from1980: { label: '1980–2010', need: [45, 65] },
  post2010: { label: 'Μετά το 2010', need: [30, 45] },
  classA: { label: 'Κλάση Α', need: [15, 30] },
  classB: { label: 'Κλάση Β', need: [25, 45] },
  classC: { label: 'Κλάση Γ', need: [35, 55] },
  classD: { label: 'Κλάση Δ', need: [42, 65] },
  classE: { label: 'Κλάση Ε', need: [48, 72] },
  classZ: { label: 'Κλάση Ζ', need: [52, 78] },
  classH: { label: 'Κλάση Η', need: [58, 88] },
  unknown: { label: 'Άγνωστη κλάση', need: [35, 80] },
} as const satisfies Record<string, { label: string; need: Range }>
export type Building = keyof typeof BUILDING

/**
 * Τελευταίος όροφος ή πάνω από πιλοτή. Οι μεσαίοι όροφοι θέλουν έως 25% λιγότερο.
 * Η ενεργειακή κλάση βγαίνει για το ίδιο το διαμέρισμα, άρα τον όροφο τον έχει ήδη μέσα.
 */
export const EXPOSED_FACTOR = 1.2

/**
 * kWh ρεύματος ανά τ.μ. για ψύξη όλο το καλοκαίρι στην Αθήνα. Πάντα με κλιματιστικό, ό,τι θέρμανση κι αν υπάρχει.
 * Το μέσο ελληνικό σπίτι καίει 465 kWh (Odyssee-Mure 2023) έως ~860 kWh (19,2% του ρεύματος, Eurostat 2024).
 */
export const COOLING: Range = [6, 11]

/** kWh ζεστού νερού ανά άτομο τον χρόνο. Μέτρηση σε ελληνικές πολυκατοικίες: 0,83 την ημέρα. */
export const WATER_PER_PERSON: Range = [300, 420]
/** Όταν δεν ξέρουμε πόσοι θα μείνουν. */
export const DEFAULT_PEOPLE = 2
/** kWh τον χρόνο που χάνει το μπόιλερ, όσο κρατάει το νερό ζεστό. */
export const TANK_LOSS: Range = [180, 350]

/**
 * tank: αν χάνει και το μπόιλερ. cost: € ανά kWh ζεστού νερού.
 * Ο ηλιακός καλύπτει 65–80%, το υπόλοιπο με ρεύμα. Λέβητες και αντλία αποδίδουν λιγότερο στο νερό παρά στη θέρμανση.
 */
export const HOT_WATER = {
  electric: { label: 'Ηλεκτρικός θερμοσίφωνας', tank: true, cost: ELECTRICITY },
  solar: { label: 'Ηλιακός', tank: true, cost: [ELECTRICITY[0] * 0.2, ELECTRICITY[1] * 0.35] },
  gas: { label: 'Φυσικό αέριο', tank: false, cost: [0.09 * 1.1, 0.134 * 1.2] },
  heatPump: { label: 'Αντλία θερμότητας', tank: true, cost: perHeat(3, 2.3) },
  oil: { label: 'Λέβητας πετρελαίου', tank: false, cost: [0.135 * 1.3, 0.187 * 1.5] },
  // Το πιο συνηθισμένο είναι ο ηλεκτρικός.
  unknown: { label: 'Δεν ξέρω', tank: true, cost: ELECTRICITY },
} as const satisfies Record<string, { label: string; tank: boolean; cost: Range }>
export type Water = keyof typeof HOT_WATER
