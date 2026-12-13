// Panels of a football (truncated icosahedron: 12 pentagons, 20 hexagons) seen from the
// front on a unit circle. Computed once in 3D, turned a little for a natural look and
// projected straight onto the screen; points on the back are pulled onto the rim.

export interface BallPanel {
  /** Outline as flat x, y list on the unit circle (curved edges, already projected) */
  points: number[]
  /** How far the panel faces the viewer: 1 = straight on, 0 = at the rim */
  facing: number
}

export interface BallGeometry {
  /** The 12 pentagons that are (partly) visible */
  pentagons: BallPanel[]
  /** Seams between the hexagons, as flat x, y lists */
  seams: number[][]
}

type Vec = [number, number, number]

const PHI = (1 + Math.sqrt(5)) / 2

function norm(v: Vec): Vec {
  const l = Math.hypot(v[0], v[1], v[2])
  return [v[0] / l, v[1] / l, v[2] / l]
}

function mix(a: Vec, b: Vec, t: number): Vec {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function dist(a: Vec, b: Vec): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

/** The 12 corners of an icosahedron on the unit sphere. */
function icosahedron(): Vec[] {
  const raw: Vec[] = []
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      raw.push([0, s1, s2 * PHI], [s1, s2 * PHI, 0], [s2 * PHI, 0, s1])
    }
  }
  return raw.map(norm)
}

/** Turns a point: first around x by `ax`, then around y by `ay` (radians). */
function turn(v: Vec, ax: number, ay: number): Vec {
  const [x, y0, z0] = v
  const y = y0 * Math.cos(ax) - z0 * Math.sin(ax)
  const z1 = y0 * Math.sin(ax) + z0 * Math.cos(ax)
  return [x * Math.cos(ay) + z1 * Math.sin(ay), y, -x * Math.sin(ay) + z1 * Math.cos(ay)]
}

/** Screen point of a sphere point: the front is seen straight, the back lands on the rim. */
function project(v: Vec): [number, number] {
  if (v[2] >= 0) return [v[0], v[1]]
  const l = Math.hypot(v[0], v[1]) || 1
  return [v[0] / l, v[1] / l]
}

/** Curved edge from a to b on the sphere (without b), projected. */
function arc(a: Vec, b: Vec, steps: number): number[] {
  const out: number[] = []
  for (let i = 0; i < steps; i++) out.push(...project(norm(mix(a, b, i / steps))))
  return out
}

/**
 * Builds the ball. `tiltX`/`tiltY` turn it (radians) so that it does not look flat on;
 * the first pentagon faces the viewer before the turn.
 */
export function buildBall(tiltX = 0.32, tiltY = -0.26, steps = 6): BallGeometry {
  const corners = icosahedron()
  // Turn the ball so that the first corner looks at the viewer (+z), then tilt it.
  const c0 = corners[0]
  const toFront = (v: Vec): Vec => {
    // Rotation taking c0 to (0, 0, 1) (Rodrigues around c0 × z).
    const axis = norm([c0[1], -c0[0], 0])
    const angle = Math.acos(c0[2])
    const [kx, ky, kz] = axis
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const dot = kx * v[0] + ky * v[1] + kz * v[2]
    const cross: Vec = [ky * v[2] - kz * v[1], kz * v[0] - kx * v[2], kx * v[1] - ky * v[0]]
    return [
      v[0] * cos + cross[0] * sin + kx * dot * (1 - cos),
      v[1] * cos + cross[1] * sin + ky * dot * (1 - cos),
      v[2] * cos + cross[2] * sin + kz * dot * (1 - cos),
    ]
  }
  const ico = corners.map((v) => turn(toFront(v), tiltX, tiltY))
  const edge = Math.min(...ico.slice(1).map((v) => dist(ico[0], v)))
  const neighbors = ico.map((v) => ico.filter((w) => w !== v && Math.abs(dist(v, w) - edge) < 1e-6))

  const pentagons: BallPanel[] = []
  ico.forEach((v, i) => {
    // Corners of the pentagon: a third of the way to each neighbor, sorted around v.
    const ref = norm(mix(v, neighbors[i][0], 1))
    const u = norm([ref[0] - v[0], ref[1] - v[1], ref[2] - v[2]])
    const w: Vec = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]
    const pts = neighbors[i]
      .map((n) => mix(v, n, 1 / 3))
      .map((p) => ({ p, a: Math.atan2((p[0] - v[0]) * w[0] + (p[1] - v[1]) * w[1] + (p[2] - v[2]) * w[2], (p[0] - v[0]) * u[0] + (p[1] - v[1]) * u[1] + (p[2] - v[2]) * u[2]) }))
      .sort((x, y) => x.a - y.a)
      .map((x) => x.p)
    if (pts.every((p) => norm(p)[2] < -0.05)) return
    const points: number[] = []
    pts.forEach((p, k) => points.push(...arc(p, pts[(k + 1) % pts.length], steps)))
    pentagons.push({ points, facing: Math.max(0, v[2]) })
  })

  // Seams between hexagons: the middle third of every icosahedron edge.
  const seams: number[][] = []
  ico.forEach((v, i) => {
    for (const n of neighbors[i]) {
      if (ico.indexOf(n) < i) continue
      const a = mix(v, n, 1 / 3)
      const b = mix(v, n, 2 / 3)
      if (norm(a)[2] < 0 && norm(b)[2] < 0) continue
      seams.push([...arc(a, b, steps), ...project(norm(b))])
    }
  })
  return { pentagons, seams }
}

/** The ball as drawn on the pitch (computed once). */
export const BALL_GEOMETRY = buildBall()
