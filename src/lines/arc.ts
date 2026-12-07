// True circular arcs for lines ("◠ Bogen"): the arc runs from the first point through the
// middle handle to the last point. The radius can be typed in; the middle handle then moves
// so the arc has exactly that radius (the side of the bulge stays).

import type { Point } from '../model/types'
import { samplePath } from './geometry'

/** Distance between two sample points along an arc, in meters. */
const ARC_STEP = 0.1

export interface Circle {
  cx: number
  cy: number
  r: number
}

/** Circle through three points, or null if they lie (almost) on one line. */
export function circleThrough(a: Point, b: Point, c: Point): Circle | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
  const chord = Math.hypot(c.x - a.x, c.y - a.y)
  if (Math.abs(d) < 1e-9 * Math.max(1, chord * chord)) return null
  const a2 = a.x * a.x + a.y * a.y
  const b2 = b.x * b.x + b.y * b.y
  const c2 = c.x * c.x + c.y * c.y
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
  const r = Math.hypot(a.x - cx, a.y - cy)
  // Nearly straight: a huge circle is just a line.
  if (r > 1e4) return null
  return { cx, cy, r }
}

/** Points along the arc from a through b to c (straight segments if they lie on one line). */
export function sampleArc(a: Point, b: Point, c: Point): Point[] {
  const circle = circleThrough(a, b, c)
  if (!circle) return [a, b, c]
  const { cx, cy, r } = circle
  const angle = (p: Point) => Math.atan2(p.y - cy, p.x - cx)
  const start = angle(a)
  const norm = (v: number) => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  // Going counter-clockwise (increasing angle) from a: is b passed before c?
  const toB = norm(angle(b) - start)
  const toC = norm(angle(c) - start)
  const sweep = toB < toC ? toC : toC - 2 * Math.PI
  const steps = Math.max(8, Math.ceil((Math.abs(sweep) * r) / ARC_STEP))
  const result: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = start + (sweep * i) / steps
    result.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r })
  }
  // Exact ends, so arrowheads and items sit precisely.
  result[0] = a
  result[result.length - 1] = c
  return result
}

/** Radius of the arc of a line, or null if it is straight. */
export function arcRadius(points: Point[]): number | null {
  if (points.length !== 3) return null
  return circleThrough(points[0], points[1], points[2])?.r ?? null
}

/**
 * The middle handle for an arc from a to c with the given radius: in the middle of the arc,
 * on the side of `side` (a point; its side of the chord is kept). The radius is at least half
 * the chord (a half circle); the shorter of the two possible arcs is used.
 */
export function arcMiddle(a: Point, c: Point, radius: number, side: Point): Point {
  const chord = Math.hypot(c.x - a.x, c.y - a.y)
  const r = Math.max(radius, chord / 2)
  const sagitta = r - Math.sqrt(Math.max(0, r * r - (chord / 2) ** 2))
  const mid = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }
  if (chord === 0) return mid
  // Unit normal of the chord, turned to the side of `side`.
  let nx = -(c.y - a.y) / chord
  let ny = (c.x - a.x) / chord
  if (nx * (side.x - mid.x) + ny * (side.y - mid.y) < 0) {
    nx = -nx
    ny = -ny
  }
  return { x: mid.x + nx * sagitta, y: mid.y + ny * sagitta }
}

/** Points of a line when it becomes an arc: start, a middle handle, end. */
export function toArcPoints(points: Point[]): Point[] {
  const a = points[0]
  const c = points[points.length - 1]
  const chord = Math.hypot(c.x - a.x, c.y - a.y)
  const middle = points.length >= 3 ? points[Math.floor(points.length / 2)] : null
  // A straight line or a middle point on the chord gets a gentle bulge (radius = chord).
  if (!middle || !circleThrough(a, middle, c)) {
    const side = { x: (a.x + c.x) / 2 - (c.y - a.y), y: (a.y + c.y) / 2 + (c.x - a.x) }
    return [a, arcMiddle(a, c, chord, side), c]
  }
  return [a, middle, c]
}

/** The line is drawn as a circular arc (switched on and exactly three points). */
export function isArc(line: { points: Point[]; arc?: boolean }): boolean {
  return line.arc === true && line.points.length === 3
}

/** Sampled path of a line: a circular arc, a smooth curve or straight segments. */
export function linePath(line: { points: Point[]; smooth: boolean; arc?: boolean }): Point[] {
  return isArc(line) ? sampleArc(line.points[0], line.points[1], line.points[2]) : samplePath(line.points, line.smooth)
}
