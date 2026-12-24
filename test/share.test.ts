import { describe, expect, it } from 'vitest'
import { emptyHouse, yearlyCost } from '../src/calc'
import type { House } from '../src/calc'
import { landlordMessage } from '../src/message'
import { decode, encode } from '../src/share'

const house = (h: Partial<House>): House => ({ ...emptyHouse(), ...h })

describe('σύνδεσμος σύγκρισης', () => {
  it('ανοίγει ακριβώς όπως στάλθηκε', () => {
    const list = [
      { place: 'larisa', house: house({ rent: 612.5, area: 84, heating: 'oil', building: 'classZ', charges: 0, heatingBill: 740, autonomy: 'central', water: 'gas', people: 4, cooling: false }) },
      { place: 'athens', house: house({ rent: 650, area: 70, exposed: true, heatingInCharges: true }) },
    ] as const
    expect(decode(`#${encode(list)}`, 6)).toEqual(list)
  })
  it('κρατάει τη διαφορά ανάμεσα σε μηδενικά και άγνωστα κοινόχρηστα', () => {
    const of = (charges: number | null) => decode(encode([{ place: 'athens', house: house({ rent: 1, area: 1, charges }) }]), 6)?.[0].house.charges
    expect([of(0), of(null)]).toEqual([0, null])
  })
  it.each(['', '#top', '#v1=', '#v1=central_600', '#v1=mars_600_80_oil_classA___0_', '#v1=central_<b>_80_oil_classA___0_',
    '#v1=central_600_80_toString_classA___0_', '#v1=constructor_600_80_oil_classA___0_', '#v1=central_0_80_oil_classA___0_'])('αγνοεί χαλασμένο σύνδεσμο: %s', (hash) => {
    expect(decode(hash, 6)).toBeNull()
  })
  it('ανοίγει και συνδέσμους από πριν μπουν οι πόλεις', () => {
    expect(decode('#v1=cold_600_80_oil_classA___0_', 6)?.[0].place).toBe('kozani')
  })
  it('θυμάται τον ηλιακό από παλιούς συνδέσμους', () => {
    const water = (link: string) => decode(link, 6)?.[0].house.water
    expect(water('#v1=athens_600_80_oil_classA___4_')).toBe('solar')
    expect(water('#v1=athens_600_80_oil_classA___0_')).toBe('unknown')
    expect(decode('#v1=athens_600_80_oil_classA___0__toString', 6)).toBeNull()
  })
  it('δεν δέχεται περισσότερα σπίτια από όσα χωράνε', () => {
    const one = { place: 'athens', house: house({ rent: 1, area: 1 }) } as const
    expect(decode(encode(Array(7).fill(one)), 6)).toBeNull()
  })
})

describe('περσινός λογαριασμός και χειμώνας', () => {
  it('ο περσινός λογαριασμός αντικαθιστά την εκτίμηση', () => {
    const c = yearlyCost(house({ rent: 600, area: 80, heatingBill: 900 }), 'florina')
    expect(c.heating).toEqual({ low: 900, mid: 900, high: 900 })
  })
  it('ο μήνας του χειμώνα βγαίνει ακριβότερος από τον μέσο όρο', () => {
    const c = yearlyCost(house({ rent: 600, area: 80, charges: 40, heatingBill: 800 }), 'athens')
    expect(c.winterMonth).toBeCloseTo(600 + 40 + (1190 * 0.375) / 12 + 200)
    expect(c.winterMonth!).toBeGreaterThan(c.total.high / 12)
  })
  it('δεν λέει τίποτα για χειμώνα όταν η θέρμανση είναι στα κοινόχρηστα', () => {
    expect(yearlyCost(house({ rent: 600, area: 80, heatingInCharges: true }), 'athens').winterMonth).toBeNull()
  })
})

describe('μήνυμα στον ιδιοκτήτη', () => {
  const h = house({ rent: 600, area: 84, heating: 'oil' })
  it('ζητάει στρογγυλό ποσό κάτω από το όριο', () => expect(landlordMessage(h, 567)).toMatch(/ενοίκιο 560.€ αντί για 600.€/))
  it('δεν ζητάει μείωση όταν δεν χρειάζεται ή δεν είναι ρεαλιστική', () => {
    expect(landlordMessage(h, null)).not.toContain('αντί για')
    expect(landlordMessage(h, 300)).not.toContain('αντί για')
  })
})
