export const LETTER = ['Α', 'Β'] as const
export type Side = 0 | 1
export const other = (side: Side): Side => (side === 0 ? 1 : 0)

export const euro = (n: number): string => `${Math.round(n).toLocaleString('el-GR')}\u00a0€`

/** «1.200», «750,50 €», «750.5» → αριθμός. null αν δεν είναι αριθμός. */
export function parseNumber(text: string): number | null {
  const clean = text.replace(/[\s€]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const n = parseFloat(clean)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
