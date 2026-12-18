// Surface textures drawn by the app itself: small tiles repeated over the pitch (grass
// blades, wooden planks, asphalt grain, concrete slabs, red clay). Seeded, so the surface
// looks the same on screen and in every export.

import { grassTextureTile, TEXTURE_TILE_METERS, TEXTURE_TILE_PX } from './grassTexture'

export type PaperTexture = 'paper' | 'paperVintage' | 'paperGrid' | 'paperRuled' | 'paperNews'
export type SurfaceTexture = 'grass' | 'grassPro' | 'wood' | 'asphalt' | 'concrete' | 'clay' | PaperTexture

const TILE_PX = 128

/** Meters covered by one tile of each texture. */
const TILE_METERS: Record<Exclude<SurfaceTexture, 'grass' | 'grassPro' | PaperTexture>, number> = {
  // 8 planks of 1 m across the tile, each 4 m long
  wood: 8,
  asphalt: 4,
  // one concrete slab of 5 × 5 m
  concrete: 5,
  clay: 4,
}

const tiles = new Map<SurfaceTexture, HTMLCanvasElement>()

/** Small deterministic random generator (mulberry32). */
function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Specks of grain: light and dark dots of random size. */
function specks(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  count: number,
  size: [number, number],
  light: (r: number) => string,
  dark: (r: number) => string,
  tile = TILE_PX,
): void {
  for (let i = 0; i < count; i++) {
    const x = rand() * tile
    const y = rand() * tile
    const s = size[0] + rand() * (size[1] - size[0])
    ctx.fillStyle = rand() > 0.5 ? light(rand()) : dark(rand())
    ctx.fillRect(x, y, s, s)
  }
}

function drawWood(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const plankHeight = TILE_PX / 8
  // Long planks (8 m) with staggered joints; the plank length equals the tile, so it repeats seamlessly.
  const plankLength = TILE_PX
  for (let row = 0; row < 8; row++) {
    const y = row * plankHeight
    const offset = ((row * 5) % 8) * plankHeight
    for (let x = offset - plankLength; x < TILE_PX; x += plankLength) {
      const shade = rand() - 0.5
      ctx.fillStyle = shade > 0 ? `rgba(255,236,200,${(shade * 0.22).toFixed(3)})` : `rgba(70,35,10,${(-shade * 0.22).toFixed(3)})`
      ctx.fillRect(x, y, plankLength, plankHeight)
      // Grain: thin wavy lines along the plank.
      for (let g = 0; g < 3; g++) {
        const gy = y + 2 + rand() * (plankHeight - 4)
        ctx.strokeStyle = `rgba(90,45,15,${(0.08 + rand() * 0.08).toFixed(3)})`
        ctx.lineWidth = 0.6
        ctx.beginPath()
        ctx.moveTo(x + 2, gy)
        ctx.bezierCurveTo(x + plankLength * 0.3, gy + (rand() - 0.5) * 3, x + plankLength * 0.7, gy + (rand() - 0.5) * 3, x + plankLength - 2, gy)
        ctx.stroke()
      }
      // Joint at the end of the plank
      ctx.fillStyle = 'rgba(60,30,10,0.28)'
      ctx.fillRect(x, y, 1, plankHeight)
    }
    // Joint between the rows
    ctx.fillStyle = 'rgba(60,30,10,0.22)'
    ctx.fillRect(0, y, TILE_PX, 1)
  }
}

function drawAsphalt(ctx: CanvasRenderingContext2D, rand: () => number): void {
  specks(
    ctx,
    rand,
    5200,
    [0.6, 1.6],
    (r) => `rgba(255,255,255,${(0.04 + r * 0.1).toFixed(3)})`,
    (r) => `rgba(0,0,0,${(0.08 + r * 0.14).toFixed(3)})`,
  )
}

