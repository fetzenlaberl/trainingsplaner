// "Eintippen" (phase AB4): texts and text boxes appear letter by letter in the animation.
// An item with `typeIn` types its text when it first shows up, when its text changes between
// scenes, and in the first scene right at the start of the animation.

import type { ItemType } from '../model/types'

export const TYPE_IN_TYPES: readonly ItemType[] = ['text', 'textbox']

export function canTypeIn(type: ItemType): boolean {
  return TYPE_IN_TYPES.includes(type)
}

/** Share of a transition used for typing; the rest shows the full text. */
export const TYPE_IN_SHARE = 0.75

/** Typing progress 0..1 at transition progress t. */
export function typeInProgress(t: number): number {
  return Math.max(0, Math.min(1, t / TYPE_IN_SHARE))
}

export interface RevealRow {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Visible part of each text row at typing progress p (0..1): rows fill one after the other,
 * in steps of `step` (about half a letter) so that it looks typed rather than wiped.
 */
export function revealRows(rows: RevealRow[], p: number, step: number): RevealRow[] {
  const total = rows.reduce((sum, r) => sum + r.w, 0)
  let left = step > 0 ? Math.floor((p * total) / step) * step : p * total
  const out: RevealRow[] = []
  for (const row of rows) {
    if (left <= 0) break
    out.push({ ...row, w: Math.min(row.w, left) })
    left -= row.w
  }
  return out
}

/** Rows of a text block (`count` rows of full `width`), for a box without per-line widths. */
export function blockRows(x: number, y: number, width: number, height: number, count: number): RevealRow[] {
  const n = Math.max(1, count)
  return Array.from({ length: n }, (_, i) => ({ x, y: y + (i * height) / n, w: width, h: height / n }))
}
