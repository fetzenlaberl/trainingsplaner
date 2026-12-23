// Soft ground shadows and a little depth for the standing items of the 3D view (phase AA5).

import type { Item, ItemType } from '../model/types'
import { realFigureOf } from '../realfigures/figureList'

/**
 * Soft shadow of a standing item as an ellipse in the item's own drawing units (meters at
 * size 1, y down, 0 = the item's point): the standing shapes are flat screen pictures, so the
 * shadow is drawn the same way, a little below and to the right as if lit from the front left.
 * Figures, perspective dummies and poles already bring their own shadow and get none here.
 */
export interface ShadowShape {
  cx: number
  cy: number
  rx: number
  ry: number
}

const DISC: ShadowShape = { cx: 0.35, cy: 0.95, rx: 1.2, ry: 0.42 }
const BALL: ShadowShape = { cx: 0.22, cy: 0.62, rx: 0.72, ry: 0.28 }

const SHADOWS: Partial<Record<ItemType, ShadowShape>> = {
  player: DISC,
  coach: DISC,
  referee: DISC,
  assistant: DISC,
  ball: BALL,
  medicineBall: BALL,
  coneFigure: { cx: 0.2, cy: 0.5, rx: 0.8, ry: 0.26 },
  cone: { cx: 0.12, cy: 0.38, rx: 0.62, ry: 0.22 },
  marker: { cx: 0.15, cy: 0.62, rx: 0.85, ry: 0.32 },
}

/** Goals: under the frame and the net (as drawn by GoalPerspectiveShape) */
const GOALS: Partial<Record<ItemType, { front: ShadowShape; side: ShadowShape }>> = {
  goalFront: { front: { cx: 0.2, cy: 0.6, rx: 4.2, ry: 0.75 }, side: { cx: 0, cy: 0.75, rx: 1.8, ry: 0.5 } },
  minigoalFront: { front: { cx: 0.08, cy: 0.24, rx: 0.95, ry: 0.32 }, side: { cx: 0, cy: 0.3, rx: 0.75, ry: 0.25 } },
}

/** Darkness in the middle of a shadow */
export const SHADOW_ALPHA = 0.55

/** Shape of the soft shadow of an item, or null for items without one. */
export function shadowShape(item: Pick<Item, 'type' | 'view' | 'real'>): ShadowShape | null {
  // Realistic figures have their shadow in the picture.
  if (realFigureOf(item)) return null
  const goal = GOALS[item.type]
  if (goal) return item.view === 'left' || item.view === 'right' ? goal.side : goal.front
  return SHADOWS[item.type] ?? null
}

/**
 * Shadow of a ball in the air: smaller and lighter the higher it flies (lift in meters).
 * Returns the factors for size and darkness.
 */
export function liftShadow(lift: number): { size: number; alpha: number } {
  const h = Math.max(0, lift)
  return { size: 1 / (1 + h * 0.12), alpha: 1 / (1 + h * 0.25) }
}

/** Haze over far items, the same color as the haze on the ground (glWarp.ts) */
export const HAZE_RGB = '199,214,219'

/**
 * Color stops of the haze over the standing items, from the front edge of the field (0) to
 * its back edge (1): growing with the square of the depth like on the ground, up to `strength`.
 */
export function hazeStops(strength = 0.2, steps = 5): (number | string)[] {
  const stops: (number | string)[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    stops.push(t, `rgba(${HAZE_RGB},${+(strength * t * t).toFixed(3)})`)
  }
  return stops
}
