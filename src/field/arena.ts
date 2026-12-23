// Football stadium around the pitch (surround kind 'arena'): grass up to the boards, a moat, a
// lower and an upper tier with rows of seats, stairs and entrances, a roof ring and floodlights
// in the corners. Pure geometry in meters; drawn flat in ArenaGround.tsx and standing up in the
// 3D view (src/perspective/arenaDraw.ts).
//
// Every ring is a rounded rectangle around the same four corner centers (radius = corner radius +
// offset), so the stand runs round in the corners. Offsets are measured outwards from the edge of
// the grass.

import type { Rect } from './dimensions'

/** Grass beyond the touchlines and behind the goal lines, and its corner radius (meters) */
export const ARENA_GRASS_SIDE = 4
export const ARENA_GRASS_END = 5
export const ARENA_CORNER = 6
/** Dark board strip right at the grass, then the moat */
export const ARENA_BOARD = 0.4
export const ARENA_MOAT = 1.2
/** The lower tier starts this far from the grass */
export const ARENA_LOWER_START = 3
export const ARENA_ROW = 1.2
export const ARENA_LOWER_ROWS = 8
export const ARENA_CONCOURSE = 1.4
export const ARENA_UPPER_ROWS = 6
/** Room outside the roof in the view */
export const ARENA_MARGIN = 1
/** Seat and gap of the dashed rows */
export const ARENA_SEAT = 1.0
export const ARENA_SEAT_GAP = 0.34
/** Heights in the 3D view: lower tier up to 6 m, upper tier up to 14 m */
export const ARENA_LOWER_TOP = 6
export const ARENA_UPPER_FOOT = 7
export const ARENA_UPPER_TOP = 14

export interface ArenaColors {
  seatA: string
  seatB: string
  stairs: string
  roof: string
  board: string
}

export const ARENA_COLOR_KEYS: (keyof ArenaColors)[] = ['seatA', 'seatB', 'stairs', 'roof', 'board']
export const ARENA_COLOR_NAMES: Record<keyof ArenaColors, string> = {
  seatA: 'Sitze 1',
  seatB: 'Sitze 2',
  stairs: 'Treppen',
  roof: 'Dach',
  board: 'Bande',
}

export const ARENA_COLOR_PRESETS: { name: string; colors: ArenaColors }[] = [
  { name: 'Klassisch', colors: { seatA: '#c8102e', seatB: '#9e0d24', stairs: '#c9cdd0', roof: '#16191b', board: '#1d2226' } },
  { name: 'Flutlicht-Nacht', colors: { seatA: '#1f5fd6', seatB: '#16469f', stairs: '#7f8b96', roof: '#0a0e14', board: '#151b22' } },
  { name: 'Schwarz-Gold', colors: { seatA: '#f2b705', seatB: '#1b1b1b', stairs: '#3a3a3a', roof: '#0d0d0d', board: '#111111' } },
  { name: 'Weiß-Grün', colors: { seatA: '#0f7a3d', seatB: '#e9ecea', stairs: '#9aa39d', roof: '#1a1f1c', board: '#20262a' } },
]
/** Colors when the file has none ("Klassisch") */
export const DEFAULT_ARENA_COLORS: ArenaColors = ARENA_COLOR_PRESETS[0].colors

/** Fields that show the whole stadium (others are a part of a pitch; it is then only drawn where it reaches into the view). */
const WHOLE_FIELDS = ['full', 'empty', 'futsal', 'hall', 'corridor', 'quarter']

export interface Band {
  from: number
  to: number
}

export interface ArenaRow {
  /** Offset of the middle of the row */
  offset: number
  tier: 'lower' | 'upper'
  /** Number of the row in its tier, from the front (0) */
  index: number
}

export interface ArenaStair {
  /** Start (front of the lower tier) and end (back of the upper tier) */
  from: { x: number; y: number }
  to: { x: number; y: number }
  /** The entrance in the concourse, and the direction of the stair (unit vector outwards) */
  entrance: { x: number; y: number }
  nx: number
  ny: number
}

export interface ArenaLight {
  /** Middle of the bar, its direction along the bar (unit vector) and the five lamps */
  x: number
  y: number
  ux: number
  uy: number
  length: number
  lamps: { x: number; y: number }[]
}

