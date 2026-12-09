// Arranging several selected elements: align, distribute evenly, mirror, and lay out objects
// as a row, a circle or a grid. Directions are meant as seen on the screen ("view"), so in
// portrait (field shown turned by -90°) "left/right" runs along the field's width.
// Pure functions: they return changed copies of the elements, the store writes them.

import { fromView, toView, type Orientation } from '../field/orientation'
import type { Item, Line, Point, Zone } from '../model/types'

export interface Selection {
  items: Item[]
  lines: Line[]
  zones: Zone[]
}

export type AlignEdge = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom'
export type ScreenAxis = 'horizontal' | 'vertical'

/** Reference point of an element: object and zone centre, middle of a line's bounding box. */
function anchor(el: Item | Line | Zone): Point {
  if ('points' in el) {
    const xs = el.points.map((p) => p.x)
    const ys = el.points.map((p) => p.y)
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  }
  return { x: el.x, y: el.y }
}

function moved<T extends Item | Line | Zone>(el: T, d: Point): T {
  if (d.x === 0 && d.y === 0) return el
  if ('points' in el) return { ...el, points: el.points.map((p) => ({ x: p.x + d.x, y: p.y + d.y })) }
  return { ...el, x: el.x + d.x, y: el.y + d.y }
}

const round = (v: number) => Math.round(v * 1000) / 1000

function all(sel: Selection): (Item | Line | Zone)[] {
  return [...sel.items, ...sel.lines, ...sel.zones]
}

/** Moves every element by its own offset (in field meters). */
function shiftEach(sel: Selection, offset: (el: Item | Line | Zone) => Point): Selection {
  return {
    items: sel.items.map((el) => moved(el, offset(el))),
    lines: sel.lines.map((el) => moved(el, offset(el))),
    zones: sel.zones.map((el) => moved(el, offset(el))),
  }
}

/** A move on the screen as a move on the field. */
function viewDelta(dx: number, dy: number, orientation: Orientation): Point {
  const d = fromView({ x: dx, y: dy }, orientation)
  return { x: round(d.x) + 0, y: round(d.y) + 0 }
}

/** Lines up the elements at the edge or middle (as on the screen) of their common extent. */
export function alignSelection(sel: Selection, edge: AlignEdge, orientation: Orientation): Selection {
  const list = all(sel)
  if (list.length < 2) return sel
  const view = (el: Item | Line | Zone) => toView(anchor(el), orientation)
  const xs = list.map((el) => view(el).x)
  const ys = list.map((el) => view(el).y)
  const target =
    edge === 'left' ? Math.min(...xs)
    : edge === 'right' ? Math.max(...xs)
    : edge === 'centerX' ? (Math.min(...xs) + Math.max(...xs)) / 2
    : edge === 'top' ? Math.min(...ys)
    : edge === 'bottom' ? Math.max(...ys)
    : (Math.min(...ys) + Math.max(...ys)) / 2
  const horizontal = edge === 'left' || edge === 'right' || edge === 'centerX'
  return shiftEach(sel, (el) => {
    const v = view(el)
    return horizontal ? viewDelta(target - v.x, 0, orientation) : viewDelta(0, target - v.y, orientation)
  })
}

/** Equal gaps between the elements along one screen direction; the outermost two stay. */
export function distributeSelection(sel: Selection, axis: ScreenAxis, orientation: Orientation): Selection {
  const list = all(sel)
  if (list.length < 3) return sel
  const coord = (el: Item | Line | Zone) => {
    const v = toView(anchor(el), orientation)
    return axis === 'horizontal' ? v.x : v.y
  }
  const sorted = [...list].sort((a, b) => coord(a) - coord(b))
  const first = coord(sorted[0])
  const step = (coord(sorted[sorted.length - 1]) - first) / (sorted.length - 1)
  const targets = new Map(sorted.map((el, i) => [el.id, first + i * step]))
  return shiftEach(sel, (el) => {
    const d = targets.get(el.id)! - coord(el)
    return axis === 'horizontal' ? viewDelta(d, 0, orientation) : viewDelta(0, d, orientation)
  })
}

/** Objects whose rotation is a reading direction, not a facing: kept when mirroring. */
const READABLE: Item['type'][] = ['text', 'textbox']

/** 0–360 like the rest of the app. */
const angle = (deg: number) => ((deg % 360) + 360) % 360

/**
 * Mirrors the elements at the middle of their extent, left↔right or top↔bottom as on the screen.
 * Objects turn to face the mirrored way, lines and zones (also free corners) are mirrored.
 */
export function mirrorSelection(sel: Selection, axis: ScreenAxis, orientation: Orientation, field?: FieldMiddle): Selection {
  const list = all(sel)
  if (list.length === 0) return sel
  // Which field axis is flipped: screen left/right is the field length in landscape, its width in portrait.
  const flipX = (axis === 'horizontal') === (orientation === 'landscape')
  const anchors = list.flatMap((el) => ('points' in el ? el.points : [anchor(el)]))
  const values = anchors.map((p) => (flipX ? p.x : p.y))
  // At the given middle of the field ("gegengleich"), otherwise at the middle of the selection.
  const middle = field ? (flipX ? field.x : field.y) : (Math.min(...values) + Math.max(...values)) / 2
  const flip = (p: Point): Point => (flipX ? { x: round(2 * middle - p.x), y: p.y } : { x: p.x, y: round(2 * middle - p.y) })
  return {
    items: sel.items.map((item) => {
      const p = flip(item)
      // A facing (angle from the x axis) mirrored at a vertical line is 180 − a, at a horizontal line −a.
      const rotation = READABLE.includes(item.type) ? item.rotation : angle(flipX ? 180 - item.rotation : -item.rotation)
      return { ...item, x: p.x, y: p.y, rotation }
    }),
    lines: sel.lines.map((line) => ({ ...line, points: line.points.map(flip) })),
    zones: sel.zones.map((zone) => {
      const p = flip(zone)
      // Shape mirrored: own x axis flipped, turned to −r (x) or 180 − r (y), which keeps regular shapes as they are.
      const rotation = angle(flipX ? -zone.rotation : 180 - zone.rotation)
      const corners = zone.corners ? zone.corners.map((c) => ({ x: -c.x, y: c.y })) : null
      return { ...zone, x: p.x, y: p.y, rotation, corners }
    }),
  }
}

