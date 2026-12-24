/**
 * Όλες οι τιμές και οι παραδοχές, σε ένα σημείο.
 * Όταν αλλάζουν οι τιμές ενέργειας, αλλάζει μόνο αυτό το αρχείο.
 */

export const PRICES_AS_OF = 'Νοέμβριος 2026'

/** Από – έως. */
export type Range = readonly [low: number, high: number]

/** € ανά kWh θερμότητας μέσα στο σπίτι. Πηγή: σύγκριση της Pricefox. */
export const HEATING = {
  oil: { label: 'Πετρέλαιο', cost: [0.16, 0.207] },
  gas: { label: 'Φυσικό αέριο', cost: [0.086, 0.134] },
  heatPump: { label: 'Αντλία θερμότητας', cost: [0.07, 0.135] },
  airCon: { label: 'Κλιματιστικό', cost: [0.064, 0.124] },
  electric: { label: 'Ηλεκτρικά σώματα', cost: [0.225, 0.434] },
  pellet: { label: 'Πέλετ', cost: [0.129, 0.129] },
  wood: { label: 'Ξύλα', cost: [0.079, 0.121] },
  unknown: { label: 'Δεν ξέρω', cost: [0.07, 0.207] },
} as const satisfies Record<string, { label: string; cost: Range }>
export type Heating = keyof typeof HEATING

/** kWh θερμότητας ανά τ.μ. για μία σεζόν στην Αθήνα. Δική μας εκτίμηση. */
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

/** factor: πόσο περισσότερη ή λιγότερη θέρμανση από την Αθήνα. months: πόσους μήνες ανάβει. Δική μας παραδοχή. */
export const REGION = {
  central: { label: 'Αττική, Πάτρα, κεντρική Ελλάδα', factor: 1, months: 4 },
  south: { label: 'Κρήτη, Κυκλάδες, Δωδεκάνησα', factor: 0.7, months: 4 },
  north: { label: 'Θεσσαλονίκη, Βόρεια Ελλάδα', factor: 1.5, months: 5 },
  cold: { label: 'Φλώρινα, Κοζάνη, ορεινά', factor: 2, months: 6 },
} as const satisfies Record<string, { label: string; factor: number; months: number }>
export type Region = keyof typeof REGION

/** Τελευταίος όροφος ή πάνω από πιλοτή. Δική μας παραδοχή. */
export const EXPOSED_FACTOR = 1.15

/** € τον χρόνο για ζεστό νερό, αν ζεσταίνεται με ρεύμα. Πηγές: Selectra, 4green. */
export const HOT_WATER: { electric: Range; solar: Range } = {
  electric: [153, 440],
  solar: [61, 132],
}
