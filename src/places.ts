/**
 * Πόσο κρύο κάνει σε κάθε μέρος, σε βαθμοημέρες θέρμανσης τον χρόνο (βάση 18 °C).
 * Πηγή: ΤΟΤΕΕ 20701-3 του ΤΕΕ, πίνακας 3.7, για 62 σταθμούς.
 * Όπου μια πόλη δεν έχει δικό της σταθμό, το σχόλιο γράφει ποιον χρησιμοποιούμε. Αυτή η επιλογή είναι δική μας.
 */
type Row = readonly [id: string, label: string, degreeDays: number]

const AREAS = {
  'Αττική': [
    ['athens', 'Αθήνα και γύρω δήμοι', 1186], // Ν. Φιλαδέλφεια
    ['piraeus', 'Πειραιάς, νότια προάστια', 947], // Ελληνικό
    ['kifisia', 'Κηφισιά, Πεντέλη, Διόνυσος', 1395], // Τανάγρα
    ['eastattica', 'Παλλήνη, Ραφήνα, Λαύριο', 1186], // Ν. Φιλαδέλφεια
    ['westattica', 'Ελευσίνα, Μέγαρα', 1186], // Ν. Φιλαδέλφεια
    ['kythira', 'Κύθηρα', 940],
  ],
  'Κεντρική Μακεδονία': [
    ['thessaloniki', 'Θεσσαλονίκη', 1677],
    ['katerini', 'Κατερίνη', 1677], // Θεσσαλονίκη
    ['veria', 'Βέροια', 1818], // Τρίκαλα Ημαθίας
    ['giannitsa', 'Γιαννιτσά', 1818], // Τρίκαλα Ημαθίας
    ['edessa', 'Έδεσσα, Νάουσα', 1857],
    ['kilkis', 'Κιλκίς', 1865], // Σέρρες
    ['serres', 'Σέρρες', 1865],
    ['halkidiki', 'Χαλκιδική, παραλία', 1677], // Θεσσαλονίκη
    ['polygyros', 'Πολύγυρος', 1943],
  ],
  'Ανατολική Μακεδονία και Θράκη': [
    ['kavala', 'Καβάλα', 1790], // Χρυσούπολη
    ['drama', 'Δράμα', 1746],
    ['nevrokopi', 'Νευροκόπι', 2537], // Φλώρινα
    ['xanthi', 'Ξάνθη', 1670],
    ['komotini', 'Κομοτηνή', 1821],
    ['alexandroupoli', 'Αλεξανδρούπολη', 1815],
    ['orestiada', 'Ορεστιάδα, Διδυμότειχο', 1865], // Σέρρες
  ],
  'Δυτική Μακεδονία': [
    ['kozani', 'Κοζάνη, Πτολεμαΐδα', 2337],
    ['grevena', 'Γρεβενά', 2337], // Κοζάνη
    ['kastoria', 'Καστοριά', 2420],
    ['florina', 'Φλώρινα', 2537],
  ],
  'Ήπειρος': [
    ['ioannina', 'Ιωάννινα', 1937],
    ['arta', 'Άρτα', 1313],
    ['preveza', 'Πρέβεζα', 1001], // Λευκάδα
    ['igoumenitsa', 'Ηγουμενίτσα', 1074], // Κέρκυρα
    ['konitsa', 'Κόνιτσα', 1869],
    ['metsovo', 'Μέτσοβο', 2491], // Καρπενήσι
  ],
  'Θεσσαλία': [
    ['larisa', 'Λάρισα', 1718],
    ['volos', 'Βόλος', 1515], // Αγχίαλος
    ['trikala', 'Τρίκαλα', 1665],
    ['karditsa', 'Καρδίτσα', 1810],
    ['sporades', 'Σκιάθος, Σκόπελος', 1061], // Σκύρος
  ],
  'Στερεά Ελλάδα': [
    ['lamia', 'Λαμία', 1449],
    ['chalkida', 'Χαλκίδα', 1130],
    ['livadia', 'Λιβαδειά, Θήβα', 1430], // Αλίαρτος
    ['amfissa', 'Άμφισσα', 1449], // Λαμία
    ['karpenisi', 'Καρπενήσι', 2491],
    ['karystos', 'Κάρυστος', 983],
    ['skyros', 'Σκύρος', 1061],
  ],
  'Δυτική Ελλάδα': [
    ['patra', 'Πάτρα, Αίγιο', 1008],
    ['agrinio', 'Αγρίνιο', 1237],
    ['messolongi', 'Μεσολόγγι, Ναύπακτος', 1013], // Άραξος
    ['pyrgos', 'Πύργος', 1079],
    ['amaliada', 'Αμαλιάδα', 1119], // Ανδραβίδα
    ['kalavryta', 'Καλάβρυτα', 1967], // Τρίπολη
  ],
  'Πελοπόννησος': [
    ['kalamata', 'Καλαμάτα', 1004],
    ['tripoli', 'Τρίπολη', 1967],
    ['korinthos', 'Κόρινθος', 1192],
    ['argos', 'Άργος, Ναύπλιο', 1327],
    ['sparti', 'Σπάρτη', 1080],
    ['methoni', 'Μεθώνη, Πύλος', 844],
  ],
  'Ιόνια Νησιά': [
    ['kerkyra', 'Κέρκυρα', 1074],
    ['lefkada', 'Λευκάδα', 1001],
    ['kefalonia', 'Κεφαλονιά, Ιθάκη', 856],
    ['zakynthos', 'Ζάκυνθος', 1022],
  ],
  'Βόρειο Αιγαίο': [
    ['mytilini', 'Λέσβος', 1080],
    ['chios', 'Χίος', 1123],
    ['samos', 'Σάμος, Ικαρία', 976],
    ['limnos', 'Λήμνος', 1485],
  ],
  'Νότιο Αιγαίο': [
    ['syros', 'Σύρος, Μύκονος, Τήνος', 790],
    ['paros', 'Πάρος, Σαντορίνη', 874],
    ['naxos', 'Νάξος', 735],
    ['milos', 'Μήλος', 962],
    ['rodos', 'Ρόδος', 702],
    ['kos', 'Κως, Κάλυμνος', 952],
  ],
  'Κρήτη': [
    ['heraklion', 'Ηράκλειο', 702],
    ['chania', 'Χανιά', 781],
    ['rethymno', 'Ρέθυμνο', 579],
    ['agnikolaos', 'Άγιος Νικόλαος, Σητεία', 684],
    ['ierapetra', 'Ιεράπετρα', 573],
  ],
} as const satisfies Record<string, readonly Row[]>

