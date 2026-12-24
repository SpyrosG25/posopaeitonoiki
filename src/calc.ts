import { BUILDING, EXPOSED_FACTOR, HEATING, HOT_WATER } from './data'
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
  water: Water
  autonomy: 'autonomous' | 'central' | null
}

export const emptyHouse = (): House => ({
  rent: null, area: null, heating: 'unknown', building: 'unknown', charges: null, heatingBill: null,
  heatingInCharges: false, exposed: false, water: 'unknown', autonomy: null,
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
  hotWater: Estimate
  total: Estimate
  /** Έως πόσο φτάνει ένας μήνας του χειμώνα, €. null αν η θέρμανση είναι μέσα στα κοινόχρηστα. */
  winterMonth: number | null
}

export const isComplete = (h: House): boolean => !!h.rent && !!h.area

export function yearlyCost(h: House, place: Place): YearlyCost {
  const rent = (h.rent ?? 0) * 12
  const charges = h.charges === null ? null : h.charges * 12

  const need = BUILDING[h.building].need
  const price = HEATING[h.heating].cost
  const scale = (h.area ?? 0) * PLACES[place].factor * (h.exposed ? EXPOSED_FACTOR : 1)
  const heating = h.heatingInCharges
    ? estimate(0, 0)
    : h.heatingBill !== null ? estimate(h.heatingBill, h.heatingBill)
    : estimate(need[0] * price[0] * scale, need[1] * price[1] * scale)

  const water = HOT_WATER[h.water].cost
  const hotWater = estimate(water[0], water[1])
  const fixed = rent + (charges ?? 0)
  const add = (k: keyof Estimate) => fixed + heating[k] + hotWater[k]

  const winterMonth = h.heatingInCharges ? null : (fixed + hotWater.high) / 12 + heating.high / PLACES[place].months

  return { rent, charges, heating, hotWater, winterMonth, total: { low: add('low'), mid: add('mid'), high: add('high') } }
}
