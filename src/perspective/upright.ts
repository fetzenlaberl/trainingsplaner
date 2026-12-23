// Upright items in the perspective view: the ground (pitch, zones, drawn lines and items
// drawn from above, like goals or ladders) is tilted as a picture; players, dummies and
// other standing items are drawn on top, untilted, at the projected spot of their feet
// and smaller towards the back.

import type { Rect } from '../field/dimensions'
import { toView, viewRect, type Orientation } from '../field/orientation'
import type { Item, ItemType } from '../model/types'
import { realFigureOf, type RealFigureStyle } from '../realfigures/figureList'
import { cameraDistance, type FitArea, fitProjected, projectPointScaled, type Point2 } from './perspective'

/** Items that stand upright in the perspective view; all others lie on the ground. */
export const STANDING_TYPES: readonly ItemType[] = [
  'player',
  'coach',
  'referee',
  'assistant',
  'refereeFigure',
  'assistantFigure',
  'ball',
  'cone',
  'coneFigure',
  'pole',
  'flag',
  'dummy',
  'poleDummy',
  'figureDummy',
  'figure',
  'flagPole',
  'discPole',
  'goalFront',
  'minigoalFront',
  'marker',
  'text',
  'textbox',
  'crest',
  'targetSheet',
  'medicineBall',
  'ballNet',
  'bottle',
  'whistle',
]

/** Painted on the grass: drawn under zones, lines and objects, and lying flat in 3D. */
export function isOnGrass(item: { type: ItemType; textFlat?: boolean; flat?: boolean }): boolean {
  return (item.type === 'text' && item.textFlat === true) || ((item.type === 'image' || item.type === 'crest') && item.flat === true)
}

/** Players and markers that can lie as a disc on the grass (phase AB1, `flat`). */
export const DISC_TYPES: readonly ItemType[] = ['player', 'coach', 'referee', 'assistant', 'marker']

/** Items that lie flat in 3D with `flat` but are drawn above lines: discs and coaching labels (phase AB3). */
export const LYING_TYPES: readonly ItemType[] = [...DISC_TYPES, 'textbox']

/** Items that can lie on the grass or stand upright in 3D. */
export function canLieOnGrass(type: ItemType): boolean {
  return type === 'text' || type === 'image' || type === 'crest' || LYING_TYPES.includes(type)
}

/** A player disc lying on the grass: drawn above lines like other items, but flat in 3D. */
export function isLyingDisc(item: { type: ItemType; flat?: boolean; real?: RealFigureStyle }): boolean {
  return !realFigureOf(item) && item.flat === true && DISC_TYPES.includes(item.type)
}

/** Stands upright in the 3D view; texts, pictures, crests and discs on the grass lie flat. */
export function isStanding(item: ItemType | { type: ItemType; textFlat?: boolean; flat?: boolean; real?: RealFigureStyle }): boolean {
  if (typeof item === 'string') return STANDING_TYPES.includes(item)
  if (realFigureOf(item)) return true
  return STANDING_TYPES.includes(item.type) && !isOnGrass(item) && !(item.flat === true && LYING_TYPES.includes(item.type))
}

/** Screen spot of a field point and the pixels per meter there. */
export interface Projected {
  x: number
  y: number
  /** Pixels per meter at this spot */
  scale: number
}

export type FieldProjector = (x: number, y: number) => Projected

/** How the flat field picture is laid out (as in FieldView). */
export interface FlatLayout {
  viewport: Rect
  orientation: Orientation
  /** Pixels per meter of the flat picture */
  scale: number
  offsetX: number
  offsetY: number
  /** Size of the flat picture in pixels */
  width: number
  height: number
}

/** Pixel position of a field point (meters) in the flat picture. */
export function fieldToFlat(layout: FlatLayout, x: number, y: number): Point2 {
  const view = toView({ x, y }, layout.orientation)
  const corner = viewRect(layout.viewport, layout.orientation)
  return {
    x: layout.offsetX + (view.x - corner.x) * layout.scale,
    y: layout.offsetY + (view.y - corner.y) * layout.scale,
  }
}

/**
 * Maps field points onto the tilted picture fitted into outWidth × outHeight,
 * exactly like the CSS view and the export warp.
 */
export function makeProjector(
  layout: FlatLayout,
  tiltDeg: number,
  outWidth: number,
  outHeight: number,
  turnDeg = 0,
  dist = cameraDistance(layout.width, layout.height),
  fitArea: FitArea | null = null,
): FieldProjector {
  const fit = fitProjected(layout.width, layout.height, tiltDeg, outWidth, outHeight, turnDeg, dist, fitArea)
  return (x, y) => {
    const flat = fieldToFlat(layout, x, y)
    const p = projectPointScaled(flat.x, flat.y, layout.width, layout.height, tiltDeg, turnDeg, dist)
    return {
      x: outWidth / 2 + fit.offsetX + p.x * fit.scale,
      y: outHeight / 2 + fit.offsetY + p.y * fit.scale,
      scale: layout.scale * fit.scale * p.scale,
    }
  }
}