export type Area = keyof typeof AREAS
export type Place = (typeof AREAS)[Area][number][0]
export interface PlaceInfo { label: string; area: Area; factor: number; months: number }

/** Το σημείο αναφοράς για τη θέρμανση στο BUILDING: Αθήνα. */
const REFERENCE = 1186

export const PLACES = Object.fromEntries(
  (Object.entries(AREAS) as [Area, readonly Row[]][]).flatMap(([area, rows]) =>
    rows.map(([id, label, dd]): [string, PlaceInfo] => [id, {
      label, area, factor: dd / REFERENCE,
      // Πόσους μήνες ανάβει η θέρμανση. Δική μας παραδοχή.
      months: dd < 1500 ? 4 : dd < 1900 ? 5 : 6,
    }])),
) as Record<Place, PlaceInfo>

export const AREA_NAMES = Object.keys(AREAS) as Area[]
export const placesIn = (area: Area) => AREAS[area].map(([id]) => id) as Place[]

/** Οι τέσσερις παλιές επιλογές, για όσα σπίτια ή συνδέσμους αποθηκεύτηκαν πριν από τη λίστα. */
const OLD: Record<string, Place> = { central: 'athens', south: 'paros', north: 'thessaloniki', cold: 'kozani' }

export function toPlace(id: unknown): Place | null {
  if (typeof id !== 'string') return null
  if (Object.hasOwn(PLACES, id)) return id as Place
  return Object.hasOwn(OLD, id) ? OLD[id] : null
}
