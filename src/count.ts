/**
 * Ανώνυμη μέτρηση χρήσης με το GoatCounter. Στέλνουμε μόνο το όνομα της ενέργειας,
 * ποτέ ενοίκια ή στοιχεία σπιτιών. Κάθε ενέργεια μετράει μία φορά ανά άνοιγμα της σελίδας.
 */
const TITLES = {
  'result': 'Είδε αποτέλεσμα',
  'share': 'Πάτησε «Στείλε τη σύγκριση»',
  'message': 'Άνοιξε το μήνυμα στον ιδιοκτήτη',
  'opened-shared': 'Άνοιξε σύγκριση που του έστειλαν',
} as const
type Action = keyof typeof TITLES

declare global {
  interface Window { goatcounter?: { count?: (v: { path: string; title: string; event: true }) => void } }
}

const sent = new Set<Action>()

export function count(action: Action) {
  if (sent.has(action)) return
  sent.add(action)
  const send = () => window.goatcounter?.count?.({ path: action, title: TITLES[action], event: true })
  // Ο μετρητής φορτώνει τελευταίος. Αν τον κόβει κάποιος adblocker, δεν γίνεται τίποτα.
  if (window.goatcounter?.count) send()
  else addEventListener('load', send, { once: true })
}
