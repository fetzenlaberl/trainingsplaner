// Position icon (player shape 'badge', version 81): helpers shared by drawing and tests.

/** Letter size of a position code by its length: 1–2 characters big, 3 smaller, 4 and more smallest. */
export function badgeFontSize(code: string): number {
  const n = [...code].length
  return n <= 2 ? 1.12 : n === 3 ? 0.84 : n === 4 ? 0.66 : 0.56
}