/** Middle of the visible field (meters), for mirrored copies on the other side. */
export interface FieldMiddle {
  x: number
  y: number
}

export type Direction = 'right' | 'down' | 'left' | 'up'

export const MAX_REPEATS = 10

/** Size of the selection along a screen direction (meters, from reference point to reference point, objects/zones with their size ignored). */
export function selectionExtent(sel: Selection, direction: Direction, orientation: Orientation): number {
  const points = all(sel).flatMap((el) => ('points' in el ? el.points : [anchor(el)])).map((p) => toView(p, orientation))
  if (points.length === 0) return 0
  const values = points.map((p) => (direction === 'left' || direction === 'right' ? p.x : p.y))
  return Math.max(...values) - Math.min(...values)
}

/**
 * Copies of the selection, each moved one more step in a screen direction (k × distance).
 * The elements keep their ids here; the store gives the copies new ones.
 */
export function repeatSelection(sel: Selection, copies: number, direction: Direction, distance: number, orientation: Orientation): Selection[] {
  const n = Math.max(1, Math.min(MAX_REPEATS, Math.round(copies)))
  const step = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }[direction]
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 1) * distance
    const d = viewDelta(step[0] * k, step[1] * k, orientation)
    return shiftEach(sel, () => d)
  })
}

export type Layout =
  | { kind: 'row'; axis: ScreenAxis; spacing: number }
  | { kind: 'circle'; diameter: number }
  | { kind: 'grid'; columns: number; spacing: number }

export const MIN_SPACING = 0.5
export const MAX_SPACING = 50
export const MIN_DIAMETER = 2
export const MAX_DIAMETER = 100

/**
 * Lays out the selected objects around their common centre: a row (in the order they had along
 * that direction), a circle (in the order of their angle, the first at the top) or a grid
 * (row by row, as read on the screen). Lines and zones stay where they are.
 */
export function layoutItems(items: Item[], layout: Layout, orientation: Orientation): Item[] {
  if (items.length < 2) return items
  const views = new Map(items.map((i) => [i.id, toView(i, orientation)]))
  const cx = [...views.values()].reduce((s, v) => s + v.x, 0) / items.length
  const cy = [...views.values()].reduce((s, v) => s + v.y, 0) / items.length
  const place = (item: Item, vx: number, vy: number): Item => {
    const p = fromView({ x: vx, y: vy }, orientation)
    return { ...item, x: round(p.x) + 0, y: round(p.y) + 0 }
  }
  const n = items.length
  if (layout.kind === 'row') {
    const s = clamp(layout.spacing, MIN_SPACING, MAX_SPACING)
    const horizontal = layout.axis === 'horizontal'
    const sorted = [...items].sort((a, b) => {
      const va = views.get(a.id)!
      const vb = views.get(b.id)!
      return horizontal ? va.x - vb.x || va.y - vb.y : va.y - vb.y || va.x - vb.x
    })
    const order = new Map(sorted.map((item, i) => [item.id, i]))
    return items.map((item) => {
      const offset = (order.get(item.id)! - (n - 1) / 2) * s
      return horizontal ? place(item, cx + offset, cy) : place(item, cx, cy + offset)
    })
  }
  if (layout.kind === 'circle') {
    const r = clamp(layout.diameter, MIN_DIAMETER, MAX_DIAMETER) / 2
    // Clockwise on the screen, starting at the top.
    const at = (item: Item) => {
      const v = views.get(item.id)!
      const a = Math.atan2(v.y - cy, v.x - cx) + Math.PI / 2
      return (a + 2 * Math.PI) % (2 * Math.PI)
    }
    const sorted = [...items].sort((a, b) => at(a) - at(b))
    const order = new Map(sorted.map((item, i) => [item.id, i]))
    return items.map((item) => {
      const a = -Math.PI / 2 + (order.get(item.id)! * 2 * Math.PI) / n
      return place(item, cx + r * Math.cos(a), cy + r * Math.sin(a))
    })
  }
  const columns = Math.max(1, Math.min(n, Math.round(layout.columns)))
  const rows = Math.ceil(n / columns)
  const s = clamp(layout.spacing, MIN_SPACING, MAX_SPACING)
  const sorted = [...items].sort((a, b) => {
    const va = views.get(a.id)!
    const vb = views.get(b.id)!
    return va.y - vb.y || va.x - vb.x
  })
  const order = new Map(sorted.map((item, i) => [item.id, i]))
  return items.map((item) => {
    const i = order.get(item.id)!
    const col = i % columns
    const row = Math.floor(i / columns)
    return place(item, cx + (col - (columns - 1) / 2) * s, cy + (row - (rows - 1) / 2) * s)
  })
}

function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min
}