function drawConcrete(ctx: CanvasRenderingContext2D, rand: () => number): void {
  // Soft cloudy patches
  for (let i = 0; i < 18; i++) {
    const x = rand() * TILE_PX
    const y = rand() * TILE_PX
    const r = 10 + rand() * 26
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const dark = rand() > 0.5
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  specks(
    ctx,
    rand,
    1600,
    [0.5, 1.1],
    (r) => `rgba(255,255,255,${(0.04 + r * 0.06).toFixed(3)})`,
    (r) => `rgba(0,0,0,${(0.04 + r * 0.07).toFixed(3)})`,
  )
  // Joints around the slab
  ctx.fillStyle = 'rgba(40,40,40,0.35)'
  ctx.fillRect(0, 0, TILE_PX, 1.5)
  ctx.fillRect(0, 0, 1.5, TILE_PX)
}

function drawClay(ctx: CanvasRenderingContext2D, rand: () => number): void {
  specks(
    ctx,
    rand,
    4200,
    [0.6, 1.8],
    (r) => `rgba(255,190,150,${(0.06 + r * 0.12).toFixed(3)})`,
    (r) => `rgba(60,15,5,${(0.08 + r * 0.14).toFixed(3)})`,
  )
  // A few small light stones
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(240,225,210,${(0.15 + rand() * 0.2).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(rand() * TILE_PX, rand() * TILE_PX, 0.6 + rand() * 0.9, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Stadium grass: a larger tile (12 m) so the pattern does not visibly repeat. */
const PRO_TILE_PX = 512
const PRO_TILE_METERS = 12

/**
 * Seamless value noise: random values on a coarse grid that wraps around, smoothly blended.
 * Several layers give soft patches of lighter and darker grass like a real pitch.
 */
function periodicNoise(rand: () => number, cells: number): (x: number, y: number) => number {
  const grid = Array.from({ length: cells * cells }, () => rand())
  const at = (cx: number, cy: number) => grid[(((cy % cells) + cells) % cells) * cells + (((cx % cells) + cells) % cells)]
  const smooth = (t: number) => t * t * (3 - 2 * t)
  return (x, y) => {
    const gx = x * cells
    const gy = y * cells
    const x0 = Math.floor(gx)
    const y0 = Math.floor(gy)
    const tx = smooth(gx - x0)
    const ty = smooth(gy - y0)
    const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx
    const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx
    return top * (1 - ty) + bottom * ty
  }
}

function drawGrassPro(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const size = PRO_TILE_PX
  // 1. Soft patches: three noise layers, drawn as light/dark veil over the base color.
  const layers = [periodicNoise(rand, 3), periodicNoise(rand, 7), periodicNoise(rand, 19)]
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const n = layers[0](u, v) * 0.5 + layers[1](u, v) * 0.32 + layers[2](u, v) * 0.18 - 0.5
      const i = (y * size + x) * 4
      const light = n > 0
      image.data[i] = light ? 235 : 0
      image.data[i + 1] = light ? 255 : 18
      image.data[i + 2] = light ? 200 : 0
      image.data[i + 3] = Math.min(255, Math.abs(n) * 120)
    }
  }
  ctx.putImageData(image, 0, 0)
  // 2. Blades: many short strokes, mostly in one direction (mown), light and dark, two sizes.
  const blade = (count: number, length: [number, number], width: number, alpha: [number, number]) => {
    for (let i = 0; i < count; i++) {
      const x = rand() * size
      const y = rand() * size
      const len = length[0] + rand() * (length[1] - length[0])
      const angle = -Math.PI / 2 + (rand() - 0.5) * 0.9
      const a = alpha[0] + rand() * (alpha[1] - alpha[0])
      const r = rand()
      ctx.strokeStyle = r > 0.55 ? `rgba(230,255,200,${a.toFixed(3)})` : r > 0.1 ? `rgba(0,25,0,${a.toFixed(3)})` : `rgba(120,110,40,${(a * 0.8).toFixed(3)})`
      ctx.lineWidth = width
      // Drawn up to three times (shifted by the tile size) so strokes over an edge continue on the other side.
      for (const dx of [0, x + len > size ? -size : 0]) {
        for (const dy of [0, y - len < 0 ? size : 0]) {
          ctx.beginPath()
          ctx.moveTo(x + dx, y + dy)
          ctx.lineTo(x + dx + Math.cos(angle) * len, y + dy + Math.sin(angle) * len)
          ctx.stroke()
        }
      }
    }
  }
  blade(9000, [2, 5], 0.9, [0.05, 0.13])
  blade(2600, [5, 9], 1.3, [0.04, 0.09])
  // 3. Fine specks of soil and light, very faint.
  specks(
    ctx,
    rand,
    2500,
    [0.6, 1.4],
    (r) => `rgba(255,255,220,${(0.03 + r * 0.05).toFixed(3)})`,
    (r) => `rgba(10,20,0,${(0.05 + r * 0.07).toFixed(3)})`,
    size,
  )
}

/** Paper: one tile of 12 m (squares and ruled lines every 1.5 m, so all paper designs match). */
const PAPER_TILE_PX = 384
const PAPER_TILE_METERS = 12
const PAPER_STEP_PX = PAPER_TILE_PX / 8

interface PaperLook {
  /** Veil colors of the soft patches [r, g, b] and strength 0–1 */
  veil: [number, number, number]
  strength: number
  /** Crumpled creases (0 = none) */
  creases: number
  /** Brown stains (0 = none) */
  stains: number
  /** Fibres and specks */
  fibres: number
  specks: number
  pattern: 'none' | 'grid' | 'ruled'
  /** Line color of the pattern */
  ink: string
}

const PAPER_LOOKS: Record<PaperTexture, PaperLook> = {
  paper: { veil: [120, 90, 50], strength: 0.1, creases: 0, stains: 0, fibres: 500, specks: 500, pattern: 'none', ink: '' },
  paperVintage: { veil: [110, 70, 25], strength: 0.3, creases: 0.2, stains: 0.35, fibres: 900, specks: 1400, pattern: 'none', ink: '' },
  paperGrid: { veil: [120, 95, 55], strength: 0.08, creases: 0, stains: 0, fibres: 400, specks: 400, pattern: 'grid', ink: 'rgba(110,130,140,0.55)' },
  paperRuled: { veil: [130, 100, 45], strength: 0.12, creases: 0, stains: 0, fibres: 400, specks: 400, pattern: 'ruled', ink: 'rgba(105,125,140,0.6)' },
  paperNews: { veil: [95, 90, 80], strength: 0.18, creases: 0.05, stains: 0.15, fibres: 1300, specks: 1800, pattern: 'none', ink: '' },
}

function drawPaper(ctx: CanvasRenderingContext2D, rand: () => number, look: PaperLook): void {
  const size = PAPER_TILE_PX
  const layers = [periodicNoise(rand, 2), periodicNoise(rand, 5), periodicNoise(rand, 13)]
  const creaseNoise = periodicNoise(rand, 4)
  const stainNoise = periodicNoise(rand, 3)
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const n = layers[0](u, v) * 0.45 + layers[1](u, v) * 0.35 + layers[2](u, v) * 0.2
      let alpha = Math.abs(n - 0.5) * 2 * look.strength
      let [r, g, b] = look.veil
      if (look.creases > 0) {
        // thin dark ridges where the noise crosses 0.5: crumpled paper
        const ridge = Math.max(0, 1 - Math.abs(creaseNoise(u, v) - 0.5) * 22)
        alpha += ridge * 0.22 * look.creases
      }
      if (look.stains > 0) {
        const st = stainNoise(u, v)
        if (st > 0.62) {
          alpha += (st - 0.62) * 1.4 * look.stains
          r = 105
          g = 62
          b = 20
        }
      }
      const i = (y * size + x) * 4
      data(image, i, r, g, b, Math.min(255, alpha * 255))
    }
  }
  ctx.putImageData(image, 0, 0)
  // Fibres: short curved hairs in light and dark.
  for (let i = 0; i < look.fibres; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 3 + rand() * 9
    const a = rand() * Math.PI * 2
    ctx.strokeStyle = rand() > 0.5 ? `rgba(255,250,235,${(0.15 + rand() * 0.2).toFixed(3)})` : `rgba(90,60,25,${(0.05 + rand() * 0.1).toFixed(3)})`
    ctx.lineWidth = 0.6
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 3, y + Math.sin(a) * len * 0.5 + (rand() - 0.5) * 3, x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
  specks(
    ctx,
    rand,
    look.specks,
    [0.5, 1.3],
    (r) => `rgba(255,255,245,${(0.08 + r * 0.12).toFixed(3)})`,
    (r) => `rgba(70,45,20,${(0.06 + r * 0.14).toFixed(3)})`,
    size,
  )
  ctx.strokeStyle = look.ink
  ctx.lineWidth = 1.2
  if (look.pattern === 'grid') {
    for (let k = 0; k < 8; k++) {
      const p = k * PAPER_STEP_PX + 0.5
      ctx.beginPath()
      ctx.moveTo(p, 0)
      ctx.lineTo(p, size)
      ctx.moveTo(0, p)
      ctx.lineTo(size, p)
      ctx.stroke()
    }
  } else if (look.pattern === 'ruled') {
    for (let k = 0; k < 8; k++) {
      const p = k * PAPER_STEP_PX + 0.5
      ctx.beginPath()
      ctx.moveTo(0, p)
      ctx.lineTo(size, p)
      ctx.stroke()
    }
  }
}

function data(image: ImageData, i: number, r: number, g: number, b: number, a: number): void {
  image.data[i] = r
  image.data[i + 1] = g
  image.data[i + 2] = b
  image.data[i + 3] = a
}

/** The texture tile and how many meters it covers, or null outside the browser (e.g. in tests). */
export function surfaceTexture(kind: SurfaceTexture): { image: HTMLCanvasElement; meters: number; px: number } | null {
  if (kind === 'grass') {
    const image = grassTextureTile()
    return image ? { image, meters: TEXTURE_TILE_METERS, px: TEXTURE_TILE_PX } : null
  }
  if (kind === 'grassPro') {
    const cachedPro = tiles.get(kind)
    if (cachedPro) return { image: cachedPro, meters: PRO_TILE_METERS, px: PRO_TILE_PX }
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = PRO_TILE_PX
    canvas.height = PRO_TILE_PX
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    drawGrassPro(ctx, random(7505))
    tiles.set(kind, canvas)
    return { image: canvas, meters: PRO_TILE_METERS, px: PRO_TILE_PX }
  }
  if (kind in PAPER_LOOKS) {
    const paperKind = kind as PaperTexture
    const cachedPaper = tiles.get(kind)
    if (cachedPaper) return { image: cachedPaper, meters: PAPER_TILE_METERS, px: PAPER_TILE_PX }
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = PAPER_TILE_PX
    canvas.height = PAPER_TILE_PX
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    drawPaper(ctx, random(7600 + Object.keys(PAPER_LOOKS).indexOf(paperKind)), PAPER_LOOKS[paperKind])
    tiles.set(kind, canvas)
    return { image: canvas, meters: PAPER_TILE_METERS, px: PAPER_TILE_PX }
  }
  const meters = TILE_METERS[kind as keyof typeof TILE_METERS]
  const cached = tiles.get(kind)
  if (cached) return { image: cached, meters, px: TILE_PX }
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = TILE_PX
  canvas.height = TILE_PX
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const seeds = { wood: 7101, asphalt: 7202, concrete: 7303, clay: 7404 }
  const rand = random(seeds[kind as keyof typeof seeds])
  if (kind === 'wood') drawWood(ctx, rand)
  else if (kind === 'asphalt') drawAsphalt(ctx, rand)
  else if (kind === 'concrete') drawConcrete(ctx, rand)
  else drawClay(ctx, rand)
  tiles.set(kind, canvas)
  return { image: canvas, meters, px: TILE_PX }
}
