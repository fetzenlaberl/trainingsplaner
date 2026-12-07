import { linePath } from '../lines/arc'
import { pointAtDistance, polylineLength } from '../lines/geometry'
import type { Point, Scene } from '../model/types'

/** Axis-aligned rectangle in field meters. */
export interface FieldRect {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Rectangle spanned by any points (e.g. the corners of a screen rectangle converted to meters). */
export function rectFromPoints(points: Point[]): FieldRect {
  return {
    minX: Math.min(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxX: Math.max(...points.map((p) => p.x)),
    maxY: Math.max(...points.map((p) => p.y)),
  }
}

const contains = (r: FieldRect, p: Point) => p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY

/** Ids of the elements whose middle passes the test: items and zones by their center, lines by their halfway point. */
function elementsWhere(scene: Pick<Scene, 'items' | 'lines' | 'zones'>, inside: (p: Point) => boolean, includeLocked: boolean): string[] {
  const ids: string[] = []
  const free = (e: { locked?: boolean }) => includeLocked || !e.locked
  for (const zone of scene.zones) if (free(zone) && inside(zone)) ids.push(zone.id)
  for (const line of scene.lines) {
    if (!free(line)) continue
    const path = linePath(line)
    if (inside(pointAtDistance(path, polylineLength(path) / 2))) ids.push(line.id)
  }
  for (const item of scene.items) if (free(item) && inside(item)) ids.push(item.id)
  return ids
}

/**
 * Elements whose middle lies in the rectangle: items and zones by their center,
 * lines by the point halfway along the line.
 */
export function elementsInRect(scene: Pick<Scene, 'items' | 'lines' | 'zones'>, rect: FieldRect, includeLocked = false): string[] {
  return elementsWhere(scene, (p) => contains(rect, p), includeLocked)
}

/** Whether the point lies inside the closed outline (even-odd rule). */
export function pointInPolygon(p: Point, polygon: Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Elements whose middle lies inside the lasso outline (same rule as the rectangle). */
export function elementsInPolygon(scene: Pick<Scene, 'items' | 'lines' | 'zones'>, polygon: Point[], includeLocked = false): string[] {
  if (polygon.length < 3) return []
  return elementsWhere(scene, (p) => pointInPolygon(p, polygon), includeLocked)
}

/** All selectable element ids of a scene (fixed ones are left out). */
export function allElementIds(scene: Pick<Scene, 'items' | 'lines' | 'zones'>): string[] {
  return [...scene.zones, ...scene.lines, ...scene.items].filter((e) => !e.locked).map((e) => e.id)
}

/** Adds ids that are not selected yet and removes those that are (Shift/Ctrl + rectangle or click). */
export function toggleIds(selected: string[], ids: string[]): string[] {
  const result = selected.filter((id) => !ids.includes(id))
  for (const id of ids) if (!selected.includes(id)) result.push(id)
  return result
}
