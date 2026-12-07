// "Fläche zeichnen": a zone from freely tapped corners, and rounded corners for every zone
// outline with straight edges (rectangle with free corners, rhombus, trapezoid, polygon).

import type { Point } from '../model/types'
import { MAX_CORNERS, MIN_CORNERS } from './zones'

/** Corners closer than this (meters) count as the same point. */
const SAME_POINT = 0.05

/** Center, size and corners (relative to the center) of a zone through the given field points. */
export function polygonZoneGeometry(points: Point[]): { x: number; y: number; width: number; height: number; corners: Point[] } {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const x = (minX + maxX) / 2
  const y = (minY + maxY) / 2
  const round = (v: number) => Math.round(v * 100) / 100
  return {
    x: round(x),
    y: round(y),
    width: round(maxX - minX),
    height: round(maxY - minY),
    corners: points.map((p) => ({ x: round(p.x - x), y: round(p.y - y) })),
  }
}

/** Removes corners that lie on top of the one before (double taps), also across the closing edge. */
export function cleanCorners(points: Point[]): Point[] {
  const result: Point[] = []
  for (const p of points) {
    const last = result[result.length - 1]
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > SAME_POINT) result.push(p)
  }
  while (result.length > 1 && Math.hypot(result[0].x - result[result.length - 1].x, result[0].y - result[result.length - 1].y) <= SAME_POINT) {
    result.pop()
  }
  return result
}

/** Enough corners for an area, and the area is not flat (all corners on one line). */
export function canCloseArea(points: Point[]): boolean {
  const corners = cleanCorners(points)
  if (corners.length < MIN_CORNERS) return false
  let area = 0
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % corners.length]
    area += a.x * b.y - b.x * a.y
  }
  return Math.abs(area) / 2 > 0.5
}

/** What a tap does while drawing an area: close it (on the first corner) or add a corner. */
export function areaTap(points: Point[], tap: Point, closeDistance: number): 'close' | 'add' | 'full' {
  const first = points[0]
  if (first && points.length >= MIN_CORNERS && Math.hypot(tap.x - first.x, tap.y - first.y) <= closeDistance) return 'close'
  return points.length >= MAX_CORNERS ? 'full' : 'add'
}

/** One rounded corner: the outline comes in at `from`, bends around `corner` and leaves at `to`. */
export interface RoundedCorner {
  from: Point
  corner: Point
  to: Point
}

/**
 * Rounded corners of a closed outline: every corner is cut back by up to `radius` meters along
 * both edges (at most half an edge, so neighbouring curves never overlap).
 */
export function roundedCorners(points: Point[], radius: number): RoundedCorner[] {
  const n = points.length
  return points.map((corner, i) => {
    const prev = points[(i - 1 + n) % n]
    const next = points[(i + 1) % n]
    const toPrev = Math.hypot(prev.x - corner.x, prev.y - corner.y)
    const toNext = Math.hypot(next.x - corner.x, next.y - corner.y)
    const cut = Math.max(0, Math.min(radius, toPrev / 2, toNext / 2))
    const along = (target: Point, length: number): Point =>
      length === 0 ? corner : { x: corner.x + ((target.x - corner.x) / length) * cut, y: corner.y + ((target.y - corner.y) / length) * cut }
    return { from: along(prev, toPrev), corner, to: along(next, toNext) }
  })
}

/** Draws a closed outline with rounded corners onto a canvas path (Konva scene function). */
export function traceRounded(ctx: { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; quadraticCurveTo(cx: number, cy: number, x: number, y: number): void; closePath(): void }, points: Point[], radius: number): void {
  const corners = roundedCorners(points, radius)
  if (corners.length === 0) return
  ctx.moveTo(corners[0].to.x, corners[0].to.y)
  for (let i = 1; i <= corners.length; i++) {
    const c = corners[i % corners.length]
    ctx.lineTo(c.from.x, c.from.y)
    ctx.quadraticCurveTo(c.corner.x, c.corner.y, c.to.x, c.to.y)
  }
  ctx.closePath()
}
