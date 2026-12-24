/** Οι δύο πολυκατοικίες. Επιστρέφει SVG κείμενο, χωρίς τιμές από τον χρήστη. */

interface Block { x: number; awning: string; door: string; letter: string; lit: boolean; solar: boolean; old: boolean }

const DARK = '#8c6a92'
const LIGHT = '#ffd27a'

function awning(x: number, y: number, drop: number, color: string): string {
  const stripes = [0, 1, 2, 3]
    .map((i) => `<path d="M${x + 7 + i * 10} ${y + 1}h5l${(i * 1.4 - 0.8).toFixed(1)} ${drop}h-6.4Z" fill="#fff" opacity=".85"/>`)
    .join('')
  return `<path d="M${x + 2} ${y + 1}h40l6 ${drop}h-52Z" fill="${color}"/>${stripes}`
}

function floor(i: number, b: Block): string {
  const y = 40 + i * 37
  const left = b.lit ? LIGHT : DARK
  const right = b.lit && i % 3 !== 1 ? LIGHT : DARK
  const side = b.lit && i % 2 ? '#f3b765' : '#7a587f'
  const balcony = b.old
    ? `<rect x="4" y="${y + 18}" width="104" height="12" fill="#fff"/><path d="M4 ${y + 30}h104" stroke="#d9b1b5" stroke-width="3"/>`
    : `<rect x="4" y="${y + 17}" width="104" height="12" fill="${b.awning}" opacity=".28"/><path d="M4 ${y + 17}h104M4 ${y + 30}h104" stroke="#fff" stroke-width="3"/>`
  return `
    <rect class="window" x="12" y="${y + 3}" width="38" height="25" fill="${left}"/>
    <rect class="window" x="62" y="${y + 3}" width="38" height="25" fill="${right}"/>
    <path d="M31 ${y + 3}v25M81 ${y + 3}v25" stroke="#fff5ee" stroke-width="2"/>
    <rect class="window" x="118" y="${y + 7}" width="11" height="14" fill="${side}"/>
    ${(b.old ? i !== 2 : i === 1) ? awning(8, y, 13, b.awning) : ''}
    ${(b.old ? i > 0 : i !== 1) ? awning(58, y, b.old ? 13 : 9, b.awning) : ''}
    ${balcony}`
}

function block(b: Block): string {
  const solar = '<path d="M22 30 44 12l5 3-20 17Z" fill="#46618f"/><rect x="38" y="6" width="26" height="8" rx="4" fill="#fff"/><path d="M58 14v18" stroke="#6d5872" stroke-width="2"/>'
  return `<g transform="translate(${b.x} 0)">
    ${b.solar ? solar : ''}
    <path d="M98 34V8M90 13h16M92 19h12" stroke="#6d5872" stroke-width="1.6"/><path d="M76 34V22h34v12Z" fill="#e6c4c2"/>
    <rect y="32" width="136" height="184" fill="#fff5ee"/><rect x="112" y="32" width="24" height="184" fill="#e9c9c6"/>
    <rect x="-3" y="30" width="142" height="5" fill="#fff"/><path d="M112 30h27v5h-27Z" fill="#dcb4b6"/>
    ${[0, 1, 2, 3].map((i) => floor(i, b)).join('')}
    <rect y="188" width="136" height="28" fill="#c99aa6"/><rect x="50" y="192" width="24" height="24" fill="${b.door}"/>
    <path d="M8 188h8v28H8ZM98 188h8v28h-8Z" fill="#fff5ee"/>
    <circle cx="62" cy="185" r="13" fill="${b.awning}" stroke="#fff" stroke-width="2.5"/>
    <text x="62" y="190.5" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${b.letter}</text>
  </g>`
}

const tree = (x: number, scale: number) => `<g transform="translate(${x} 216) scale(${scale})">
  <path d="M-2 0v-24h4V0Z" fill="#6b4256"/><circle cy="-34" r="17" fill="#3f7d5b"/>
  <path d="M4-50.5A17 17 0 0 1-8-19 20 20 0 0 0 4-50.5Z" fill="#5c9a6c"/>
  <g fill="#ffa14a"><circle cx="-7" cy="-31" r="2.6"/><circle cx="6" cy="-40" r="2.6"/><circle cx="8" cy="-26" r="2.6"/></g></g>`

/** lit: ποιο σπίτι έχει αναμμένα φώτα (null = κανένα) */
export function buildings(lit: 0 | 1 | null, solar: readonly [boolean, boolean], trees = false): string {
  return (
    block({ x: 48, awning: '#1a7354', door: '#0f4a36', letter: 'Α', lit: lit === 0, solar: solar[0], old: true }) +
    block({ x: 216, awning: '#2857b8', door: '#183a80', letter: 'Β', lit: lit === 1, solar: solar[1], old: false }) +
    (trees ? tree(24, 0.95) + tree(200, 0.8) + tree(378, 1) : '')
  )
}
