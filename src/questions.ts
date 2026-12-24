import type { House } from './calc'

/** Τι να ρωτήσεις για ένα σπίτι πριν υπογράψεις, ανάλογα με όσα δεν ξέρουμε. */
export function questions(h: House): string[] {
  const list: string[] = []
  list.push(h.charges === null
    ? 'Πόσα είναι τα κοινόχρηστα τον μήνα, και τι έχουν μέσα;'
    : 'Μπορώ να δω τα κοινόχρηστα του περσινού Ιανουαρίου και Φεβρουαρίου;')
  if (!h.heatingInCharges) {
    if (h.heating === 'unknown' && h.heatingBill === null) list.push('Με τι ζεσταίνεται το σπίτι;')
    if (h.autonomy === 'central') list.push('Ποιες ώρες ανάβει η κεντρική θέρμανση; Αν κλείσω τα σώματα, πόσο πληρώνω;')
    else if (h.heating === 'oil' && h.autonomy === null) list.push('Υπάρχει αυτονομία; Αν δεν ανάψω καθόλου, πόσο πάγιο πληρώνω;')
    if (h.heating === 'gas' && h.autonomy !== 'central') list.push('Ο μετρητής αερίου είναι δικός μου ή κοινός;')
    if (h.building === 'pre1980') list.push('Έχουν αλλάξει κουφώματα ή έχει μπει μόνωση;')
  }
  if (h.water === 'unknown') list.push('Με τι ζεσταίνεται το νερό; Υπάρχει ηλιακός;')
  list.push(h.building.startsWith('class')
    ? 'Μπορώ να δω το ενεργειακό πιστοποιητικό (ΠΕΑ), όχι μόνο την κλάση της αγγελίας;'
    : 'Ποια είναι η ενεργειακή κλάση στο πιστοποιητικό (ΠΕΑ);')
  return list
}
