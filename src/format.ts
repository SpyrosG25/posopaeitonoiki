export const euro = (n: number): string => `${Math.round(n).toLocaleString('el-GR')}\u00a0€`

/** «1.200», «750,50 €», «750.5» → αριθμός. null αν δεν είναι αριθμός. */
export function parseNumber(text: string): number | null {
  const clean = text.replace(/[\s€]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const n = parseFloat(clean)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Στρογγυλεύει ποσά ώστε να βγάζουν ακριβώς το στρογγυλό τους άθροισμα. */
export function roundTogether(amounts: readonly number[]): number[] {
  const whole = amounts.map(Math.floor)
  let left = Math.round(amounts.reduce((a, b) => a + b, 0)) - whole.reduce((a, b) => a + b, 0)
  for (const i of amounts.map((_, i) => i).sort((a, b) => (amounts[b] % 1) - (amounts[a] % 1))) if (left-- > 0) whole[i]++
  return whole
}
