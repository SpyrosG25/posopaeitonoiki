import type { House } from './calc'
import { euro } from './format'
import { questions } from './questions'

/** Πάνω από τέτοια έκπτωση δεν έχει νόημα να το ζητήσεις. */
const REALISTIC = 0.2

/** Μήνυμα προς τον ιδιοκτήτη. target: το ενοίκιο από το οποίο και κάτω συμφέρει, αν υπάρχει. */
export function landlordMessage(h: House, target: number | null): string {
  const rent = h.rent ?? 0
  const offer = target === null ? null : Math.floor(target / 10) * 10
  const ask = offer !== null && offer > 0 && (rent - offer) / rent <= REALISTIC
    ? `\nΣυγκρίνω το συνολικό κόστος, μαζί με θέρμανση και κοινόχρηστα, και μου βγαίνει λίγο πιο ακριβό από ένα άλλο που βλέπω. Θα μπορούσαμε να συζητήσουμε ενοίκιο ${euro(offer)} αντί για ${euro(rent)};\n`
    : ''
  return `Καλησπέρα σας,

ενδιαφέρομαι για το σπίτι των ${h.area} τ.μ. που νοικιάζετε.
${ask}
Θα ήθελα να ρωτήσω:
${questions(h).map((q) => `- ${q}`).join('\n')}

Σας ευχαριστώ πολύ.`
}
