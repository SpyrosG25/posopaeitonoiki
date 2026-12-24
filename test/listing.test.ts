import { describe, expect, it } from 'vitest'
import { readListing, readPlace, readText } from '../src/listing'

// Φτιαχτά κείμενα με τη δομή που έχουν οι πραγματικές αγγελίες.
/** Λίστα που εμφανίζεται ίδια σε κάθε αγγελία, είτε υπάρχουν αυτά είτε όχι. */
const EVERYTHING = '\nΕσωτερικό\nΤζάκι\nΕνδοδαπέδια θέρμανση\nΗλιακός θερμοσίφωνας\nΝυχτερινό ρεύμα\nΠισίνα\nΡετιρέ\n'

describe('κείμενο αγγελίας', () => {
  it('πίνακας χαρακτηριστικών, κεντρική με πετρέλαιο', () => {
    const f = readText('Διαμέρισμα, 84τ.μ.\n€800 / μήνα\n€900\n2\nος\nΤιμή ανά τ.μ.\n€9,52\nΕμβαδόν οικοπέδου\n500τ.μ.\nΣύστημα θέρμανσης\nΚεντρική (Πετρέλαιο)\nΕνεργειακή κλάση\nΓ\n100%-141%\nΈτος κατασκευής\n1970' + EVERYTHING)
    expect(f).toEqual({ rent: 800, area: 84, heating: 'oil', building: 'classC', autonomy: 'central' })
  })

  it('χωρίς ενεργειακή κλάση παίρνει το έτος κατασκευής, όχι της ανακαίνισης', () => {
    const f = readText('Διαμέρισμα, 51τ.μ.\n€750 / μήνα\nΑνακαινισμένο ισόγειο με ηλεκτρική κουζίνα και κλιματισμό. Η θέρμανση είναι κεντρική με φυσικό αέριο.\nΕνεργειακή κλάση\nΕξαιρείται από την έκδοση ΠΕΑ\nΈτος κατασκευής\n1970\nΈτος ανακαίνισης\n2023' + EVERYTHING)
    expect(f).toEqual({ rent: 750, area: 51, heating: 'gas', building: 'pre1980', autonomy: 'central' })
  })

  it('ποσό με χιλιάδες, κοινόχρηστα, ρετιρέ μέσα στην περιγραφή', () => {
    const f = readText('€5.900 / μήνα\nΜοναδικό ρετιρέ 280 τ.μ. στον τελευταίο όροφο ενός παλιού κτιρίου στο κέντρο.\nΜηνιαία κοινόχρηστα\n€200\nΣύστημα θέρμανσης\nΑυτόνομη (Φυσικό αέριο)\nΕνεργειακή κλάση\nΔ' + EVERYTHING)
    expect(f).toEqual({ rent: 5900, area: 280, charges: 200, heating: 'gas', building: 'classD', autonomy: 'autonomous', exposed: true })
  })

  it('«Χωρίς κοινόχρηστα» σημαίνει μηδέν, ηλιακός μέσα στην περιγραφή', () => {
    const f = readText('Διαμέρισμα 67 τ.μ.\n620 € / μήνα\nΤιμή ανά τ.μ.: 9 €\nΕνεργειακή κλάση: Β+\nΧωρίς κοινόχρηστα\nΚαινούργια κλιματιστικά, πόρτα ασφαλείας, ηλιακός, συναγερμός, διπλά τζάμια')
    expect(f).toEqual({ rent: 620, area: 67, building: 'classB', charges: 0, water: 'solar' })
  })

  it('όλα κεφαλαία, το ποσό των κοινοχρήστων δεν γίνεται ενοίκιο', () => {
    const f = readText('ΕΝΟΙΚΙΑΖΕΤΑΙ 75ΤΜ, ΕΝΕΡΓΕΙΑΚΗ ΚΛΑΣΗ Η, ΑΥΤΟΝΟΜΗ ΘΕΡΜΑΝΣΗ ΠΕΤΡΕΛΑΙΟ, ΚΟΙΝΟΧΡΗΣΤΑ 30 ΕΥΡΩ, 650 ΕΥΡΩ')
    expect(f).toEqual({ rent: 650, area: 75, charges: 30, heating: 'oil', building: 'classH', autonomy: 'autonomous' })
  })

  it('τιμή πώλησης δεν είναι ενοίκιο', () => {
    expect(readText('Πώληση διαμέρισμα 90 τ.μ. 210.000 €').rent).toBeUndefined()
  })
})

describe('σύνδεσμος', () => {
  it('Χρυσή Ευκαιρία: ενοίκιο και τετραγωνικά από τη διεύθυνση', () => {
    expect(readListing('https://www.xe.gr/property/d/enoikiaseis-katoikion/abc/perioxh-620-67?x=1')).toEqual({
      found: { rent: 620, area: 67 }, url: 'https://www.xe.gr/property/d/enoikiaseis-katoikion/abc/perioxh-620-67?x=1', place: null,
    })
  })
  it('Spitogatos: κρατάει τον σύνδεσμο, δεν βγάζει στοιχεία', () => {
    expect(readListing('spitogatos.gr/aggelia/2100000000')).toEqual({ found: {}, url: 'https://spitogatos.gr/aggelia/2100000000', place: null })
  })
  it('δεν ξεγελιέται από άλλο σάιτ', () => {
    expect(readListing('https://fakexe.gr/a-620-67').found).toEqual({})
  })
})

describe('περιοχή', () => {
  it('παίρνει την περιοχή και όχι τη θέρμανση', () => {
    expect(readPlace('Διαμέρισμα, 84τ.μ.\nΔικαστήρια, Κυψέλη (Αθήνα - Κέντρο)\nΚεντρική (Πετρέλαιο)')).toBe('Κυψέλη')
    expect(readPlace('Διαμέρισμα 66 τ.μ.\n\nΠετρούπολη (Πανόραμα)')).toBe('Πετρούπολη')
    expect(readPlace('Αυτόνομη (Φυσικό αέριο)\n3ος (Σύνολο ορόφων: 3)')).toBeNull()
  })
})
