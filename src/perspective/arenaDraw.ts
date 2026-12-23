// Standing parts of the football stadium (surround 'arena') in the 3D view: boards, the lower tier
// rising to 6 m, the concourse, the upper tier rising to 14 m and the roof edge, drawn in screen
// pixels upright on top of the tilted ground. Like the oval stadium (stadiumDraw.ts) only the walls
// that face the camera are drawn (the near sides are left out, like a cut-away model), far to near.

import {
  ARENA_LOWER_ROWS,
  ARENA_LOWER_TOP,
  ARENA_ROW,
  ARENA_UPPER_FOOT,
  ARENA_UPPER_ROWS,
  ARENA_UPPER_TOP,
  arenaLayout,
  arenaRing,
  DEFAULT_ARENA_COLORS,
  type ArenaColors,
  type ArenaLayout,
  type ArenaRingPoint,
} from '../field/arena'
import { shade } from '../field/stadium'
import type { FieldProjector } from './upright'

const STEPS = 8
const SPLIT = 6
const BOARD_HEIGHT = 1
const FOOT_HEIGHT = 0.6
const ROOF_HEIGHT = 2
const CONCOURSE_COLOR = '#c9ccce'

interface Pt {
  x: number
  y: number
}

/** One sloped strip of the stand: from offset/height a to offset/height b, in one color. */
interface Strip {
  o0: number
  h0: number
  o1: number
  h1: number
  color: string
  /** Darkening (roof shade on the last rows) */
  dark: number
}

/** The profile of the stand from the front: lower rows, concourse, wall, upper rows. */
export function arenaStrips(layout: ArenaLayout, colors: ArenaColors): Strip[] {
  const strips: Strip[] = []
  const lowerRise = (ARENA_LOWER_TOP - FOOT_HEIGHT) / ARENA_LOWER_ROWS
  for (let i = 0; i < ARENA_LOWER_ROWS; i++) {
    const o = layout.lower.from + i * ARENA_ROW
    strips.push({ o0: o, h0: FOOT_HEIGHT + i * lowerRise, o1: o + ARENA_ROW, h1: FOOT_HEIGHT + (i + 1) * lowerRise, color: i % 2 === 0 ? colors.seatA : colors.seatB, dark: 0 })
  }
  strips.push({ o0: layout.concourse.from, h0: ARENA_LOWER_TOP, o1: layout.concourse.to, h1: ARENA_LOWER_TOP, color: CONCOURSE_COLOR, dark: 0 })
  strips.push({ o0: layout.concourse.to, h0: ARENA_LOWER_TOP, o1: layout.concourse.to, h1: ARENA_UPPER_FOOT, color: shade(CONCOURSE_COLOR, 0.6), dark: 0 })
  const upperRise = (ARENA_UPPER_TOP - ARENA_UPPER_FOOT) / ARENA_UPPER_ROWS
  for (let i = 0; i < ARENA_UPPER_ROWS; i++) {
    const o = layout.upper.from + i * ARENA_ROW
    strips.push({
      o0: o,
      h0: ARENA_UPPER_FOOT + i * upperRise,
      o1: o + ARENA_ROW,
      h1: ARENA_UPPER_FOOT + (i + 1) * upperRise,
      color: i % 2 === 0 ? colors.seatA : colors.seatB,
      dark: i >= ARENA_UPPER_ROWS - 2 ? 0.3 : 0,
    })
  }
  return strips
}

/** Edges of the ring whose inside face the camera sees, far to near (edge i runs from point i to i + 1). */
function visibleEdges(ring: ArenaRingPoint[], project: FieldProjector): number[] {
  const out: { i: number; y: number }[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const nx = (a.nx + b.nx) / 2
    const ny = (a.ny + b.ny) / 2
    const here = project(mx, my)
    const inside = project(mx - nx, my - ny)
    const dx = inside.x - here.x
    const dy = inside.y - here.y
    if (dy >= -0.25 * Math.hypot(dx, dy)) out.push({ i, y: here.y })
  }
  return out.sort((p, q) => p.y - q.y).map((e) => e.i)
}

function polygon(ctx: CanvasRenderingContext2D, points: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let k = 1; k < points.length; k++) ctx.lineTo(points[k].x, points[k].y)
  ctx.closePath()
}

export function drawArena(
  ctx: CanvasRenderingContext2D,
  project: FieldProjector,
  options: { size: { length: number; width: number }; colors?: ArenaColors },
): void {
  const layout = arenaLayout(options.size)
  const colors = options.colors ?? DEFAULT_ARENA_COLORS
  const strips = arenaStrips(layout, colors)
  const ringCache = new Map<number, ArenaRingPoint[]>()
  const ring = (offset: number) => {
    let r = ringCache.get(offset)
    if (!r) {
      r = arenaRing(layout, offset, STEPS, SPLIT)
      ringCache.set(offset, r)
    }
    return r
  }
  const lift = (p: ArenaRingPoint, h: number): Pt => {
    const s = project(p.x, p.y)
    return { x: s.x, y: s.y - h * s.scale }
  }
  const front = ring(0)
  const edges = visibleEdges(front, project)
  const n = front.length
  ctx.save()
  ctx.lineJoin = 'round'
  for (const i of edges) {
    const j = (i + 1) % n
    const scale = project(front[i].x, front[i].y).scale
    // Roof edge above the last row, then the rows from the top down (the lower rows lie in front)
    const top = ring(layout.upper.to)
    polygon(ctx, [lift(top[i], ARENA_UPPER_TOP), lift(top[j], ARENA_UPPER_TOP), lift(top[j], ARENA_UPPER_TOP + ROOF_HEIGHT), lift(top[i], ARENA_UPPER_TOP + ROOF_HEIGHT)])
    ctx.fillStyle = colors.roof
    ctx.fill()
    for (let k = strips.length - 1; k >= 0; k--) {
      const s = strips[k]
      const a = ring(s.o0)
      const b = ring(s.o1)
      polygon(ctx, [lift(a[i], s.h0), lift(a[j], s.h0), lift(b[j], s.h1), lift(b[i], s.h1)])
      ctx.fillStyle = s.color
      ctx.fill()
      // Rows higher up are a little darker; the last ones lie in the shade of the roof
      ctx.fillStyle = `rgba(2,6,23,${0.05 + s.dark + (s.h1 / ARENA_UPPER_TOP) * 0.08})`
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'
      ctx.lineWidth = Math.max(0.4, scale * 0.03)
      ctx.stroke()
    }
    // Front wall of the lower tier, from the walkway up to the first row
    const foot = ring(layout.lower.from)
    polygon(ctx, [lift(foot[i], 0), lift(foot[j], 0), lift(foot[j], FOOT_HEIGHT), lift(foot[i], FOOT_HEIGHT)])
    ctx.fillStyle = shade(CONCOURSE_COLOR, 0.5)
    ctx.fill()
    // Boards right at the grass
    polygon(ctx, [lift(front[i], 0), lift(front[j], 0), lift(front[j], BOARD_HEIGHT), lift(front[i], BOARD_HEIGHT)])
    ctx.fillStyle = colors.board
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = Math.max(0.5, scale * 0.03)
    ctx.stroke()
  }
  ctx.restore()
}
