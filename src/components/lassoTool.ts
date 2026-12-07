import type { Point } from '../model/types'
import { currentScene, useDrillStore } from '../store/drillStore'
import { elementsInPolygon } from '../store/selection'
import { useToolStore } from '../store/toolStore'

// "Lasso": every tap adds a corner of the outline; tapping the first corner again, a double tap,
// Enter or "Auswählen" closes it and selects everything whose middle lies inside. Dragging draws
// the outline freehand (also after some tapped corners) and closes it on release.
// Afterwards the tool switches back to "Auswählen", so the selection can be moved right away.

const DOUBLE_TAP_MS = 350
/** No more than this many tapped corners. */
const MAX_LASSO_CORNERS = 200

let lastTap: { at: number; point: Point } | null = null

/** Closes the lasso and selects what it encloses; returns whether it had enough corners. */
export function finishLasso(extra: Point[] = []): boolean {
  const tools = useToolStore.getState()
  const outline = [...tools.lassoPoints, ...extra]
  lastTap = null
  if (outline.length < 3) return false
  const state = useDrillStore.getState()
  const ids = elementsInPolygon(currentScene(state), outline, tools.showLocked)
  const additive = tools.multiSelect
  tools.setTool('select')
  state.selectMany(additive ? [...new Set([...state.selectedIds, ...ids])] : ids)
  return true
}

export function undoLassoCorner(): void {
  const { lassoPoints, setLassoPoints } = useToolStore.getState()
  setLassoPoints(lassoPoints.slice(0, -1))
}

export function cancelLasso(): void {
  lastTap = null
  useToolStore.getState().setLassoPoints([])
}

/**
 * A tap while drawing the lasso. `closeDistance` (meters) is how near the first corner a tap
 * closes it, and how near the last tap a quick second tap counts as a double tap.
 */
export function tapLasso(point: Point, closeDistance: number, now = Date.now()): void {
  const { lassoPoints, setLassoPoints } = useToolStore.getState()
  const double = lastTap !== null && now - lastTap.at < DOUBLE_TAP_MS && Math.hypot(point.x - lastTap.point.x, point.y - lastTap.point.y) <= closeDistance
  lastTap = { at: now, point }
  if (double) {
    finishLasso()
    return
  }
  const first = lassoPoints[0]
  if (first && lassoPoints.length >= 3 && Math.hypot(point.x - first.x, point.y - first.y) <= closeDistance) {
    finishLasso()
    return
  }
  const next = [...lassoPoints, point]
  setLassoPoints(next)
  if (next.length >= MAX_LASSO_CORNERS) finishLasso()
}
