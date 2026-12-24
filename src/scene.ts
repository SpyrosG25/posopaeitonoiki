/** Οι δύο πολυκατοικίες. Επιστρέφει SVG κείμενο, χωρίς τιμές από τον χρήστη. */
import { LETTER } from './format'
import type { Side } from './format'

interface Block { awning: string; door: string; lit: boolean; night: boolean; old: boolean }

const LIGHT = '#ffd27a'
const DAY = { wall: '#fff5ee', shade: '#e9c9c6', slab: '#fff', slabShade: '#dcb4b6', base: '#c99aa6', roof: '#e6c4c2', glass: '#8c6a92', glassSide: '#7a587f' }
const NIGHT = { wall: '#b99fc0', shade: '#8f7399', slab: '#d3bfd7', slabShade: '#a88bb0', base: '#7a5f86', roof: '#9c81a5', glass: '#4b3157', glassSide: '#452c50' }

function awning(x: number, y: number, drop: number, color: string): string {
  const stripes = [0, 1, 2, 3]
    .map((i) => `<path d="M${x + 7 + i * 10} ${y + 1}h5l${(i * 1.4 - 0.8).toFixed(1)} ${drop}h-6.4Z" fill="#fff" opacity=".85"/>`)
    .join('')
  return `<path d="M${x + 2} ${y + 1}h40l6 ${drop}h-52Z" fill="${color}"/>${stripes}`
}

function floor(i: number, b: Block): string {
  const y = 40 + i * 37
  const c = b.night ? NIGHT : DAY
  const left = b.lit ? LIGHT : c.glass
  const right = b.lit && i % 3 !== 1 ? LIGHT : c.glass
  const side = b.lit && i % 2 ? '#f3b765' : c.glassSide
  const balcony = b.old
    ? `<rect x="4" y="${y + 18}" width="104" height="12" fill="${c.slab}"/><path d="M4 ${y + 30}h104" stroke="${c.slabShade}" stroke-width="3"/>`
    : `<rect x="4" y="${y + 17}" width="104" height="12" fill="${b.awning}" opacity=".28"/><path d="M4 ${y + 17}h104M4 ${y + 30}h104" stroke="${c.slab}" stroke-width="3"/>`
  return `
    <rect class="window" x="12" y="${y + 3}" width="38" height="25" fill="${left}"/>
    <rect class="window" x="62" y="${y + 3}" width="38" height="25" fill="${right}"/>
    <path d="M31 ${y + 3}v25M81 ${y + 3}v25" stroke="${c.wall}" stroke-width="2"/>
    <rect class="window" x="118" y="${y + 7}" width="11" height="14" fill="${side}"/>
    ${(b.old ? i !== 2 : i === 1) ? awning(8, y, 13, b.awning) : ''}
    ${(b.old ? i > 0 : i !== 1) ? awning(58, y, b.old ? 13 : 9, b.awning) : ''}
    ${balcony}`
}

/** Μία πολυκατοικία, στημένη πάνω στο κάτω άκρο ενός viewBox="-8 0 152 216". */
export function building(side: Side, look: { lit: boolean; solar: boolean; night?: boolean }): string {
  const night = look.night ?? false
  const c = night ? NIGHT : DAY
  const b: Block = side === 0
    ? { awning: '#1a7354', door: '#0f4a36', lit: look.lit, night, old: true }
    : { awning: '#2857b8', door: '#183a80', lit: look.lit, night, old: false }
  const solar = `<path d="M22 30 44 12l5 3-20 17Z" fill="#46618f"/><rect x="38" y="6" width="26" height="8" rx="4" fill="${c.slab}"/><path d="M58 14v18" stroke="#6d5872" stroke-width="2"/>`
  return `
    ${look.solar ? solar : ''}
    <path d="M98 34V8M90 13h16M92 19h12" stroke="#6d5872" stroke-width="1.6"/><path d="M76 34V22h34v12Z" fill="${c.roof}"/>
    <rect y="32" width="136" height="184" fill="${c.wall}"/><rect x="112" y="32" width="24" height="184" fill="${c.shade}"/>
    <rect x="-3" y="30" width="142" height="5" fill="${c.slab}"/><path d="M112 30h27v5h-27Z" fill="${c.slabShade}"/>
    ${[0, 1, 2, 3].map((i) => floor(i, b)).join('')}
    <rect y="188" width="136" height="28" fill="${c.base}"/><rect x="50" y="192" width="24" height="24" fill="${look.lit ? '#ffd27a' : b.door}"/>
    <path d="M8 188h8v28H8ZM98 188h8v28h-8Z" fill="${c.wall}"/>
    <circle cx="62" cy="185" r="13" fill="${b.awning}" stroke="#fff" stroke-width="2.5"/>
    <text x="62" y="190.5" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${LETTER[side]}</text>`
}