export interface ArenaLayout {
  /** Edge of the grass (rounded rectangle) */
  grass: Rect
  /** Corner radius of the grass and the four corner centers (top left, top right, bottom right, bottom left) */
  radius: number
  centers: { x: number; y: number }[]
  board: Band
  moat: Band
  walk: Band
  lower: Band
  concourse: Band
  upper: Band
  roof: Band
  /** Offset of the outer edge of everything */
  outer: number
  rows: ArenaRow[]
  stairs: ArenaStair[]
  lights: ArenaLight[]
}

/** Width of the roof ring: 4–8 m, wider around bigger fields. */
export function roofWidth(size: { length: number }): number {
  return Math.min(8, Math.max(4, Math.round(size.length * 0.06 * 10) / 10))
}

export function arenaLayout(size: { length: number; width: number }): ArenaLayout {
  const grass = { x: -ARENA_GRASS_END, y: -ARENA_GRASS_SIDE, width: size.length + 2 * ARENA_GRASS_END, height: size.width + 2 * ARENA_GRASS_SIDE }
  const radius = Math.max(0.5, Math.min(ARENA_CORNER, grass.width / 2, grass.height / 2))
  const x0 = grass.x + radius
  const x1 = grass.x + grass.width - radius
  const y0 = grass.y + radius
  const y1 = grass.y + grass.height - radius
  const centers = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  const board = { from: 0, to: ARENA_BOARD }
  const moat = { from: ARENA_BOARD, to: ARENA_BOARD + ARENA_MOAT }
  const walk = { from: moat.to, to: ARENA_LOWER_START }
  const lower = { from: ARENA_LOWER_START, to: ARENA_LOWER_START + ARENA_LOWER_ROWS * ARENA_ROW }
  const concourse = { from: lower.to, to: lower.to + ARENA_CONCOURSE }
  const upper = { from: concourse.to, to: concourse.to + ARENA_UPPER_ROWS * ARENA_ROW }
  const roof = { from: upper.to, to: upper.to + roofWidth(size) }
  const rows: ArenaRow[] = [
    ...Array.from({ length: ARENA_LOWER_ROWS }, (_, i) => ({ offset: lower.from + (i + 0.5) * ARENA_ROW, tier: 'lower' as const, index: i })),
    ...Array.from({ length: ARENA_UPPER_ROWS }, (_, i) => ({ offset: upper.from + (i + 0.5) * ARENA_ROW, tier: 'upper' as const, index: i })),
  ]
  const stair = (cx: number, cy: number, nx: number, ny: number): ArenaStair => {
    const r = radius
    const at = (o: number) => ({ x: cx + nx * (r + o), y: cy + ny * (r + o) })
    return { from: at(lower.from), to: at(upper.to), entrance: at((concourse.from + concourse.to) / 2), nx, ny }
  }
  const stairs: ArenaStair[] = []
  // Long sides (along the touchlines): 6 each, ends (behind the goals): 8 each, evenly spread on the straight part.
  const spread = (count: number, from: number, to: number) => Array.from({ length: count }, (_, i) => from + ((i + 0.5) * (to - from)) / count)
  if (x1 - x0 > 1) {
    for (const x of spread(6, x0, x1)) {
      stairs.push(stair(x, y0, 0, -1))
      stairs.push(stair(x, y1, 0, 1))
    }
  }
  if (y1 - y0 > 1) {
    for (const y of spread(8, y0, y1)) {
      stairs.push(stair(x0, y, -1, 0))
      stairs.push(stair(x1, y, 1, 0))
    }
  }
  // Corners: three stairs fanning out around the diagonal (−22°, 0°, +22°).
  const diagonals = [225, 315, 45, 135]
  centers.forEach((c, k) => {
    for (const d of [-22, 0, 22]) {
      const a = ((diagonals[k] + d) * Math.PI) / 180
      stairs.push(stair(c.x, c.y, Math.cos(a), Math.sin(a)))
    }
  })
  // Floodlights: a bar in every roof corner, turned to face the middle of the pitch.
  const lightLength = 7
  const lights = centers.map((c, k) => {
    const a = (diagonals[k] * Math.PI) / 180
    const nx = Math.cos(a)
    const ny = Math.sin(a)
    const o = radius + (roof.from + roof.to) / 2
    const x = c.x + nx * o
    const y = c.y + ny * o
    const ux = -ny
    const uy = nx
    const lamps = Array.from({ length: 5 }, (_, i) => {
      const t = (i - 2) * (lightLength / 5.6)
      return { x: x + ux * t, y: y + uy * t }
    })
    return { x, y, ux, uy, length: lightLength, lamps }
  })
  return { grass, radius, centers, board, moat, walk, lower, concourse, upper, roof, outer: roof.to + ARENA_MARGIN, rows, stairs, lights }
}

