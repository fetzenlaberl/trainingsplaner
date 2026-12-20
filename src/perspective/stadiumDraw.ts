// Standing parts of the stadium in the 3D view (phase "Stadion"): the high advertising boards and
// the steep stand are drawn in screen pixels, upright on top of the tilted ground. The walls that
// face the camera are drawn (the near sides are left out, like a cut-away model), far to near.

import {
  BOARD_HEIGHT,
  DEFAULT_STAND_COLORS,
  ringPoints,
  shade,
  stadiumLayout,
  STAND_PROFILE,
  type RingPoint,
  type StadiumLayout,
  type StadiumOptions,
} from '../field/stadium'
import { boardSlot } from '../field/surround'
import type { FieldProjector } from './upright'

const BOARD_BODY = '#0b1220'
const BOARD_LIP = '#334155'
const BOARD_ACCENT = '#a3e635'
const RIM_COLOR = '#aab2bf'
const ROOF_COLOR = '#1f2937'
const STEPS = 28
/** Height of the dark roof edge above the top row */
const ROOF_HEIGHT = 1.8
/** Start of the stand: a little above the ground */
const FOOT_HEIGHT = 0.4

export interface StadiumDrawOptions {
  size: { length: number; width: number }
  surround: StadiumOptions & { colors?: [string, string]; text?: string; textColor?: string }
  crest?: HTMLImageElement | null
}

interface Pt {
  x: number
  y: number
}

/** Seeded random numbers, so the crowd looks the same every time. */
function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const crowdCache = new Map<string, HTMLCanvasElement>()

/** Small picture of seats and fans in a color, repeated over the tiers. One pixel is a quarter meter. */
export function crowdTexture(color: string, other: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const key = `${color}|${other}`
  const cached = crowdCache.get(key)
  if (cached) return cached
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const rnd = random(color.length * 7919 + parseInt(color.slice(1), 16))
  const palette = ['#f1f5f9', '#e2e8f0', shade(color, 0.45), '#e8b796', '#c98f6a', '#8a5a3c', other, shade(other, 0.8)]
  ctx.fillStyle = shade(color, 0.8)
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const r = rnd()
      if (r < 0.5) ctx.fillStyle = shade(color, 0.88 + rnd() * 0.3)
      else if (r < 0.78) ctx.fillStyle = color
      else ctx.fillStyle = palette[Math.floor(rnd() * palette.length)]
      ctx.fillRect(x, y, 2, 2)
    }
    // Dark gap between two rows of seats
    if ((y / 2) % 4 === 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)'
      ctx.fillRect(0, y, size, 1)
    }
  }
  crowdCache.set(key, canvas)
  return canvas
}

/** Visible walls: edge i runs from ring point i to i + 1 (the ring is closed). */
function visibleEdges(layout: StadiumLayout, offset: number, project: FieldProjector): { i: number; y: number }[] {
  const ring = ringPoints(layout, offset, STEPS)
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
    // The inside face is seen when the inside lies lower on the screen (or about level at the sides).
    if (dy >= -0.25 * Math.hypot(dx, dy)) out.push({ i, y: here.y })
  }
  return out.sort((p, q) => p.y - q.y)
}

export function drawStadium(ctx: CanvasRenderingContext2D, project: FieldProjector, options: StadiumDrawOptions): void {
  const layout = stadiumLayout(options.size, options.surround)
  const [colorA, colorB] = options.surround.colors ?? DEFAULT_STAND_COLORS
  const lift = (p: RingPoint, h: number): Pt => {
    const s = project(p.x, p.y)
    return { x: s.x, y: s.y - h * s.scale }
  }
  ctx.save()
  ctx.lineJoin = 'round'
  if (layout.stand) drawStand(ctx, layout, project, lift, colorA, colorB)
  if (layout.board) drawBoards(ctx, layout, project, lift, options)
  ctx.restore()
}

type Lift = (p: RingPoint, h: number) => Pt

function polygon(ctx: CanvasRenderingContext2D, points: Pt[]) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let k = 1; k < points.length; k++) ctx.lineTo(points[k].x, points[k].y)
  ctx.closePath()
}

