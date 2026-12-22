// Arena around the pitch (surround kind 'arena'): a stand with rounded corners on all four sides,
// seen from above like in a modern line-up picture: silver rim next to the grass, lower tier of
// seats in blocks, walkway, upper tier, dark fascia. Pure geometry and drawing in meters; used by
// ArenaGround.tsx (on the ground, so it follows the 3D view) and the export.

import type { Rect } from './dimensions'
import { shade } from './stadium'

/** Default colors: seats of the even blocks and of the odd blocks (a little lighter) */
export const DEFAULT_ARENA_COLORS: [string, string] = ['#1d4ed8', '#2f63f0']
export const DEFAULT_ARENA_RIM = '#c4ccd8'
/** Colors offered in the field window (seats, second seats) */
export const ARENA_COLOR_PRESETS: { name: string; colors: [string, string]; rim?: string }[] = [
  { name: 'Blau', colors: DEFAULT_ARENA_COLORS },
  { name: 'Rot', colors: ['#c81e1e', '#e23a3a'] },
  { name: 'Grün', colors: ['#15803d', '#22a355'] },
  { name: 'Gelb', colors: ['#e0b60a', '#f5cc2a'] },
  { name: 'Schwarz', colors: ['#27303f', '#384459'] },
  { name: 'Weiß', colors: ['#cbd5e1', '#e8eef6'] },
  { name: 'Violett', colors: ['#6d28d9', '#8247f0'] },
  { name: 'Orange', colors: ['#ea580c', '#fb7a2c'] },
  { name: 'Hellblau', colors: ['#0ea5e9', '#38bdf8'] },
]

/** Run-off between pitch and rim, radius of the rim corner, rim width */
export const ARENA_GAP = 3.4
export const ARENA_CORNER = 10
export const ARENA_RIM = 1.1
export const ARENA_ROW = 0.85
export const ARENA_LOWER_ROWS = 6
export const ARENA_UPPER_ROWS = 7
export const ARENA_WALK = 0.9
export const ARENA_FASCIA = 1.2
export const ARENA_MARGIN = 0.6
/** Depth of the whole stand from the inner edge of the rim */
export const ARENA_DEPTH = ARENA_RIM + (ARENA_LOWER_ROWS + ARENA_UPPER_ROWS) * ARENA_ROW + ARENA_WALK + ARENA_FASCIA

export interface ArenaOptions {
  colors?: [string, string]
  rim?: string
}

const WHOLE_FIELDS = ['full', 'empty', 'futsal', 'hall', 'corridor', 'quarter']

/** Visible area with the arena around the whole field (null for parts of a pitch). */
export function arenaViewport(type: string, size: { length: number; width: number }): Rect | null {
  if (!WHOLE_FIELDS.includes(type)) return null
  const o = ARENA_GAP + ARENA_DEPTH + ARENA_MARGIN
  return { x: -o, y: -o, width: size.length + 2 * o, height: size.width + 2 * o }
}

interface Segment {
  /** Length along the rim */
  len: number
  /** Point and outward normal at distance t (0…len) */
  at: (t: number) => { x: number; y: number; nx: number; ny: number }
  corner: boolean
}

/** The eight pieces of the rounded rectangle at the inner edge of the rim, clockwise from the top left. */
function segments(size: { length: number; width: number }): Segment[] {
  const x0 = -ARENA_GAP
  const y0 = -ARENA_GAP
  const x1 = size.length + ARENA_GAP
  const y1 = size.width + ARENA_GAP
  const r = ARENA_CORNER
  const straight = (ax: number, ay: number, dx: number, dy: number, nx: number, ny: number, len: number): Segment => ({
    len,
    corner: false,
    at: (t) => ({ x: ax + dx * t, y: ay + dy * t, nx, ny }),
  })
  const arc = (cx: number, cy: number, a0: number): Segment => ({
    len: (Math.PI / 2) * r,
    corner: true,
    at: (t) => {
      const a = a0 + t / r
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }
    },
  })
  return [
    straight(x0 + r, y0, 1, 0, 0, -1, x1 - x0 - 2 * r),
    arc(x1 - r, y0 + r, -Math.PI / 2),
    straight(x1, y0 + r, 0, 1, 1, 0, y1 - y0 - 2 * r),
    arc(x1 - r, y1 - r, 0),
    straight(x1 - r, y1, -1, 0, 0, 1, x1 - x0 - 2 * r),
    arc(x0 + r, y1 - r, Math.PI / 2),
    straight(x0, y1 - r, 0, -1, -1, 0, y1 - y0 - 2 * r),
    arc(x0 + r, y0 + r, Math.PI),
  ]
}

/** Edges of the blocks: about every 9 m on straights, three blocks per corner. Each is {segment, from, to} in meters along the segment. */
export function arenaBlocks(size: { length: number; width: number }): { seg: number; t0: number; t1: number }[] {
  const out: { seg: number; t0: number; t1: number }[] = []
  segments(size).forEach((s, seg) => {
    const n = s.corner ? 3 : Math.max(1, Math.round(s.len / 9))
    for (let i = 0; i < n; i++) out.push({ seg, t0: (s.len * i) / n, t1: (s.len * (i + 1)) / n })
  })
  return out
}