/**
 * Height factor of a sign leaning back by `leanDeg` (0 = upright, 90 = lying on the ground facing
 * the camera): a blend of the upright height and the shortened length of the ground there.
 */
export function leanFactor(project: FieldProjector, x: number, y: number, leanDeg: number): number {
  if (!leanDeg) return 1
  const p0 = project(x, y)
  const px = project(x + 1, y)
  const py = project(x, y + 1)
  // Field step that moves straight up on the screen, and how many pixels one meter of it covers.
  const a = px.x - p0.x
  const b = py.x - p0.x
  const c = px.y - p0.y
  const d = py.y - p0.y
  const det = a * d - b * c
  if (!det || !p0.scale) return 1
  const dx = b / det
  const dy = -a / det
  const ground = 1 / Math.hypot(dx, dy)
  const rad = (Math.min(90, Math.max(0, leanDeg)) * Math.PI) / 180
  // From the full upright height (0°) steadily down to the ground length (90°), never taller.
  const flat = Math.min(1, ground / p0.scale)
  return flat + (1 - flat) * Math.cos(rad)
}

/** Direction (degrees, screen) of a field direction at a point, after the tilt. */
export function projectedRotation(project: FieldProjector, x: number, y: number, rotationDeg: number): number {
  const rad = (rotationDeg * Math.PI) / 180
  const a = project(x, y)
  const b = project(x + Math.cos(rad), y + Math.sin(rad))
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

/**
 * Tip of a freely dragged bubble tail for the upright bubble, so that it still points at the
 * same spot of the field (e.g. a player). `tip` is relative to the middle of the flat bubble,
 * which is turned by the item and kept upright against the view (`viewRotationDeg`).
 * The tip stops at the edge of the `labels` (screen circles), so that it does not cover them.
 */
export function projectedTailTip(
  project: FieldProjector,
  item: { x: number; y: number; rotation: number; size: number },
  tip: Point2,
  viewRotationDeg: number,
  labels: ScreenCircle[] = [],
): Point2 {
  const flat = turn(tip, item.rotation - viewRotationDeg)
  const at = project(item.x, item.y)
  const spot = project(item.x + flat.x * item.size, item.y + flat.y * item.size)
  const target = labels.reduce((tip: Point2, circle) => stopAtCircle(at, tip, circle), spot)
  const unit = at.scale * item.size
  return turn({ x: (target.x - at.x) / unit, y: (target.y - at.y) / unit }, -item.rotation)
}

export interface ScreenCircle {
  x: number
  y: number
  r: number
}

/** Radius (meters at size 1) around the number or label of an item, also covering figures' shirts. */
const LABEL_RADIUS: Partial<Record<ItemType, number>> = { player: 1.15, figure: 1.2, coach: 1.15, referee: 1.15, assistant: 1.15, refereeFigure: 1.2, assistantFigure: 1.2, marker: 0.85 }

/** Screen circle around the number of a player, figure, coach or marker; null for other items. */
export function labelCircle(project: FieldProjector, item: Pick<Item, 'type' | 'x' | 'y' | 'size'>): ScreenCircle | null {
  const radius = LABEL_RADIUS[item.type]
  if (radius === undefined) return null
  const at = project(item.x, item.y)
  return { x: at.x, y: at.y, r: radius * item.size * at.scale }
}

/** End of the line `from`–`tip`, pulled back to the edge of the circle if the tip lies inside it. */
export function stopAtCircle(from: Point2, tip: Point2, circle: ScreenCircle): Point2 {
  const inside = (p: Point2) => Math.hypot(p.x - circle.x, p.y - circle.y) < circle.r
  // A bubble lying on the player itself cannot stop in front of it.
  if (!inside(tip) || inside(from)) return tip
  const length = Math.hypot(tip.x - from.x, tip.y - from.y)
  const u = { x: (tip.x - from.x) / length, y: (tip.y - from.y) / length }
  // Nearest crossing of the line with the circle, seen from the bubble
  const along = (circle.x - from.x) * u.x + (circle.y - from.y) * u.y
  const aside = (circle.x - from.x) * u.y - (circle.y - from.y) * u.x
  const t = along - Math.sqrt(circle.r ** 2 - aside ** 2)
  return { x: from.x + u.x * t, y: from.y + u.y * t }
}

function turn(p: Point2, degrees: number): Point2 {
  const rad = (degrees * Math.PI) / 180
  return { x: p.x * Math.cos(rad) - p.y * Math.sin(rad), y: p.x * Math.sin(rad) + p.y * Math.cos(rad) }
}
