import { BUILDING, EXPOSED_FACTOR, HEATING, HOT_WATER, REGION } from './data'
import type { Building, Heating, Region } from './data'

export interface House {
  /** €/μήνα. null = δεν έχει συμπληρωθεί */
  rent: number | null
  /** τ.μ. */
  area: number | null
  heating: Heating
  building: Building
  /** €/μήνα. null = άγνωστα, ΟΧΙ μηδέν */
  charges: number | null
  /** Η θέρμανση είναι ήδη μέσα στα κοινόχρηστα */
  heatingInCharges: boolean
  /** Τελευταίος όροφος ή πάνω από πιλοτή */
  exposed: boolean
  solar: boolean
  autonomy: 'autonomous' | 'central' | null
}

export const emptyHouse = (): House => ({
  rent: null, area: null, heating: 'unknown', building: 'unknown', charges: null,
  heatingInCharges: false, exposed: false, solar: false, autonomy: null,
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
}

export const isComplete = (h: House): boolean => !!h.rent && !!h.area

export function yearlyCost(h: House, region: Region): YearlyCost {
  const rent = (h.rent ?? 0) * 12
  const charges = h.charges === null ? null : h.charges * 12

  const need = BUILDING[h.building].need
  const price = HEATING[h.heating].cost
  const scale = (h.area ?? 0) * REGION[region].factor * (h.exposed ? EXPOSED_FACTOR : 1)
  const heating = h.heatingInCharges
    ? estimate(0, 0)
    : estimate(need[0] * price[0] * scale, need[1] * price[1] * scale)

  const hotWater = estimate(...HOT_WATER[h.solar ? 'solar' : 'electric'])
  const fixed = rent + (charges ?? 0)
  const add = (k: keyof Estimate) => fixed + heating[k] + hotWater[k]

  return { rent, charges, heating, hotWater, total: { low: add('low'), mid: add('mid'), high: add('high') } }
}
