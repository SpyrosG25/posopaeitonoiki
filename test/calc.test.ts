import { describe, expect, it } from 'vitest'
import { emptyHouse, yearlyCost } from '../src/calc'
import type { House } from '../src/calc'
import { BUILDING, HEATING, HOT_WATER } from '../src/data'
import type { Building, Heating, Water } from '../src/data'
import { PLACES } from '../src/places'
import type { Place } from '../src/places'
import { parseNumber } from '../src/format'
import { rank, targets } from '../src/rank'

const house = (h: Partial<House>): House => ({ ...emptyHouse(), ...h })
const judge = (...list: House[]) => rank(list.map((h, i) => ({ name: `Σπίτι ${i + 1}`, cost: yearlyCost(h, 'athens') })))

describe('κόστος', () => {
  it('δεν βγαίνει ποτέ κάτω από το ενοίκιο, ούτε με ηλιακό', () => {
    for (const heating of Object.keys(HEATING) as Heating[])
      for (const building of Object.keys(BUILDING) as Building[])
        for (const region of Object.keys(PLACES) as Place[])
          for (const water of Object.keys(HOT_WATER) as Water[])
            for (const heatingInCharges of [true, false]) {
              const c = yearlyCost(house({ rent: 555, area: 20, heating, building, water, heatingInCharges }), region)
              expect(c.total.low).toBeGreaterThan(555 * 12)
              expect(c.total.low).toBeLessThanOrEqual(c.total.mid)
              expect(c.total.mid).toBeLessThanOrEqual(c.total.high)
            }
  })

  it('συμφωνεί με υπολογισμό στο χέρι', () => {
    const c = yearlyCost(house({ rent: 750, area: 80, heating: 'oil', building: 'pre1980', charges: 40 }), 'athens')
    // 9.000 + 480 + 55×80×0,16 + 153
    expect(c.total.low).toBeCloseTo(9000 + 480 + 704 + 153)
    // 9.000 + 480 + 80×80×0,207 + 440
    expect(c.total.high).toBeCloseTo(9000 + 480 + 1324.8 + 440)
  })

  it('ο ηλιακός μειώνει το κόστος', () => {
    const h = { rent: 600, area: 60 }
    expect(yearlyCost(house({ ...h, water: 'solar' }), 'athens').total.mid).toBeLessThan(yearlyCost(house(h), 'athens').total.mid)
  })

  it('όταν η θέρμανση είναι στα κοινόχρηστα δεν μετράει δύο φορές', () => {
    expect(yearlyCost(house({ rent: 600, area: 60, charges: 100, heatingInCharges: true }), 'florina').heating.high).toBe(0)
  })
})

describe('κατάταξη', () => {
  const base = { area: 50, heating: 'heatPump', building: 'classC' } as const

  it('ένα σπίτι μόνο του: δείχνει πόσο βγαίνει', () => {
    const r = judge(house({ ...base, rent: 600, charges: 30 }))
    expect(r.winner).toBe(0)
    expect(r.title[2]).toContain('με όλα μέσα')
  })

  it('ένα σπίτι χωρίς κοινόχρηστα: το λέει', () => {
    const r = judge(house({ ...base, rent: 600 }))
    expect(r.title[2]).toContain('συν τα κοινόχρηστα')
    expect(r.missingCharges).toBe(0)
  })

  it('δεν βγάζει φτηνότερο αν του λείπουν τα κοινόχρηστα', () => {
    const r = judge(house({ ...base, area: 45, rent: 550, charges: 25 }), house({ ...base, rent: 555, water: 'solar' }))
    expect(r).toMatchObject({ winner: null, missingCharges: 1 })
    expect(r.title[1]).toMatch(/^35/)
  })

  it('βγάζει φτηνότερο αν το άλλο χάνει ακόμα και με μηδενικά κοινόχρηστα', () => {
    const r = judge(house({ ...base, rent: 550, charges: 25 }), house({ ...base, rent: 700 }))
    expect(r.winner).toBe(0)
    expect(r.title[0]).toContain('τουλάχιστον')
  })

  it('ξεχωρίζει τα μηδενικά κοινόχρηστα από τα άγνωστα', () => {
    const r = judge(house({ ...base, rent: 550, charges: 0 }), house({ ...base, rent: 550, charges: 30 }))
    expect(r.winner).toBe(0)
    expect(r.title[1]).toContain('360')
  })

  it('το λέει όταν λείπουν από όλα', () => {
    const r = judge(house({ ...base, rent: 550 }), house({ ...base, rent: 600 }), house({ ...base, rent: 700 }))
    expect(r.winner).toBe(0)
    expect(r.detail).toContain('για κανένα')
  })

  it('ίδια σπίτια βγαίνουν ίδια', () => {
    const h = house({ ...base, rent: 600, charges: 20 })
    expect(judge(h, h).winner).toBeNull()
    expect(judge(h, h, h, h).title[0]).toContain('4 σπίτια')
  })

  it('κατατάσσει πολλά από το φτηνότερο, όποια κι αν είναι η σειρά', () => {
    const rents = [700, 500, 900, 600]
    const r = judge(...rents.map((rent) => house({ ...base, rent, charges: 20 })))
    expect(r.order).toEqual([1, 3, 0, 2])
    expect(r.winner).toBe(1)
  })
})

describe('διαπραγμάτευση', () => {
  const base = { area: 70, heating: 'gas', building: 'classC', charges: 30 } as const
  const list = (...h: House[]) => h.map((x, i) => ({ name: `${i}`, cost: yearlyCost(x, 'athens') }))
  const find = (...h: House[]) => { const l = list(...h); return targets(l, rank(l).order) }

  it('με το ενοίκιο που προτείνει, το σπίτι γίνεται πράγματι φτηνότερο', () => {
    const a = house({ ...base, rent: 600, area: 84, heating: 'oil', building: 'classZ', charges: 50 })
    const b = house({ ...base, rent: 650, heating: 'heatPump', building: 'classB' })
    const [t] = find(a, b)
    expect(t.index).toBe(0)
    const total = (h: House) => yearlyCost(h, 'athens').total.mid
    expect(total({ ...a, rent: t.rent })).toBeLessThanOrEqual(total(b))
    expect(total({ ...a, rent: t.rent + 1 })).toBeGreaterThan(total(b))
  })
  it('δίνει ένα νούμερο για κάθε ακριβότερο σπίτι', () => {
    expect(find(house({ ...base, rent: 700 }), house({ ...base, rent: 600 }), house({ ...base, rent: 650 })).map((t) => [t.index, t.rent, t.drop]))
      .toEqual([[2, 600, 50], [0, 600, 100]])
  })
  it('δεν λέει τίποτα όταν λείπουν κοινόχρηστα μόνο από το ένα, ή για ένα σπίτι μόνο του', () => {
    expect(find(house({ ...base, rent: 600 }), house({ ...base, rent: 900, charges: null }))).toEqual([])
    expect(find(house({ ...base, rent: 600 }))).toEqual([])
  })
})

describe('αριθμοί όπως τους γράφουμε', () => {
  it.each([['1.200', 1200], ['1200,50', 1200.5], ['750.5', 750.5], ['1.200 €', 1200], ['0', 0], ['', null], ['δεν ξέρω', null]])('%s', (text, n) => {
    expect(parseNumber(text)).toBe(n)
  })
})
