// Spotlights (phase AB2): a dark, soft circle on the grass under an important player, and
// circle zones drawn as a soft spot with their label inside (e.g. a pressing trap).

import type { ItemType } from '../model/types'

/** Items that can get a spotlight under them */
export const SPOT_TYPES: readonly ItemType[] = [
  'player',
  'figure',
  'coach',
  'referee',
  'assistant',
  'refereeFigure',
  'assistantFigure',
  'marker',
]

/** Radius of the spotlight under an item in meters at item size 1 */
export const ITEM_SPOT_RADIUS = 3.2
/** Darkness in the middle of a spotlight under an item */
export const ITEM_SPOT_ALPHA = 0.5

/** Fill of a zone when it becomes a spotlight and was hardly visible before */
export const SPOT_ZONE_FILL = '#0b1220'
export const SPOT_ZONE_MIN_OPACITY = 0.45

/**
 * Color stops of a soft spot from the middle (0) to the edge (1): full strength inside, a
 * smooth fade over the outer part, so the circle has no hard edge.
 */
export function spotStops(alpha: number): [number, number][] {
  const a = Math.min(1, Math.max(0, alpha))
  return [
    [0, a],
    [0.55, a * 0.92],
    [0.8, a * 0.55],
    [1, 0],
  ]
}

/** Writes `#rrggbb` (or any CSS color) with an alpha into an rgba() string where possible. */
export function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color)
  if (!m) return color
  const n = Number.parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${+alpha.toFixed(3)})`
}
