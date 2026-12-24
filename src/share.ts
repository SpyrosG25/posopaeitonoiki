import { emptyHouse, isComplete } from './calc'
import type { House } from './calc'
import { BUILDING, HEATING, HOT_WATER } from './data'
import type { Building, Heating, Water } from './data'
import { toPlace } from './places'
import type { Place } from './places'

/**
 * Η σύγκριση χωράει ολόκληρη στον σύνδεσμο, μετά το #.
 * Ό,τι είναι μετά το # δεν στέλνεται ποτέ σε server.
 */
export interface Shared { place: Place; house: House }

const PREFIX = 'v1='
const AUTONOMY = { a: 'autonomous', c: 'central' } as const
const FLAGS = ['heatingInCharges', 'exposed'] as const
/** Οι πρώτοι σύνδεσμοι ήξεραν μόνο αν υπάρχει ηλιακός. */
const OLD_SOLAR = 4

export function encode(list: readonly Shared[]): string {
  return PREFIX + list.map(({ place, house: h }) => [
    place, h.rent, h.area, h.heating, h.building, h.charges ?? '', h.heatingBill ?? '',
    FLAGS.reduce((bits, f, i) => bits | (h[f] ? 1 << i : 0), 0),
    h.autonomy?.[0] ?? '', h.water, h.people ?? '',
    h.cooling === null ? '' : +h.cooling,
  ].join('_')).join('~')
}

/** null αν ο σύνδεσμος δεν είναι δικός μας ή έχει χαλάσει. */
export function decode(hash: string, max: number): Shared[] | null {
  const text = hash.replace(/^#/, '')
  if (!text.startsWith(PREFIX)) return null
  const list = text.slice(PREFIX.length).split('~').map(one)
  return list.length <= max && list.every((x) => x !== null) ? list : null
}

function one(text: string): Shared | null {
  const [where, rent, area, heating, building, charges, bill, flags, autonomy, water, people, cooling, ...rest] = text.split('_')
  const number = (s: string | undefined) => (s && /^\d{1,7}(\.\d{1,4})?$/.test(s) ? +s : null)
  const place = toPlace(where)
  if (rest.length || !place || !Object.hasOwn(HEATING, heating ?? '') || !Object.hasOwn(BUILDING, building ?? '')) return null
  if (water !== undefined && !Object.hasOwn(HOT_WATER, water)) return null
  const bits = number(flags) ?? 0
  const house: House = {
    ...emptyHouse(), rent: number(rent), area: number(area), charges: number(charges), heatingBill: number(bill),
    heating: heating as Heating, building: building as Building,
    people: number(people), cooling: cooling === '1' ? true : cooling === '0' ? false : null, water: (water ?? (bits & OLD_SOLAR ? 'solar' : 'unknown')) as Water,
    autonomy: autonomy === 'a' || autonomy === 'c' ? AUTONOMY[autonomy] : null,
  }
  FLAGS.forEach((f, i) => { house[f] = (bits & (1 << i)) !== 0 })
  return isComplete(house) ? { place, house } : null
}