/** Parses the arena values read from a file (colors and rim). */
export function parseArena(v: Record<string, unknown>): { colors?: [string, string]; rim?: string } {
  const result: { colors?: [string, string]; rim?: string } = {}
  const hex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)
  if (Array.isArray(v.colors) && v.colors.length === 2 && hex(v.colors[0]) && hex(v.colors[1])) {
    if (v.colors[0] !== DEFAULT_ARENA_COLORS[0] || v.colors[1] !== DEFAULT_ARENA_COLORS[1]) result.colors = [v.colors[0], v.colors[1]]
  }
  if (hex(v.rim) && v.rim.toLowerCase() !== DEFAULT_ARENA_RIM) result.rim = v.rim
  return result
}

function roundRectPath(ctx: CanvasRenderingContext2D, size: { length: number; width: number }, offset: number) {
  const x = -ARENA_GAP - offset
  const y = -ARENA_GAP - offset
  const w = size.length + 2 * (ARENA_GAP + offset)
  const h = size.width + 2 * (ARENA_GAP + offset)
  const r = Math.max(0.01, ARENA_CORNER + offset)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Band between two offsets from the inner edge of the rim (concentric, like a stroked rounded rectangle). */
function band(ctx: CanvasRenderingContext2D, size: { length: number; width: number }, from: number, to: number, color: string) {
  roundRectPath(ctx, size, (from + to) / 2)
  ctx.lineWidth = to - from
  ctx.strokeStyle = color
  ctx.stroke()
}

/** Draws the whole arena in meters (the pitch lies at 0…length, 0…width). */
export function drawArena(ctx: CanvasRenderingContext2D, size: { length: number; width: number }, options: ArenaOptions = {}): void {
  const [seatA, seatB] = options.colors ?? DEFAULT_ARENA_COLORS
  const rim = options.rim ?? DEFAULT_ARENA_RIM
  const segs = segments(size)
  const blocks = arenaBlocks(size)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'butt'
  ctx.setLineDash([])

  // Soft shadow on the grass next to the rim
  band(ctx, size, -0.9, 0, 'rgba(0,0,0,0.18)')
  band(ctx, size, -0.4, 0, 'rgba(0,0,0,0.22)')
  // Dark floor of the whole stand and everything outside
  band(ctx, size, 0, ARENA_DEPTH + 300, '#0b101c')
  // Rim: silver with a bright inner edge and a dark outer edge
  band(ctx, size, 0, ARENA_RIM, rim)
  band(ctx, size, 0, 0.2, shade(rim, 1.45))
  band(ctx, size, ARENA_RIM - 0.22, ARENA_RIM, shade(rim, 0.55))

  const rowDepth = ARENA_ROW
  const tiers = [
    { from: ARENA_RIM, rows: ARENA_LOWER_ROWS, factor: 1 },
    { from: ARENA_RIM + ARENA_LOWER_ROWS * rowDepth + ARENA_WALK, rows: ARENA_UPPER_ROWS, factor: 0.8 },
  ]
  const gap = 0.3
  const point = (seg: Segment, t: number, o: number) => {
    const p = seg.at(t)
    return { x: p.x + p.nx * o, y: p.y + p.ny * o }
  }
  /** Points of the line at offset `o` along a block, every ~0.8 m. */
  const line = (seg: Segment, t0: number, t1: number, o: number) => {
    const n = Math.max(1, Math.ceil((t1 - t0) / (seg.corner ? 0.6 : 3)))
    return Array.from({ length: n + 1 }, (_, i) => point(seg, t0 + ((t1 - t0) * i) / n, o))
  }
  const trace = (pts: { x: number; y: number }[], closePath = false) => {
    ctx.beginPath()
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    if (closePath) ctx.closePath()
  }

  tiers.forEach((tier, ti) => {
    const depth = tier.rows * rowDepth
    // Walkway in front of the upper tier
    if (ti === 1) {
      band(ctx, size, tier.from - ARENA_WALK, tier.from, shade(seatA, 0.3))
      band(ctx, size, tier.from - ARENA_WALK, tier.from - ARENA_WALK + 0.1, 'rgba(210,218,230,0.55)')
    }
    blocks.forEach((b, bi) => {
      const seg = segs[b.seg]
      // Aisles: the blocks are a little shorter than their part of the rim, wider the farther out they are
      const g0 = b.t0 + gap
      const g1 = b.t1 - gap
      if (g1 <= g0) return
      const inner = line(seg, g0, g1, tier.from)
      const outer = line(seg, g0, g1, tier.from + depth).reverse()
      trace([...inner, ...outer], true)
      ctx.fillStyle = shade(bi % 2 === 0 ? seatA : seatB, tier.factor)
      ctx.fill()
      // Rows: thin dark joints and a dotted light line for the seats
      for (let r = 0; r < tier.rows; r++) {
        const o = tier.from + r * rowDepth
        trace(line(seg, g0, g1, o))
        ctx.strokeStyle = 'rgba(0,0,0,0.38)'
        ctx.lineWidth = 0.09
        ctx.stroke()
        trace(line(seg, g0, g1, o + rowDepth * 0.5))
        ctx.strokeStyle = 'rgba(255,255,255,0.26)'
        ctx.lineWidth = rowDepth * 0.34
        ctx.setLineDash([0.4, 0.2])
        ctx.stroke()
        ctx.setLineDash([])
      }
    })
    // Edge of the tier
    band(ctx, size, tier.from + depth - 0.08, tier.from + depth + 0.04, 'rgba(210,218,230,0.4)')
  })
  // Fascia / roof edge with a thin light line
  const fasciaFrom = ARENA_DEPTH - ARENA_FASCIA
  band(ctx, size, fasciaFrom, ARENA_DEPTH, '#141b2b')
  band(ctx, size, fasciaFrom, fasciaFrom + 0.1, 'rgba(210,218,230,0.55)')
  ctx.restore()
}
