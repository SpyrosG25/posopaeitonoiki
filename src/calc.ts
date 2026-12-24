import { BUILDING, COOLING, DEFAULT_PEOPLE, ELECTRICITY, EXPOSED_FACTOR, GAS_FIXED, HEATING, HOT_WATER, TANK_LOSS, WATER_PER_PERSON } from './data'
import type { Building, Heating, Water } from './data'
import { PLACES } from './places'
import type { Place } from './places'

export interface House {
  /** €/μήνα. null = δεν έχει συμπληρωθεί */
  rent: number | null
  /** τ.μ. */
  area: number | null
  heating: Heating
  building: Building
  /** €/μήνα. null = άγνωστα, ΟΧΙ μηδέν */
  charges: number | null
  /** Τι πλήρωσε κάποιος πέρσι για θέρμανση, € όλο τον χειμώνα. Αν υπάρχει, δεν κάνουμε εκτίμηση. */
  heatingBill: number | null
  /** Η θέρμανση είναι ήδη μέσα στα κοινόχρηστα */
  heatingInCharges: boolean
  /** Τελευταίος όροφος ή πάνω από πιλοτή */
  exposed: boolean
  /** Θα ανάβει κλιματιστικό το καλοκαίρι. null = δεν απαντήθηκε, υποθέτουμε ναι */
  cooling: boolean | null
  water: Water
  /** Πόσοι θα μένουν. null = δεν ξέρουμε */
  people: number | null
  autonomy: 'autonomous' | 'central' | null
}

export const emptyHouse = (): House => ({
  rent: null, area: null, heating: 'unknown', building: 'unknown', charges: null, heatingBill: null,
  heatingInCharges: false, exposed: false, cooling: null, water: 'unknown', people: null, autonomy: null,
})

/** Εκτίμηση: χαμηλή, μεσαία, υψηλή. */
export interface Estimate { low: number; mid: number; high: number }

const estimate = (low: number, high: number): Estimate => ({ low, mid: (low + high) / 2, high })

/** Όλα σε € τον χρόνο. */
export interface YearlyCost {
  rent: number
  /** null = άγνωστα. Τότε δεν περιλαμβάνονται στο total. */
  charges: number | null
  heating: Estimate
  cooling: Estimate
  hotWater: Estimate
  total: Estimate
  /** Έως πόσο φτάνει ένας μήνας του χειμώνα, €. null αν η θέρμανση είναι μέσα στα κοινόχρηστα. */
  winterMonth: number | null
}

export const isComplete = (h: House): boolean => !!h.rent && !!h.area

/** Η κλάση μετράει ήδη τον όροφο. */
export const classKnown = (h: House): boolean => h.building.startsWith('class')

export function yearlyCost(h: House, place: Place): YearlyCost {
  const rent = (h.rent ?? 0) * 12
  const charges = h.charges === null ? null : h.charges * 12

  const need = BUILDING[h.building].need
  const price = HEATING[h.heating].cost
  // Μεγαλύτερο σπίτι ή χειρότερος όροφος: περισσότερη ζέστη τον χειμώνα, περισσότερη δροσιά το καλοκαίρι.
  const size = (h.area ?? 0) * (h.exposed && !classKnown(h) ? EXPOSED_FACTOR : 1)
  const scale = size * PLACES[place].factor
  const heating = h.heatingInCharges
    ? estimate(0, 0)
    : h.heatingBill !== null ? estimate(h.heatingBill, h.heatingBill)
    : estimate(need[0] * price[0] * scale, need[1] * price[1] * scale)

  const hot = h.cooling === false ? 0 : size * PLACES[place].coolingFactor
  const cooling = estimate(COOLING[0] * ELECTRICITY[0] * hot, COOLING[1] * ELECTRICITY[1] * hot)

  const water = HOT_WATER[h.water]
  const needed = (i: 0 | 1) => (h.people ?? DEFAULT_PEOPLE) * WATER_PER_PERSON[i] + (water.tank ? TANK_LOSS[i] : 0)
  const hotWater = estimate(needed(0) * water.cost[0], needed(1) * water.cost[1])

  // Ένα πάγιο αερίου για το σπίτι, όπου κι αν το χρησιμοποιεί. Στην κεντρική θέρμανση το πληρώνει η πολυκατοικία.
  const ownGas = h.heating === 'gas' && !h.heatingInCharges && h.heatingBill === null && h.autonomy !== 'central'
  const payer = ownGas ? heating : h.water === 'gas' && h.heating !== 'gas' ? hotWater : null
  if (payer) { payer.low += GAS_FIXED[0]; payer.high += GAS_FIXED[1]; payer.mid = (payer.low + payer.high) / 2 }
  const fixed = rent + (charges ?? 0)
  const add = (k: keyof Estimate) => fixed + heating[k] + cooling[k] + hotWater[k]

  const winterMonth = h.heatingInCharges ? null : (fixed + hotWater.high) / 12 + heating.high / PLACES[place].months

  return { rent, charges, heating, cooling, hotWater, winterMonth, total: { low: add('low'), mid: add('mid'), high: add('high') } }
}
