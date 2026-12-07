import { areaTap, canCloseArea, cleanCorners } from '../items/zoneDrawing'
import type { Point } from '../model/types'
import { useDrillStore } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'

// "Fläche zeichnen": every tap adds a corner; tapping the first corner again, a double tap,
// Enter or "Fertig" closes the area into a zone. The tool stays on, so several areas can be
// drawn in a row. Escape drops the unfinished area, Backspace removes the last corner.

/** Two taps within this time (ms) and distance (meters × screen) count as a double tap. */
const DOUBLE_TAP_MS = 350

let lastTap: { at: number; point: Point } | null = null

/** Closes the area into a zone, if it has enough corners; returns whether a zone was made. */
export function finishArea(): boolean {
  const { areaPoints, areaColor, areaRounded, setAreaPoints } = useToolStore.getState()
  lastTap = null
  if (!canCloseArea(areaPoints)) return false
  useDrillStore.getState().addPolygonZone(cleanCorners(areaPoints), { color: areaColor, rounded: areaRounded })
  setAreaPoints([])
  return true
}

export function undoAreaCorner(): void {
  const { areaPoints, setAreaPoints } = useToolStore.getState()
  setAreaPoints(areaPoints.slice(0, -1))
}

export function cancelArea(): void {
  lastTap = null
  useToolStore.getState().setAreaPoints([])
}

/**
 * A tap on the pitch while drawing an area. `closeDistance` (meters) is how near the first
 * corner a tap closes the area, and how near the last tap a quick second tap is a double tap.
 */
export function tapArea(point: Point, closeDistance: number, now = Date.now()): void {
  const { areaPoints, setAreaPoints } = useToolStore.getState()
  const double = lastTap !== null && now - lastTap.at < DOUBLE_TAP_MS && Math.hypot(point.x - lastTap.point.x, point.y - lastTap.point.y) <= closeDistance
  lastTap = { at: now, point }
  if (double && finishArea()) return
  if (double) return
  const action = areaTap(areaPoints, point, closeDistance)
  if (action === 'close') {
    finishArea()
    return
  }
  const next = [...areaPoints, point]
  setAreaPoints(next)
  // The 64th corner finishes the area right away.
  if (action === 'full' || next.length >= 64) finishArea()
}