function drawStand(ctx: CanvasRenderingContext2D, layout: StadiumLayout, project: FieldProjector, lift: Lift, colorA: string, colorB: string) {
  const offsets = [0, ...STAND_PROFILE.map((s) => s.o)].map((o) => layout.standOffset + o)
  const heights = [FOOT_HEIGHT, ...STAND_PROFILE.map((s) => s.h)]
  const rings = offsets.map((o) => ringPoints(layout, o, STEPS))
  const edges = visibleEdges(layout, layout.standOffset, project)
  const textures = {
    a: crowdTexture(colorA, colorB),
    b: crowdTexture(colorB, colorA),
  }
  const patterns = {
    a: textures.a ? ctx.createPattern(textures.a, 'repeat') : null,
    b: textures.b ? ctx.createPattern(textures.b, 'repeat') : null,
  }
  for (const { i } of edges) {
    const n = rings[0].length
    const j = (i + 1) % n
    const scale = project(rings[0][i].x, rings[0][i].y).scale
    // Top row first: the lower rows lie in front of it
    for (let k = STAND_PROFILE.length - 1; k >= 0; k--) {
      const step = STAND_PROFILE[k]
      const quad = [
        lift(rings[k][i], heights[k]),
        lift(rings[k][j], heights[k]),
        lift(rings[k + 1][j], heights[k + 1]),
        lift(rings[k + 1][i], heights[k + 1]),
      ]
      polygon(ctx, quad)
      const pattern = step.kind === 'rim' ? null : patterns[step.kind]
      if (pattern) {
        // One pixel of the picture is a quarter meter; nearer rows get bigger fans.
        pattern.setTransform(new DOMMatrix().scale(scale * 0.25))
        ctx.fillStyle = pattern
      } else ctx.fillStyle = step.kind === 'rim' ? RIM_COLOR : step.kind === 'a' ? colorA : colorB
      ctx.fill()
      // Higher rows are a little darker, as if they stood in the shade of the roof
      ctx.fillStyle = `rgba(2,6,23,${0.04 + 0.05 * k})`
      ctx.fill()
      if (step.kind === 'rim') {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'
        ctx.lineWidth = Math.max(0.6, scale * 0.06)
        ctx.stroke()
      }
    }
    // Dark roof edge above the top row
    const top = STAND_PROFILE.length
    const roof = [
      lift(rings[top][i], heights[top]),
      lift(rings[top][j], heights[top]),
      lift(rings[top][j], heights[top] + ROOF_HEIGHT),
      lift(rings[top][i], heights[top] + ROOF_HEIGHT),
    ]
    polygon(ctx, roof)
    ctx.fillStyle = ROOF_COLOR
    ctx.fill()
    ctx.strokeStyle = 'rgba(226,232,240,0.7)'
    ctx.lineWidth = Math.max(0.6, scale * 0.07)
    ctx.beginPath()
    ctx.moveTo(roof[3].x, roof[3].y)
    ctx.lineTo(roof[2].x, roof[2].y)
    ctx.stroke()
  }
}

/** Point `s` meters along the ring (closed polyline), with the direction of travel. */
function atLength(ring: RingPoint[], s: number): { x: number; y: number; tx: number; ty: number } {
  let left = s
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (left <= len || i === ring.length - 1) {
      const t = len > 0 ? Math.min(1, left / len) : 0
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: len > 0 ? (b.x - a.x) / len : 1, ty: len > 0 ? (b.y - a.y) / len : 0 }
    }
    left -= len
  }
  return { x: ring[0].x, y: ring[0].y, tx: 1, ty: 0 }
}

