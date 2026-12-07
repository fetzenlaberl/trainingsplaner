// Shape straightening for the drawing board: when the pen stays still at the end of a stroke,
// the freehand stroke is replaced by a clean shape (line, straight polyline such as an arrow,
// triangle, rectangle, ellipse). Points are flat x, y, pressure as in Stroke.points.

export type ShapeKind = 'line' | 'polyline' | 'triangle' | 'rectangle' | 'ellipse'

interface P {
  x: number
  y: number
}

const ELLIPSE_STEPS = 72

function toPoints(flat: number[]): P[] {
  const out: P[] = []
  for (let i = 0; i + 1 < flat.length; i += 3) out.push({ x: flat[i], y: flat[i + 1] })
  return out
}

function distToSegment(p: P, a: P, b: P): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = dx * dx + dy * dy
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Ramer–Douglas–Peucker: the corner points of a path. */
export function corners(points: P[], tolerance: number): P[] {
  if (points.length <= 2) return points
  let worst = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const d = distToSegment(points[i], points[0], points[points.length - 1])
    if (d > worst) {
      worst = d
      index = i
    }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]]
  const left = corners(points.slice(0, index + 1), tolerance)
  const right = corners(points.slice(index), tolerance)
  return [...left.slice(0, -1), ...right]
}

function pathLength(points: P[]): number {
  let length = 0
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  return length
}

function bounds(points: P[]) {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY }
}

/** How well the points lie on the ellipse inside their bounding box (mean deviation, 0 = perfect). */
function ellipseError(points: P[]): number {
  const b = bounds(points)
  const rx = b.width / 2
  const ry = b.height / 2
  if (rx < 1 || ry < 1) return Infinity
  const cx = b.minX + rx
  const cy = b.minY + ry
  let sum = 0
  for (const p of points) sum += Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1)
  return sum / points.length
}

/** Turns a closed corner list into a rectangle: axis-aligned if the sides are nearly level. */
function rectangleFrom(quad: P[], all: P[]): P[] {
  const angle = Math.atan2(quad[1].y - quad[0].y, quad[1].x - quad[0].x)
  const tilt = Math.abs(((angle % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2))
  const level = Math.min(tilt, Math.PI / 2 - tilt) < (12 * Math.PI) / 180
  if (level) {
    const b = bounds(all)
    return [
      { x: b.minX, y: b.minY },
      { x: b.minX + b.width, y: b.minY },
      { x: b.minX + b.width, y: b.minY + b.height },
      { x: b.minX, y: b.minY + b.height },
    ]
  }
  return quad
}

export interface Recognized {
  kind: ShapeKind
  /** Flat x, y, pressure points of the clean shape */
  points: number[]
}

/** Recognizes the shape of a freehand stroke; null if it is too small or no shape fits. */
export function recognizeShape(flat: number[]): Recognized | null {
  const points = toPoints(flat)
  if (points.length < 3) return null
  const b = bounds(points)
  const size = Math.hypot(b.width, b.height)
  if (size < 12) return null
  let pressure = 0
  for (let i = 2; i < flat.length; i += 3) pressure += flat[i]
  pressure = Math.round((pressure / points.length) * 100) / 100
  const flatten = (ps: P[]) => ps.flatMap((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, pressure])

  const first = points[0]
  const last = points[points.length - 1]
  const length = pathLength(points)
  const gap = Math.hypot(last.x - first.x, last.y - first.y)

  // Open stroke: a straight line, or straight pieces between corners (e.g. an arrow).
  if (gap > Math.max(20, length * 0.18)) {
    const chordError = Math.max(...points.map((p) => distToSegment(p, first, last)))
    if (chordError < Math.max(6, gap * 0.07)) return { kind: 'line', points: flatten([first, last]) }
    const poly = corners(points, Math.max(5, size * 0.05))
    return { kind: 'polyline', points: flatten(poly) }
  }

  // Closed stroke: polygon with few corners, or an ellipse.
  const tolerance = Math.max(6, size * 0.08)
  const closed = [...points, first]
  let cornersOnly = corners(closed, tolerance).slice(0, -1)
  // The start is no corner if it lies on a straight side.
  if (cornersOnly.length > 3 && distToSegment(cornersOnly[0], cornersOnly[cornersOnly.length - 1], cornersOnly[1]) < tolerance) cornersOnly = cornersOnly.slice(1)
  const ellipse = ellipseError(points)
  if (cornersOnly.length === 3 && ellipse > 0.08) return { kind: 'triangle', points: flatten([...cornersOnly, cornersOnly[0]]) }
  if (cornersOnly.length === 4 && ellipse > 0.06) {
    const rect = rectangleFrom(cornersOnly, points)
    return { kind: 'rectangle', points: flatten([...rect, rect[0]]) }
  }
  if (ellipse < 0.2) {
    const rx = b.width / 2
    const ry = b.height / 2
    const ring: P[] = []
    for (let i = 0; i <= ELLIPSE_STEPS; i++) {
      const t = (i / ELLIPSE_STEPS) * Math.PI * 2
      ring.push({ x: b.minX + rx + rx * Math.cos(t), y: b.minY + ry + ry * Math.sin(t) })
    }
    return { kind: 'ellipse', points: flatten(ring) }
  }
  if (cornersOnly.length >= 3 && cornersOnly.length <= 8) return { kind: 'polyline', points: flatten([...cornersOnly, cornersOnly[0]]) }
  return null
}
