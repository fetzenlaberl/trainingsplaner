// Arrows on drawing-board pages: a drawn path (straight or freehand, smoothed) shown as a pass
// (solid), run (dashed), dribble (wavy) or plain line, with a clean head at the end.
// Everything is in page pixels.

import { arrowHead, pointAtDistance, polylineLength, trimEnd, wavePolyline } from '../lines/geometry'
import type { Point } from '../model/types'
import type { ArrowStyle, Stroke } from './board'

/** Shorter paths (page pixels) are dropped: a tap is no arrow */
export const MIN_ARROW_LENGTH = 12
/** Deviation (page pixels) the stored freehand path may have from the drawn one */
const SIMPLIFY_PX = 3
const STEP_PX = 4

function toPoints(flat: number[]): Point[] {
  const result: Point[] = []
  for (let i = 0; i + 1 < flat.length; i += 3) result.push({ x: flat[i], y: flat[i + 1] })
  return result
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = dx * dx + dy * dy
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points
  const keep = points.map((_, i) => i === 0 || i === points.length - 1)
  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [first, last] = stack.pop()!
    let max = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      const d = distanceToSegment(points[i], points[first], points[last])
      if (d > max) {
        max = d
        index = i
      }
    }
    if (index >= 0 && max > tolerance) {
      keep[index] = true
      stack.push([first, index], [index, last])
    }
  }
  return points.filter((_, i) => keep[i])
}

const round = (v: number) => Math.round(v * 10) / 10

/**
 * The stored points of a finished arrow (flat x, y, pressure 1): straight = start and end only,
 * otherwise the drawn path thinned out. Null if it is too short to be an arrow.
 */
export function finishArrow(flat: number[], straight: boolean): number[] | null {
  const points = toPoints(flat)
  if (points.length < 2) return null
  const kept = straight ? [points[0], points[points.length - 1]] : simplify(points, SIMPLIFY_PX)
  if (polylineLength(kept) < MIN_ARROW_LENGTH) return null
  return kept.flatMap((p) => [round(p.x), round(p.y), 1])
}

/** Live arrow while drawing straight: start and the current point. */
export function straightLive(flat: number[], x: number, y: number): number[] {
  return [flat[0], flat[1], 1, round(x), round(y), 1]
}

/** Catmull-Rom curve through the points, sampled about every STEP_PX. */
function smoothPath(points: Point[]): Point[] {
  if (points.length <= 2) return points
  const result: Point[] = [points[0]]
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const steps = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / STEP_PX))
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      result.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) })
    }
  }
  return result
}

/** Evenly spaced points along a path (so a wave can be laid over it). */
function resample(path: Point[], step: number): Point[] {
  const total = polylineLength(path)
  const count = Math.max(1, Math.ceil(total / step))
  const result: Point[] = []
  for (let i = 0; i <= count; i++) result.push(pointAtDistance(path, (total * i) / count))
  return result
}

/** Size of the head for a line width (page pixels). */
export function headSize(width: number): { length: number; width: number } {
  const length = Math.max(16, width * 4.5)
  return { length, width: length * 0.85 }
}

export interface ArrowGeometry {
  /** Path to stroke */
  path: Point[]
  /** Filled triangle at the end, or null (plain line, or too short) */
  head: Point[] | null
  /** Dash pattern of the path, or null for solid */
  dash: number[] | null
}

/** How an arrow is drawn: its path (wavy for a dribble, ending at the head) and its head. */
export function arrowGeometry(stroke: Pick<Stroke, 'points' | 'width' | 'arrow'>): ArrowGeometry {
  const style: ArrowStyle = stroke.arrow ?? 'pass'
  const base = smoothPath(toPoints(stroke.points))
  const total = polylineLength(base)
  const size = headSize(stroke.width)
  const withHead = style !== 'line' && total > size.length * 1.2
  let head: Point[] | null = null
  let path = base
  if (withHead) {
    const tip = base[base.length - 1]
    const from = pointAtDistance(base, Math.max(0, total - size.length))
    const len = Math.hypot(tip.x - from.x, tip.y - from.y) || 1
    head = arrowHead(tip, { x: (tip.x - from.x) / len, y: (tip.y - from.y) / len }, size.length, size.width)
    // The line stops inside the head, so its round end does not stick out of the tip.
    path = trimEnd(base, size.length * 0.7)
  }
  if (style === 'dribble' && polylineLength(path) > 0) {
    const wavelength = Math.max(26, stroke.width * 7)
    path = wavePolyline(resample(path, wavelength / 8), Math.max(6, stroke.width * 1.6), wavelength)
  }
  const dash = style === 'run' ? [stroke.width * 3, stroke.width * 2.2] : null
  return { path, head, dash }
}

/** Draws an arrow onto a canvas context. */
export function paintArrow(c: CanvasRenderingContext2D, stroke: Pick<Stroke, 'points' | 'width' | 'arrow' | 'color'>): void {
  if (stroke.points.length < 6) return
  const { path, head, dash } = arrowGeometry(stroke)
  c.save()
  c.strokeStyle = stroke.color
  c.fillStyle = stroke.color
  c.lineWidth = stroke.width
  c.lineCap = dash ? 'butt' : 'round'
  c.lineJoin = 'round'
  if (dash) c.setLineDash(dash)
  if (path.length >= 2) {
    c.beginPath()
    c.moveTo(path[0].x, path[0].y)
    for (let i = 1; i < path.length; i++) c.lineTo(path[i].x, path[i].y)
    c.stroke()
  }
  if (head) {
    c.setLineDash([])
    c.beginPath()
    c.moveTo(head[0].x, head[0].y)
    c.lineTo(head[1].x, head[1].y)
    c.lineTo(head[2].x, head[2].y)
    c.closePath()
    c.fill()
  }
  c.restore()
}
