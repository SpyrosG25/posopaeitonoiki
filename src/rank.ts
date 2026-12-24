import type { YearlyCost } from './calc'
import { euro } from './format'

export interface Candidate { name: string; cost: YearlyCost }

export interface Ranking {
  /** Θέσεις στον αρχικό πίνακα, από το φτηνότερο. Όσα δεν έχουν κοινόχρηστα μπαίνουν χωρίς αυτά. */
  order: number[]
  /** null = δεν βγαίνει καθαρά φτηνότερο */
  winner: number | null
  /** Το μεσαίο κομμάτι είναι αυτό που τονίζεται */
  title: [before: string, highlight: string, after: string]
  detail: string
  /** Σπίτι που αν μάθουμε τα κοινόχρηστά του θα αλλάξει η απάντηση */
  missingCharges: number | null
}

/** Μέχρι πού πρέπει να πέσει το ενοίκιο ενός σπιτιού για να γίνει το φτηνότερο. Σε € τον μήνα. */
export interface Target { index: number; rent: number; drop: number }

export function targets(list: readonly Candidate[], order: readonly number[]): Target[] {
  const [best, ...rest] = order
  const reference = list[best].cost
  return rest.flatMap((index) => {
    const c = list[index].cost
    // Αν ξέρουμε κοινόχρηστα μόνο για το ένα, το νούμερο θα ήταν παραπλανητικό.
    if ((c.charges === null) !== (reference.charges === null)) return []
    const rent = Math.floor((c.rent - (c.total.mid - reference.total.mid)) / 12)
    const drop = Math.round(c.rent / 12) - rent
    return rent > 0 && drop >= 5 ? [{ index, rent, drop }] : []
  })
}

/** Κάτω από αυτή τη διαφορά τον χρόνο, τα θεωρούμε ίδια. */
const TOO_CLOSE = 60
const LEVELS = ['low', 'mid', 'high'] as const
const SAME = 'Η διαφορά χάνεται μέσα στην αβεβαιότητα της θέρμανσης. Διάλεξε με άλλα κριτήρια ή ζήτα έναν περσινό λογαριασμό.'

export function rank(list: readonly Candidate[]): Ranking {
  const cost = (i: number) => list[i].cost
  const unknown = (i: number) => cost(i).charges === null
  const order = list.map((_, i) => i).sort((a, b) => cost(a).total.mid - cost(b).total.mid)
  const [best, second] = order
  const month = (i: number) => euro(cost(i).total.mid / 12)
  const tail = (i: number) => (unknown(i) ? ' τον μήνα, συν τα κοινόχρηστα' : ' τον μήνα, με όλα μέσα')

  if (list.length === 1) {
    const c = cost(best)
    return {
      order, winner: best, missingCharges: unknown(best) ? best : null,
      title: ['', month(best), tail(best)],
      detail: `Το ενοίκιο είναι ${euro(c.rent / 12)}. Με τα υπόλοιπα, από ${euro(c.total.low / 12)} έως ${euro(c.total.high / 12)}, ανάλογα με τη χρήση.`,
    }
  }

  /** Το a είναι φτηνότερο από το b ό,τι κι αν ισχύει για όσα δεν ξέρουμε. */
  const beats = (a: number, b: number): boolean => {
    if (unknown(a) && !unknown(b)) return false
    return cost(b).total.mid - cost(a).total.mid >= TOO_CLOSE && LEVELS.every((k) => cost(a).total[k] < cost(b).total[k])
  }

  // Το πρώτο δεν έχει κοινόχρηστα ενώ κάποιο άλλο έχει: λέμε μέχρι πόσο συμφέρει, δεν βγάζουμε νικητή.
  const cheapestKnown = order.find((i) => !unknown(i))
  if (unknown(best) && cheapestKnown !== undefined) {
    const limit = (cost(cheapestKnown).total.mid - cost(best).total.mid) / 12
    const { name } = list[best]
    return {
      order, winner: null, missingCharges: best,
      title: limit < 5
        ? [`Το ${name} συμφέρει μόνο με `, 'σχεδόν μηδενικά', ' κοινόχρηστα']
        : [`Το ${name} συμφέρει αν έχει κοινόχρηστα κάτω από `, euro(limit), ''],
      detail: `Δεν ξέρουμε πόσα είναι, γι’ αυτό δεν βγάζουμε φτηνότερο. Αν είναι περισσότερα, φτηνότερο βγαίνει το ${list[cheapestKnown].name}.`,
    }
  }

  const note = list.every((_, i) => unknown(i)) ? ' Δεν ξέρουμε κοινόχρηστα για κανένα, οπότε τα θεωρήσαμε ίσα.' : ''
  const close = order.slice(1).filter((i) => !beats(best, i))
  if (close.length) {
    const names = [best, ...close].map((i) => `το ${list[i].name}`)
    const joined = names.length > 3 ? `${names.length} σπίτια` : `${names.slice(0, -1).join(', ')} και ${names.at(-1)}`
    return { order, winner: null, missingCharges: null, title: [`${joined.replace(/^το/, 'Το')} βγαίνουν `, 'περίπου ίδια', ''], detail: SAME + note }
  }

  const gap = euro(cost(second).total.mid - cost(best).total.mid)
  const atLeast = unknown(second) && !unknown(best) ? 'τουλάχιστον ' : ''
  const lowestRent = Math.min(...list.map((c) => c.cost.rent))
  return {
    order, winner: best, missingCharges: null,
    title: [`Το ${list[best].name} βγαίνει ${atLeast}`, gap, ' φτηνότερο τον χρόνο'],
    detail: [
      list.length > 2 ? `Σε σχέση με το αμέσως επόμενο, το ${list[second].name}.` : '',
      cost(best).rent > lowestRent ? 'Παρότι δεν έχει το μικρότερο ενοίκιο.' : '',
      note.trim(),
    ].filter(Boolean).join(' '),
  }
}
