import { arcMiddle, toArcPoints } from '../lines/arc'
import type { Line } from '../model/types'
import { currentScene, editScene, recorded, updateLine, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Smallest and largest radius (meters) that can be typed in. */
export const MIN_ARC_RADIUS = 0.5
export const MAX_ARC_RADIUS = 200

/** "◠ Bogen": a line as a circular arc, and its radius. */
export function arcActions(set: SetDrill): Pick<DrillState, 'setLineArc' | 'setLineArcRadius'> {
  return {
    setLineArc: (id, on) =>
      set((s) => {
        const line = currentScene(s).lines.find((l) => l.id === id)
        if (!line || (line.arc === true) === on) return {}
        return {
          ...recorded(s),
          scenes: editScene(s, (scene) => ({
            lines: updateLine(scene.lines, id, (l): Line => {
              if (on) return { ...l, points: toArcPoints(l.points), arc: true }
              // Back to a normal line: the same three points as a smooth curve.
              const next: Line = { ...l, smooth: true }
              delete next.arc
              return next
            }),
          })),
        }
      }),
    setLineArcRadius: (id, radius) =>
      set((s) => {
        const line = currentScene(s).lines.find((l) => l.id === id)
        if (!line || !line.arc || line.points.length !== 3 || !Number.isFinite(radius)) return {}
        const r = Math.min(MAX_ARC_RADIUS, Math.max(MIN_ARC_RADIUS, radius))
        const [a, middle, c] = line.points
        const m = arcMiddle(a, c, r, middle)
        const rounded = { x: Math.round(m.x * 1000) / 1000, y: Math.round(m.y * 1000) / 1000 }
        return {
          ...recorded(s),
          scenes: editScene(s, (scene) => ({
            lines: updateLine(scene.lines, id, (l) => ({ ...l, points: [a, rounded, c] })),
          })),
        }
      }),
  }
}
