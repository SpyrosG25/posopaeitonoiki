import { describe, expect, it } from 'vitest'
import { emptyHouse, yearlyCost } from '../src/calc'
import { AREA_NAMES, PLACES, placesIn, toPlace } from '../src/places'
import type { Place } from '../src/places'

const heating = (p: Place) => yearlyCost({ ...emptyHouse(), rent: 600, area: 80, heating: 'oil', building: 'classD' }, p).heating.mid

describe('περιοχές', () => {
  it('έχει και τις 13 περιφέρειες, και κάθε μέρος ανήκει σε μία', () => {
    expect(AREA_NAMES).toHaveLength(13)
    const all = AREA_NAMES.flatMap(placesIn)
    expect(new Set(all).size).toBe(all.length)
    expect(all.length).toBe(Object.keys(PLACES).length)
    for (const id of all) expect(id).toMatch(/^[a-z]+$/)
  })
  it('όπου κάνει περισσότερο κρύο, η θέρμανση κοστίζει περισσότερο', () => {
    const order: Place[] = ['ierapetra', 'piraeus', 'athens', 'kifisia', 'larisa', 'kozani', 'florina']
    const costs = order.map(heating)
    expect(costs).toEqual([...costs].sort((a, b) => a - b))
    expect(heating('florina') / heating('athens')).toBeCloseTo(2537 / 1186)
  })
  it('καταλαβαίνει τις παλιές επιλογές και αγνοεί άγνωστες', () => {
    expect(['central', 'south', 'north', 'cold', 'larisa', 'toString', undefined].map(toPlace))
      .toEqual(['athens', 'paros', 'thessaloniki', 'kozani', 'larisa', null, null])
  })
})