/** Visible area of a field with the stadium around it; null for parts of the pitch (they keep their view). */
export function arenaViewport(type: string, size: { length: number; width: number }): Rect | null {
  if (!WHOLE_FIELDS.includes(type)) return null
  const l = arenaLayout(size)
  return { x: l.grass.x - l.outer, y: l.grass.y - l.outer, width: l.grass.width + 2 * l.outer, height: l.grass.height + 2 * l.outer }
}

export interface ArenaRingPoint {
  x: number
  y: number
  /** Unit vector pointing outwards */
  nx: number
  ny: number
}

/**
 * Points of the ring `offset` meters outside the grass edge (closed, clockwise from the top left).
 * Every ring has the same number of points: `steps` per corner and `split` pieces per straight side.
 */
export function arenaRing(layout: ArenaLayout, offset: number, steps = 8, split = 4): ArenaRingPoint[] {
  const r = layout.radius + offset
  const points: ArenaRingPoint[] = []
  // Corner k turns from angle start[k] by 90°; after it comes the straight side to the next corner.
  const start = [180, 270, 0, 90]
  layout.centers.forEach((c, k) => {
    for (let i = 0; i <= steps; i++) {
      const a = ((start[k] + (90 * i) / steps) * Math.PI) / 180
      points.push({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
    }
    const last = points[points.length - 1]
    const next = layout.centers[(k + 1) % 4]
    const a = ((start[k] + 90) * Math.PI) / 180
    const end = { x: next.x + r * Math.cos(a), y: next.y + r * Math.sin(a) }
    for (let i = 1; i < split; i++) {
      const t = i / split
      points.push({ x: last.x + (end.x - last.x) * t, y: last.y + (end.y - last.y) * t, nx: last.nx, ny: last.ny })
    }
  })
  return points
}

/** Flat [x, y, …] list of a ring, for a closed Konva line (one path per ring). */
export function arenaRingLine(layout: ArenaLayout, offset: number, steps = 8): number[] {
  return arenaRing(layout, offset, steps, 1).flatMap((p) => [p.x, p.y])
}

const HEX = /^#[0-9a-fA-F]{6}$/

/**
 * A first, simpler arena was published briefly with the same kind 'arena': two seat colors in
 * `colors` and a light `rim` next to the grass. Its seat colors carry over; the light rim becomes
 * the stairs, roof and boards stay dark.
 */
function legacyArenaColors(v: Record<string, unknown>): ArenaColors | undefined {
  const c = v.colors
  if (!Array.isArray(c) || c.length !== 2 || !c.every((x) => typeof x === 'string' && HEX.test(x))) return undefined
  const stairs = typeof v.rim === 'string' && HEX.test(v.rim) ? v.rim : '#c4ccd8'
  return { seatA: c[0], seatB: c[1], stairs, roof: '#0a0e14', board: '#151b22' }
}

/** Checks the stadium colors read from a file; "Klassisch" (the default) is not kept. */
export function parseArena(v: Record<string, unknown>): { arenaColors?: ArenaColors } {
  const c = v.arenaColors ?? legacyArenaColors(v)
  if (typeof c !== 'object' || c === null) return {}
  const raw = c as Record<string, unknown>
  if (!ARENA_COLOR_KEYS.every((k) => typeof raw[k] === 'string' && HEX.test(raw[k] as string))) return {}
  const colors = Object.fromEntries(ARENA_COLOR_KEYS.map((k) => [k, (raw[k] as string).toLowerCase()])) as unknown as ArenaColors
  const same = ARENA_COLOR_KEYS.every((k) => colors[k] === DEFAULT_ARENA_COLORS[k])
  return same ? {} : { arenaColors: colors }
}
