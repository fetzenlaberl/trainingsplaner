// Rulers around the field and guide lines of the editor: which field axis runs along each
// screen direction, where ticks go, and where a guide line lies on screen.

import type { Guide } from '../model/types'
import type { Rect } from './dimensions'
import type { Layout } from './layout'
import type { Orientation } from './orientation'

/** Width of a ruler strip in pixels. */
export const RULER_SIZE = 20

/**
 * Field axis along a screen direction. Landscape: x to the right, y downwards.
 * Portrait (field turned by -90°): y to the right, x upwards.
 */
export function axisAlong(direction: 'horizontal' | 'vertical', orientation: Orientation): Guide['axis'] {
  if (orientation === 'landscape') return direction === 'horizontal' ? 'x' : 'y'
  return direction === 'horizontal' ? 'y' : 'x'
}

/** Screen direction of the line a guide draws (a guide on axis x runs across x). */
export function guideDirection(axis: Guide['axis'], orientation: Orientation): 'vertical' | 'horizontal' {
  return axisAlong('horizontal', orientation) === axis ? 'vertical' : 'horizontal'
}

/** Screen pixel (x for vertical lines, y for horizontal ones) of a field coordinate on `axis`. */
export function fieldToScreen(axis: Guide['axis'], at: number, layout: Layout, vr: Rect, orientation: Orientation): number {
  if (orientation === 'landscape') {
    return axis === 'x' ? layout.offsetX + (at - vr.x) * layout.scale : layout.offsetY + (at - vr.y) * layout.scale
  }
  // Portrait: view x = field y, view y = -field x.
  return axis === 'y' ? layout.offsetX + (at - vr.x) * layout.scale : layout.offsetY + (-at - vr.y) * layout.scale
}

/** Field coordinate on `axis` at a screen pixel (the inverse of fieldToScreen). */
export function screenToField(axis: Guide['axis'], pixel: number, layout: Layout, vr: Rect, orientation: Orientation): number {
  if (orientation === 'landscape') {
    return axis === 'x' ? vr.x + (pixel - layout.offsetX) / layout.scale : vr.y + (pixel - layout.offsetY) / layout.scale
  }
  return axis === 'y' ? vr.x + (pixel - layout.offsetX) / layout.scale : -(vr.y + (pixel - layout.offsetY) / layout.scale)
}

const STEPS = [0.5, 1, 2, 5, 10, 20, 25, 50]
/** Labelled ticks are at least this far apart on screen. */
const MIN_LABEL_GAP = 44

/** Distance (meters) between labelled ticks for this zoom, and between small ticks. */
export function tickSteps(scale: number): { label: number; minor: number } {
  const label = STEPS.find((s) => s * scale >= MIN_LABEL_GAP) ?? STEPS[STEPS.length - 1]
  const minor = label >= 10 ? label / 5 : label / 2
  return { label, minor }
}

export interface Tick {
  /** Screen pixel along the ruler */
  pixel: number
  /** Meters from the field's corner (shown as label) */
  meters: number
  major: boolean
}

/**
 * Ticks of one ruler between two screen pixels. Labels count from the corner of the field
 * (`origin` = field coordinate of 0 m).
 */
export function rulerTicks(
  axis: Guide['axis'],
  fromPixel: number,
  toPixel: number,
  origin: number,
  layout: Layout,
  vr: Rect,
  orientation: Orientation,
): Tick[] {
  const { label, minor } = tickSteps(layout.scale)
  const a = screenToField(axis, fromPixel, layout, vr, orientation) - origin
  const b = screenToField(axis, toPixel, layout, vr, orientation) - origin
  const lo = Math.ceil(Math.min(a, b) / minor)
  const hi = Math.floor(Math.max(a, b) / minor)
  const ticks: Tick[] = []
  for (let i = lo; i <= hi && ticks.length < 1000; i++) {
    const meters = Math.round(i * minor * 100) / 100
    ticks.push({
      pixel: fieldToScreen(axis, meters + origin, layout, vr, orientation),
      meters,
      major: Math.abs(meters / label - Math.round(meters / label)) < 1e-6,
    })
  }
  return ticks
}

/**
 * Field coordinate the rulers count from: 0 m is the goal line and the touchline of the pitch
 * (or the corner of an own area), the same meters all objects are placed in. The grass around
 * the lines shows negative values.
 */
export function rulerOrigin(): number {
  return 0
}

/** Meters as shown on rulers and while dragging a guide ("12,5 m"). */
export function formatGuideMeters(meters: number): string {
  return `${(Math.round(meters * 10) / 10).toString().replace('.', ',')} m`
}

/** How close (pixels) a dragged point must come to a guide line to snap onto it. */
export const SNAP_DISTANCE_PX = 8

/**
 * Snaps a point (field meters) onto the nearest guide line of each axis within `tolerance`
 * meters – at a crossing onto both. Returns the point and the ids of the guides it snapped to.
 */
export function snapPoint(p: { x: number; y: number }, guides: Guide[], tolerance: number): { x: number; y: number; hits: string[] } {
  const nearest = (axis: Guide['axis']) => {
    let best: Guide | null = null
    for (const g of guides) {
      if (g.axis !== axis) continue
      const d = Math.abs(g.at - p[axis])
      if (d <= tolerance && (!best || d < Math.abs(best.at - p[axis]))) best = g
    }
    return best
  }
  const gx = nearest('x')
  const gy = nearest('y')
  return { x: gx ? gx.at : p.x, y: gy ? gy.at : p.y, hits: [gx, gy].filter((g) => g !== null).map((g) => g.id) }
}
