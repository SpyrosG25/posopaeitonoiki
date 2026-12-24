import type { Estimate, House, YearlyCost } from './calc'
import { LETTER, euro, other } from './format'
import type { Side } from './format'

export interface Verdict {
  /** null = δεν βγαίνει φτηνότερο */
  winner: Side | null
  title: string
  detail: string
  /** Το σπίτι που του λείπουν τα κοινόχρηστα, όταν λείπουν μόνο από το ένα */
  missingCharges: Side | null
}

/** Κάτω από αυτή τη διαφορά τον χρόνο, τα θεωρούμε ίδια. */
const TOO_CLOSE = 60

const LEVELS = ['low', 'mid', 'high'] as const
const diff = (a: Estimate, b: Estimate) => LEVELS.map((k) => a[k] - b[k])

export function compare(houses: readonly [House, House], costs: readonly [YearlyCost, YearlyCost]): Verdict {
  const unknown = houses.map((h) => h.charges === null)
  if (unknown[0] !== unknown[1]) return compareWithMissing(costs, unknown[0] ? 0 : 1)

  const d = diff(costs[0].total, costs[1].total)
  const [min, mid, max] = [Math.min(...d), d[1], Math.max(...d)]
  const note = unknown[0] ? ' Δεν ξέρουμε κοινόχρηστα για κανένα, οπότε τα θεωρήσαμε ίσα.' : ''

  if (Math.abs(mid) < TOO_CLOSE || min * max <= 0) {
    return {
      winner: null, missingCharges: null, title: 'Βγαίνουν περίπου ίδια',
      detail: 'Η διαφορά χάνεται μέσα στην αβεβαιότητα της θέρμανσης. Διάλεξε με άλλα κριτήρια ή ζήτα έναν περσινό λογαριασμό.' + note,
    }
  }

  const winner: Side = mid > 0 ? 1 : 0
  const [win, lose] = [costs[winner], costs[other(winner)]]
  const [near, far] = [Math.abs(min), Math.abs(max)].sort((a, b) => a - b)
  const breakEven = (lose.total.mid - win.total.mid + win.rent) / 12
  return {
    winner, missingCharges: null,
    title: `Το ${LETTER[winner]} βγαίνει ${euro(Math.abs(mid))} φτηνότερο τον χρόνο`,
    detail:
      (win.rent > lose.rent ? 'Παρότι έχει μεγαλύτερο ενοίκιο. ' : '') +
      (far - near > 20 ? `Ανάλογα με τη χρήση, από ${euro(near)} έως ${euro(far)}. ` : '') +
      `Συμφέρει μέχρι περίπου ${euro(breakEven)} ενοίκιο.` + note,
  }
}

/** Ξέρουμε κοινόχρηστα μόνο για το ένα: δεν βγάζουμε νικητή, λέμε μέχρι πόσο συμφέρει το άλλο. */
function compareWithMissing(costs: readonly [YearlyCost, YearlyCost], missing: Side): Verdict {
  const known = other(missing)
  const limit = diff(costs[known].total, costs[missing].total).map((x) => x / 12)
  const [min, mid, max] = [Math.min(...limit), limit[1], Math.max(...limit)]
  const [M, K] = [LETTER[missing], LETTER[known]]

  if (max <= 0) {
    return { winner: known, missingCharges: missing, title: `Το ${K} βγαίνει φτηνότερο`, detail: `Ακόμα και με μηδενικά κοινόχρηστα στο ${M}.` }
  }
  if (mid < 5) {
    return { winner: null, missingCharges: missing, title: `Το ${M} συμφέρει μόνο με σχεδόν μηδενικά κοινόχρηστα`, detail: 'Δεν ξέρουμε πόσα είναι. Ρώτα πριν αποφασίσεις.' }
  }
  return {
    winner: null, missingCharges: missing,
    title: `Το ${M} συμφέρει αν έχει κοινόχρηστα κάτω από ${euro(mid)}`,
    detail: `Δεν ξέρουμε πόσα είναι, γι’ αυτό δεν βγάζουμε φτηνότερο. Το όριο είναι περίπου: από ${euro(Math.max(0, min))} έως ${euro(max)}, ανάλογα με τη χρήση.`,
  }
}