function drawBoards(ctx: CanvasRenderingContext2D, layout: StadiumLayout, project: FieldProjector, lift: Lift, options: StadiumDrawOptions) {
  const ring = ringPoints(layout, layout.boardOffset, STEPS)
  const edges = visibleEdges(layout, layout.boardOffset, project)
  const n = ring.length
  for (const { i } of edges) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const scale = project(a.x, a.y).scale
    const face = [lift(a, 0), lift(b, 0), lift(b, BOARD_HEIGHT), lift(a, BOARD_HEIGHT)]
    polygon(ctx, face)
    ctx.fillStyle = BOARD_BODY
    ctx.fill()
    // Lighter lip on top and a lime stripe at the foot
    polygon(ctx, [lift(a, BOARD_HEIGHT * 0.9), lift(b, BOARD_HEIGHT * 0.9), lift(b, BOARD_HEIGHT), lift(a, BOARD_HEIGHT)])
    ctx.fillStyle = BOARD_LIP
    ctx.fill()
    polygon(ctx, [lift(a, 0), lift(b, 0), lift(b, BOARD_HEIGHT * 0.07), lift(a, BOARD_HEIGHT * 0.07)])
    ctx.fillStyle = BOARD_ACCENT
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = Math.max(0.5, scale * 0.03)
    polygon(ctx, face)
    ctx.stroke()
  }
  drawLabels(ctx, ring, edges.map((e) => e.i), project, options)
}

/** Text and crest on the boards, side by side along the walls; every label follows the wall in perspective. */
function drawLabels(ctx: CanvasRenderingContext2D, ring: RingPoint[], visible: number[], project: FieldProjector, options: StadiumDrawOptions) {
  const text = (options.surround.text ?? '').toUpperCase()
  const crest = options.crest ?? null
  if (!text && !crest) return
  const faceH = BOARD_HEIGHT * 0.72
  const font = faceH * 0.62
  const slot = boardSlot(faceH, text, !!crest)
  const crestH = faceH * 0.86
  const crestW = crest ? (crestH * (crest.naturalWidth || 1)) / (crest.naturalHeight || 1) : 0
  ctx.font = `bold ${font * 20}px system-ui, "Segoe UI", Arial, sans-serif`
  const textW = text ? ctx.measureText(text).width / 20 : 0
  const gap = text && crest ? font * 0.5 : 0
  const total = textW + crestW + gap
  let perimeter = 0
  for (let i = 0; i < ring.length; i++) {
    const b = ring[(i + 1) % ring.length]
    perimeter += Math.hypot(b.x - ring[i].x, b.y - ring[i].y)
  }
  const visibleSet = new Set(visible)
  const count = Math.max(1, Math.floor(perimeter / Math.max(slot, total + 4)))
  const step = perimeter / count
  for (let k = 0; k < count; k++) {
    const s = step * (k + 0.5)
    const at = atLength(ring, s)
    // Which wall is it on? Use the edge the label lies on.
    let idx = 0
    let walked = 0
    for (let i = 0; i < ring.length; i++) {
      const b = ring[(i + 1) % ring.length]
      const len = Math.hypot(b.x - ring[i].x, b.y - ring[i].y)
      if (walked + len >= s) {
        idx = i
        break
      }
      walked += len
    }
    if (!visibleSet.has(idx)) continue
    const here = project(at.x, at.y)
    const ahead = project(at.x + at.tx, at.y + at.ty)
    let ux = ahead.x - here.x
    let uy = ahead.y - here.y
    // Reads from left to right on the screen
    if (ux < 0) {
      ux = -ux
      uy = -uy
    }
    // Hardly seen from the side
    if (ux < here.scale * 0.2) continue
    const topY = here.y - BOARD_HEIGHT * here.scale + (BOARD_HEIGHT - faceH) * here.scale * 0.5
    ctx.save()
    // Meters along the wall to the right, meters down the face
    ctx.transform(ux, uy, 0, here.scale, here.x, topY)
    if (crest) ctx.drawImage(crest, -total / 2, (faceH - crestH) / 2, crestW, crestH)
    if (text) {
      ctx.save()
      ctx.scale(1 / 20, 1 / 20)
      ctx.font = `bold ${font * 20}px system-ui, "Segoe UI", Arial, sans-serif`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.shadowColor = 'rgba(190,242,100,0.9)'
      ctx.shadowBlur = 6
      ctx.fillStyle = options.surround.textColor ?? '#f8fafc'
      ctx.fillText(text, (-total / 2 + crestW + gap) * 20, (faceH / 2) * 20)
      ctx.restore()
    }
    ctx.restore()
  }
}
