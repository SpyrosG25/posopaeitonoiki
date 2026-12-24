import type { House } from './calc'
import type { Side } from './format'

export interface Question { side: Side | null; text: string }

/** Τι να ρωτήσεις πριν υπογράψεις, ανάλογα με όσα δεν ξέρουμε. */
export function questions(houses: readonly [House, House]): Question[] {
  const list: Question[] = [{ side: null, text: 'Μπορώ να δω τα κοινόχρηστα του περσινού Ιανουαρίου και Φεβρουαρίου;' }]

  houses.forEach((h, i) => {
    const ask = (text: string) => list.push({ side: i as Side, text })
    if (h.charges === null) ask('Πόσα είναι τα κοινόχρηστα τον μήνα, και τι έχουν μέσα;')
    if (h.heatingInCharges) return
    if (h.heating === 'unknown') ask('Με τι ζεσταίνεται το σπίτι;')
    if (h.autonomy === 'central') ask('Ποιες ώρες ανάβει η κεντρική θέρμανση; Αν κλείσω τα σώματα, πόσο πληρώνω;')
    else if (h.heating === 'oil' && h.autonomy === null) ask('Υπάρχει αυτονομία; Αν δεν ανάψω καθόλου, πόσο πάγιο πληρώνω;')
    if (h.heating === 'gas' && h.autonomy !== 'central') ask('Ο μετρητής αερίου είναι δικός μου ή κοινός;')
    if (h.building === 'pre1980') ask('Έχουν αλλάξει κουφώματα ή έχει μπει μόνωση;')
  })

  const allHaveClass = houses.every((h) => h.building.startsWith('class'))
  list.push({
    side: null,
    text: allHaveClass
      ? 'Μπορώ να δω το ενεργειακό πιστοποιητικό (ΠΕΑ), όχι μόνο την κλάση της αγγελίας;'
      : 'Ποια είναι η ενεργειακή κλάση στο πιστοποιητικό (ΠΕΑ);',
  })
  return list
}
