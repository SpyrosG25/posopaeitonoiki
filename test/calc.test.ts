import { describe, expect, it } from 'vitest'
import { emptyHouse, yearlyCost } from '../src/calc'
import type { House } from '../src/calc'
import { BUILDING, HEATING, REGION } from '../src/data'
import type { Building, Heating, Region } from '../src/data'
import { parseNumber } from '../src/format'
import { rank } from '../src/rank'

const house = (h: Partial<House>): House => ({ ...emptyHouse(), ...h })
const judge = (...list: House[]) => rank(list.map((h, i) => ({ name: `Σπίτι ${i + 1}`, cost: yearlyCost(h, 'central') })))

describe('κόστος', () => {
  it('δεν βγαίνει ποτέ κάτω από το ενοίκιο, ούτε με ηλιακό', () => {
    for (const heating of Object.keys(HEATING) as Heating[])
      for (const building of Object.keys(BUILDING) as Building[])
        for (const region of Object.keys(REGION) as Region[])
          for (const solar of [true, false])
            for (const heatingInCharges of [true, false]) {
              const c = yearlyCost(house({ rent: 555, area: 20, heating, building, solar, heatingInCharges }), region)
              expect(c.total.low).toBeGreaterThan(555 * 12)
              expect(c.total.low).toBeLessThanOrEqual(c.total.mid)
              expect(c.total.mid).toBeLessThanOrEqual(c.total.high)
            }
  })

  it('συμφωνεί με υπολογισμό στο χέρι', () => {
    const c = yearlyCost(house({ rent: 750, area: 80, heating: 'oil', building: 'pre1980', charges: 40 }), 'central')
    // 9.000 + 480 + 55×80×0,16 + 153
    expect(c.total.low).toBeCloseTo(9000 + 480 + 704 + 153)
    // 9.000 + 480 + 80×80×0,207 + 440
    expect(c.total.high).toBeCloseTo(9000 + 480 + 1324.8 + 440)
  })

  it('ο ηλιακός μειώνει το κόστος', () => {
    const h = { rent: 600, area: 60 }
    expect(yearlyCost(house({ ...h, solar: true }), 'central').total.mid).toBeLessThan(yearlyCost(house(h), 'central').total.mid)
  })

  it('όταν η θέρμανση είναι στα κοινόχρηστα δεν μετράει δύο φορές', () => {
    expect(yearlyCost(house({ rent: 600, area: 60, charges: 100, heatingInCharges: true }), 'cold').heating.high).toBe(0)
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
    const r = judge(house({ ...base, area: 45, rent: 550, charges: 25 }), house({ ...base, rent: 555, solar: true }))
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

describe('αριθμοί όπως τους γράφουμε', () => {
  it.each([['1.200', 1200], ['1200,50', 1200.5], ['750.5', 750.5], ['1.200 €', 1200], ['0', 0], ['', null], ['δεν ξέρω', null]])('%s', (text, n) => {
    expect(parseNumber(text)).toBe(n)
  })
})
