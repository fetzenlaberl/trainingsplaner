// Keeps the names on the 3D turf apart (no three.js here): a later label moves to the
// nearest free place, across the pitch first. Only places are worked out; the zones themselves never move.

export interface LabelBox {
  /** Middle of the label in field coordinates (x along the length, y across) */
  x: number
  y: number
  /** Extent along x and y as it lies on the turf (already turned to the camera) */
  w: number
  h: number
  /** Stays where it is, the others make way (moved by hand, numbers of grid cells) */
  fixed?: boolean
  /** How far the middle may move (names of zones stay inside their zone) */
  reachX?: number
  reachY?: number
}

/** Free space between two labels in meters */
const GAP = 0.3

/** A label never moves further than this, so it stays recognisable whose name it is */
const FAR = 16
/** Moving along the pitch counts more than across: a line or lane keeps its name on it */
const ALONG = 1.5

export interface LabelPlace {
  x: number
  y: number
}

/** The place of every label, in the order given; `field` is the visible part of the pitch. */
export function placeLabels(boxes: LabelBox[], field: { x0: number; x1: number; width: number }): LabelPlace[] {
  const result = boxes.map(({ x, y }) => ({ x, y }))
  const placed = boxes.filter((b) => b.fixed)
  boxes.forEach((b, i) => {
    if (b.fixed) return
    const reachX = Math.min(FAR, b.reachX ?? FAR)
    const reachY = Math.min(FAR, b.reachY ?? FAR)
    const near = placed.filter((o) => Math.abs(o.x - b.x) < reachX + (o.w + b.w) / 2 && Math.abs(o.y - b.y) < reachY + (o.h + b.h) / 2)
    const overlap = (x: number, y: number) =>
      near.reduce((sum, o) => {
        const along = (o.w + b.w) / 2 - Math.abs(o.x - x)
        const across = (o.h + b.h) / 2 - Math.abs(o.y - y)
        return along > 0.001 && across > 0.001 ? sum + along * across : sum
      }, 0)
    let least = overlap(b.x, b.y)
    if (least > 0) {
      // the free places lie right next to the labels in the way
      const xs = near.flatMap((o) => [o.x + (o.w + b.w) / 2 + GAP, o.x - (o.w + b.w) / 2 - GAP]).filter((x) => Math.abs(x - b.x) <= reachX && x >= field.x0 + b.w / 2 && x <= field.x1 - b.w / 2)
      const ys = near.flatMap((o) => [o.y + (o.h + b.h) / 2 + GAP, o.y - (o.h + b.h) / 2 - GAP]).filter((y) => Math.abs(y - b.y) <= reachY && y >= b.h / 2 && y <= field.width - b.h / 2)
      const way = (p: LabelPlace) => Math.hypot((p.x - b.x) * ALONG, p.y - b.y)
      const places = [b.x, ...xs].flatMap((x) => [b.y, ...ys].map((y) => ({ x, y }))).sort((p, q) => way(p) - way(q))
      for (const p of places) {
        const now = overlap(p.x, p.y)
        if (now < least - 0.001) {
          result[i] = p
          least = now
        }
        if (least === 0) break
      }
    }
    placed.push({ ...b, ...result[i] })
  })
  return result
}

/** Labels fade out where the camera looks along the turf and would only show them as dashes: 1 = fully visible. */
export function labelVisibility(cameraHeight: number, distance: number): number {
  const u = Math.max(0, Math.min(1, (cameraHeight / Math.max(distance, 0.001) - 0.07) / 0.07))
  return u * u * (3 - 2 * u)
}
