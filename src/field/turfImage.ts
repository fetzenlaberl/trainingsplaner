// Turf drawn as one picture instead of flat stripes: soft edges between the mown bands, blades that
// lie along the mowing direction, and natural patches that never repeat on the pitch.
// Only numbers and colors go in (seeded), so the turf looks the same on screen and in every export.

import { fieldSize, PITCH, type Rect } from './dimensions'
import { patternGeometry, type PatternGeometry } from './mowPatterns'
import type { OwnTurf, TurfKind, TurfPaint } from './ownTurf'
import { turfInk, type TurfInk } from './turfInk'
import { CHECK_CELL, checkCell, checkDarkRows, FINE_CHECK_CELL, PITCH_COLORS, resolveMowing, stripeColor } from './pitchColors'
import type { PitchStyle } from './pitchStyle'

export type Rgb = [number, number, number]

/** Everything the turf picture depends on, apart from its size in pixels. */
export interface TurfLook {
  kind: TurfKind
  /** Edges of the bands (or check cells) along the length and across the width, in meters */
  columns: number[]
  rows: number[]
  /** Center, bands, rings and boxes of the special patterns */
  geometry: PatternGeometry
  /**
   * Colors by the bands that cross: [dark column, light column] in dark rows, then in light rows.
   * Patterns that are mown in one pass only use the first two.
   */
  tones: [Rgb, Rgb, Rgb, Rgb]
  /** Half the width of the soft edge between two bands (meters) */
  soft: number
  /** Real grass (1 = as on the stadium turf); null = plain colors with soft edges */
  grass: { blades: number; patches: number; wear: number; fray: number } | null
  /** Cells of a painted pattern */
  paint?: TurfPaint
  /** Only a white shade over an own color gradient (0–1), instead of opaque colors */
  veil?: number
}

/** Bands of a UEFA pitch per half: four of 5.5 m (the third edge is the penalty area line), then five of 6.1 m. */
const UEFA_HALF = [0, 5.5, 11, 16.5, 22, 28.1, 34.2, 40.3, 46.4, 52.5]
export const UEFA_BANDS = 18

/** Stronger difference between the bands than the two design colors have; blades and patches soften it again. */
const NATURAL_CONTRAST = { check: 1.9, stripes: 1.5 }

function uefaEdges(): number[] {
  return [...UEFA_HALF, ...UEFA_HALF.slice(0, -1).reverse().map((x) => PITCH.length - x)]
}

/** Edges of equal bands that fill the whole length (at least two, so small fields show a pattern too). */
function evenEdges(total: number, size: number): number[] {
  const n = Math.max(2, Math.round(total / size))
  return Array.from({ length: n + 1 }, (_, i) => (total * i) / n)
}

function parseColor(color: string): Rgb {
  if (color.startsWith('#')) {
    const n = Number.parseInt(color.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const parts = color.match(/\d+/g) ?? []
  return [Number(parts[0] ?? 0), Number(parts[1] ?? 0), Number(parts[2] ?? 0)]
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/**
 * How the turf picture of a pitch looks, or null when flat stripes are enough: the stadium turfs are
 * always drawn as a picture, all other designs only with the check and the special patterns.
 */
export function turfLook(pitch: PitchStyle, size: { length: number; width: number }): TurfLook | null {
  if (pitch.turf) return ownLook(pitch.turf, size)
  const scheme = PITCH_COLORS[pitch.color]
  const natural = scheme.texture === 'grassPro' && !pitch.gradient
  const mowing = resolveMowing(pitch)
  const plain = mowing.kind === 'across' || mowing.kind === 'along' || mowing.kind === 'none'
  if (!natural && plain) return null
  // Mown twice, crosswise (four shades), or once (two)
  const crossed = isCrossed(mowing.kind)
  const cells = mowing.kind === 'check' ? checkCell(mowing.count) : mowing.kind === 'checkCircle' ? FINE_CHECK_CELL : null
  // The counts hold for the big pitch; small fields get bands of the same width.
  const across = mowing.kind === 'across' ? mowing.count : UEFA_BANDS
  const columns = cells
    ? evenEdges(size.length, cells.length)
    : across === UEFA_BANDS && size.length === PITCH.length
      ? uefaEdges()
      : evenEdges(size.length, PITCH.length / across)
  const rows = evenEdges(size.width, cells ? cells.width : PITCH.width / (mowing.kind === 'along' ? mowing.count : 9))
  const look = { kind: mowing.kind, columns, rows, geometry: patternGeometry(size), soft: crossed ? 0.55 : 0.35, grass: natural ? STADIUM_GRASS : null }
  if (pitch.gradient) return { ...look, tones: [[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]], veil: 0.08 }
  const base = parseColor(scheme.base)
  const light = parseColor(stripeColor(pitch.color))
  const darkRows = checkDarkRows(pitch.color)
  if (darkRows && crossed) return { ...look, tones: [parseColor(darkRows[0]), parseColor(darkRows[1]), base, light] }
  return { ...look, tones: shades(base, light, crossed, natural ? NATURAL_CONTRAST[crossed ? 'check' : 'stripes'] : 1) }
}

const STADIUM_GRASS = { blades: 1, patches: 1, wear: 0, fray: 1 }

/** Mown twice, crosswise (four shades) */
const isCrossed = (kind: TurfKind) => kind === 'check' || kind === 'diamond' || kind === 'checkCircle' || kind === 'boxCheck'

function shades(dark: Rgb, light: Rgb, crossed: boolean, contrast: number): [Rgb, Rgb, Rgb, Rgb] {
  const tone = (t: number) => mix(dark, light, 0.5 + (t - 0.5) * contrast)
  // A real check comes from mowing twice, crosswise: where both agree the grass is lightest or darkest,
  // elsewhere it lies in between, with the second pass (the rows) a little stronger.
  return crossed ? [tone(-0.06), tone(0.44), tone(0.56), tone(1.06)] : [tone(0), tone(1), tone(0), tone(1)]
}

/** Look of an own turf from the turf editor */
function ownLook(turf: OwnTurf, size: { length: number; width: number }): TurfLook {
  const crossed = isCrossed(turf.pattern)
  const uefa = turf.uefa === true && size.length === PITCH.length && (turf.pattern === 'across' || turf.pattern === 'boxCheck')
  const natural = turf.blades > 0 || turf.patches > 0 || turf.wear > 0
  return {
    kind: turf.pattern,
    columns: uefa ? uefaEdges() : evenEdges(size.length, turf.band),
    // Big check cells are a little shorter across, like in the ready-made check.
    rows: evenEdges(size.width, turf.pattern === 'check' && turf.band >= 9 ? (turf.band * CHECK_CELL.width) / CHECK_CELL.length : turf.band),
    geometry: patternGeometry(size, turf),
    tones: shades(parseColor(turf.dark), parseColor(turf.light), crossed, turf.contrast * (crossed ? NATURAL_CONTRAST.check / NATURAL_CONTRAST.stripes : 1)),
    soft: turf.soft,
    // Hard edges are cut clean, soft ones look frayed.
    // A photo of grass brings its own blades (laid over it in Pitch.tsx).
    grass: natural ? { blades: turf.picture?.mode === 'grass' ? 0 : turf.blades * 2, patches: turf.patches * 2, wear: turf.wear, fray: Math.min(1, turf.soft / 0.35) } : null,
    ...(turf.pattern === 'painted' && turf.paint ? { paint: turf.paint } : {}),
  }
}

// --- Noise ---------------------------------------------------------------------------------------

function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let lattice: Float32Array | null = null
/** Table for the soft patches: 256 cells wide, so at patch sizes it never repeats on a pitch. */
function noiseTable(): Float32Array {
  if (!lattice) {
    const rand = random(4711)
    lattice = Float32Array.from({ length: 65536 }, rand)
  }
  return lattice
}

function noise(table: Float32Array, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  let tx = x - x0
  let ty = y - y0
  tx *= tx * (3 - 2 * tx)
  ty *= ty * (3 - 2 * ty)
  const top = (y0 & 255) << 8
  const bottom = ((y0 + 1) & 255) << 8
  const left = x0 & 255
  const right = (x0 + 1) & 255
  const a = table[top | left] + (table[top | right] - table[top | left]) * tx
  const b = table[bottom | left] + (table[bottom | right] - table[bottom | left]) * tx
  return a + (b - a) * ty
}

const BLADE_N = 1024
/** Samples per meter along and across the blades */
const BLADE_ALONG = 9
const BLADE_ACROSS = 14
let bladeTable: Float32Array | null = null
/** Grain that is drawn out in one direction, like blades combed by the roller; repeats seamlessly. */
function blades(): Float32Array {
  if (bladeTable) return bladeTable
  const rand = random(99)
  const raw = Float32Array.from({ length: BLADE_N * BLADE_N }, () => rand() - 0.5)
  const out = new Float32Array(raw.length)
  for (const [length, weight] of [[2, 0.75], [7, 1], [24, 0.45]]) {
    const gain = weight / Math.sqrt(length)
    for (let y = 0; y < BLADE_N; y++) {
      const row = y * BLADE_N
      let sum = 0
      for (let i = 0; i < length; i++) sum += raw[row + i]
      for (let x = 0; x < BLADE_N; x++) {
        out[row + x] += sum * gain
        sum += raw[row + ((x + length) & (BLADE_N - 1))] - raw[row + x]
      }
    }
  }
  bladeTable = out
  return out
}

// --- Drawing -------------------------------------------------------------------------------------

/** Band at each position: its number and how far the roller's light or dark side counts (−1 … 1, 0 on the edge). */
function bandAt(edges: number[], v: number, soft: number): { index: number; value: number } {
  const last = edges.length - 1
  const total = edges[last]
  // Beyond the pitch the pattern continues with the width of the outermost band.
  const margin = edges[1] - edges[0]
  let index: number
  let from: number
  let to: number
  if (v < 0) {
    index = Math.floor(v / margin)
    from = index * margin
    to = from + margin
  } else if (v >= total) {
    const k = Math.floor((v - total) / margin)
    index = last + k
    from = total + k * margin
    to = from + margin
  } else {
    index = 0
    while (v >= edges[index + 1]) index++
    from = edges[index]
    to = edges[index + 1]
  }
  const d = Math.min(v - from, to - v)
  const t = d < soft ? d / soft : 1
  const s = t * (1.5 - 0.5 * t * t)
  return { index, value: index & 1 ? -s : s }
}

/** Bands sampled finely once, so that every pixel only looks them up. */
const STEP = 0.02
class BandTable {
  private readonly values: Float32Array
  private readonly indices: Int16Array
  private readonly start: number
  constructor(edges: number[], from: number, to: number, soft: number) {
    this.start = from - 1
    const n = Math.ceil((to - from + 2) / STEP) + 2
    this.values = new Float32Array(n)
    this.indices = new Int16Array(n)
    for (let i = 0; i < n; i++) {
      const band = bandAt(edges, this.start + i * STEP, soft)
      this.values[i] = 0.5 + band.value / 2
      this.indices[i] = band.index
    }
  }
  /** 0 = darkest … 1 = lightest */
  value(v: number): number {
    return this.values[Math.round((v - this.start) / STEP)]
  }
  index(v: number): number {
    return this.indices[Math.round((v - this.start) / STEP)]
  }
}

/** How the grass was mown at one point. */
interface Mown {
  /** First and second pass, 0 = dark … 1 = light (`second` only when mown twice) */
  first: number
  second: number
  /** Position along and across the last pass, and the number of its band (each has its own blades) */
  u: number
  v: number
  band: number
}

/** Stripes inside a pattern with four shades: both passes agree, but a little calmer. */
const agreed = (value: number) => 0.5 + (value - 0.5) * 0.78

/** The pattern as a function of the place in meters; it fills in the given object. */
function mowing(look: TurfLook, area: Rect, soft: number): (x: number, y: number, out: Mown) => void {
  const { center, band, ring, rings, angles, box } = look.geometry
  const [cx, cy] = center
  const reach = Math.hypot(Math.max(cx - area.x, area.x + area.width - cx), Math.max(cy - area.y, area.y + area.height - cy)) + 1
  const columns = new BandTable(look.columns, area.x, area.x + area.width, soft)
  const rows = new BandTable(look.rows, area.y, area.y + area.height, soft)
  const once = (out: Mown, value: number, u: number, v: number, index: number) => {
    out.first = value
    out.second = value
    out.u = u
    out.v = v
    out.band = index
  }
  const check = (x: number, y: number, out: Mown) => {
    once(out, columns.value(x), x, y, rows.index(y))
    out.second = rows.value(y)
  }
  switch (look.kind) {
    case 'across':
      return (x, y, out) => once(out, columns.value(x), y, x, columns.index(x))
    case 'along':
      return (x, y, out) => once(out, rows.value(y), x, y, rows.index(y))
    case 'none':
      return (x, y, out) => once(out, 0.5, x, y, 0)
    case 'check':
      return check
    case 'diagonal':
    case 'diamond': {
      // A light band runs through the centre spot.
      const bands = new BandTable([0, band], -reach + band / 2, reach + band / 2, soft)
      const angle = (angles[look.kind] * Math.PI) / 180
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      return (x, y, out) => {
        const dx = x - cx
        const dy = y - cy
        const a = dx * cos + dy * sin + band / 2
        if (look.kind === 'diagonal') return once(out, bands.value(a), dy * cos - dx * sin, a, bands.index(a))
        const b = dx * cos - dy * sin + band / 2
        once(out, bands.value(a), dy * cos + dx * sin, b, bands.index(b))
        out.second = bands.value(b)
      }
    }
    case 'circles': {
      const circles = new BandTable([0, ring], 0, reach, soft)
      return (x, y, out) => {
        const r = Math.hypot(x - cx, y - cy)
        // Inside the first ring there is no edge at the very centre.
        once(out, r < ring / 2 ? 1 : circles.value(r), Math.atan2(y - cy, x - cx) * Math.max(r, 1), r, circles.index(r))
      }
    }
    case 'checkCircle': {
      const circles = new BandTable([0, ...rings], 0, reach, soft)
      const outer = rings[3]
      return (x, y, out) => {
        const r = Math.hypot(x - cx, y - cy)
        check(x, y, out)
        if (r > outer + soft) return
        // The outermost ring runs softly into the check around it.
        const mixed = Math.min(1, Math.max(0, (r - outer + soft) / (2 * soft)))
        const ring = agreed(r < rings[0] / 2 ? 1 : r > (rings[2] + outer) / 2 ? 0 : circles.value(r))
        const { first, second } = out
        if (r < outer) once(out, ring, Math.atan2(y - cy, x - cx) * Math.max(r, 1), r, circles.index(r))
        out.first = ring + (first - ring) * mixed
        out.second = ring + (second - ring) * mixed
      }
    }
    case 'boxCheck': {
      const [cellX, cellY] = box.cell
      const length = 2 * cx
      const inX = new BandTable([0, cellX], 0, box.depth, Math.min(soft, cellX / 4))
      const inY = new BandTable([0, cellY], 0, 2 * box.half, Math.min(soft, cellY / 4))
      return (x, y, out) => {
        const depth = x < cx ? x : length - x
        const side = y - cy + box.half
        if (depth > 0 && depth < box.depth && side > 0 && side < 2 * box.half) {
          once(out, inX.value(depth), x, y, inY.index(side))
          out.second = inY.value(side)
        } else once(out, agreed(columns.value(x)), y, x, columns.index(x))
      }
    }
    case 'painted': {
      const paint = look.paint
      if (!paint) return (x, y, out) => once(out, 0.5, x, y, 0)
      const cellW = (2 * cx) / paint.columns
      const cellH = (2 * cy) / paint.rows
      // The cells at the edge continue beyond the field.
      const at = (c: number, r: number) =>
        paint.cells.charCodeAt(Math.min(paint.rows - 1, Math.max(0, r)) * paint.columns + Math.min(paint.columns - 1, Math.max(0, c))) - 48
      // Share of the neighbour in the soft edge: a half on the edge itself, nothing further inside
      const share = (d: number, half: number) => (d < half ? 0.5 - d / half / 2 : 0)
      const sx = Math.min(soft, cellW / 2)
      const sy = Math.min(soft, cellH / 2)
      return (x, y, out) => {
        const c = Math.floor(x / cellW)
        const r = Math.floor(y / cellH)
        const fx = x - c * cellW
        const fy = y - r * cellH
        const left = fx < cellW / 2
        const up = fy < cellH / 2
        const mx = share(left ? fx : cellW - fx, sx)
        const my = share(up ? fy : cellH - fy, sy)
        const nc = left ? c - 1 : c + 1
        const nr = up ? r - 1 : r + 1
        const value = (at(c, r) * (1 - mx) + at(nc, r) * mx) * (1 - my) + (at(c, nr) * (1 - mx) + at(nc, nr) * mx) * my
        // Light and dark cells are mown in different directions.
        if (value > 0.5) once(out, value, x, y, r)
        else once(out, value, y, x, c)
      }
    }
  }
}

/** Trodden, dry grass with some earth */
const WORN: Rgb = [112, 109, 62]

/** How worn the grass is at a place (0–1): goal mouths, penalty spots, centre spot and along the touchlines. */
function wornPlaces({ center, box }: PatternGeometry): (x: number, y: number) => number {
  const [cx, cy] = center
  // Sizes for the big pitch, smaller fields wear on smaller places
  const k = Math.min(1, cy / 34)
  const spot = (dx: number, dy: number, radius: number) => Math.exp(-(dx * dx + dy * dy) / (radius * radius * k * k))
  return (x, y) => {
    const goal = x < cx ? x : 2 * cx - x
    const dy = y - cy
    const line = (d: number) => Math.exp(-((d / (0.8 * k)) ** 2))
    return (
      spot(goal * 1.2, dy * 0.8, 4.2) * 1.15 +
      spot(goal - box.depth * (2 / 3), dy, 1.1) * 0.9 +
      spot(x - cx, dy, 2.6) * 0.6 +
      spot((goal - box.depth / 2) * 0.55, dy * 0.42, 5) * 0.45 +
      // The assistants run along one half of each side.
      (x > cx ? line(y + 1) : line(y - 2 * cy - 1)) * 0.55
    )
  }
}

/** Calculates the turf of an area (in meters) as RGBA pixels. */
export function renderTurf(look: TurfLook, area: Rect, width: number, height: number, ink: TurfInk | null = null): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4)
  const perMeter = width / area.width
  // Never finer than the pixels, otherwise the edges would flicker.
  const pattern = mowing(look, area, Math.max(look.soft, 0.6 / perMeter))
  const table = noiseTable()
  const { grass } = look
  const grain = grass ? blades() : null
  const wear = grass && grass.wear > 0 ? wornPlaces(look.geometry) : null
  // Close up the fine blades of the texture on top do the work, in small previews grain would only flicker.
  const fine = perMeter < 9 ? perMeter / 9 : 9 / perMeter
  const [t0, t1, t2, t3] = look.tones
  const crossed = isCrossed(look.kind)
  const mask = BLADE_N - 1
  const at: Mown = { first: 0, second: 0, u: 0, v: 0, band: 0 }
  const mown = ink && 'mown' in ink ? ink.mown : null
  const painted = ink && 'painted' in ink ? ink.painted : null
  for (let py = 0, o = 0; py < height; py++) {
    const y = area.y + ((py + 0.5) / height) * area.height
    for (let px = 0; px < width; px++, o += 4) {
      const x = area.x + ((px + 0.5) / width) * area.width
      // Frayed edges: a slow wave (the mower's path) and small teeth (the blades)
      const fray = grass && grass.fray > 0 ? ((noise(table, x * 0.35, y * 0.35) - 0.5) * 0.14 + (noise(table, x * 5, y * 5) - 0.5) * 0.28) * grass.fray : 0
      pattern(x + fray, y + fray, at)
      let c = at.first
      let r = crossed ? at.second : 0
      if (mown) {
        // Mown the other way: light becomes dark; grass without bands simply gets darker.
        const m = mown[o / 4]
        if (look.kind === 'none') c -= m / 2
        else {
          c += (1 - 2 * c) * m
          if (crossed) r += (1 - 2 * r) * m
        }
      }
      const w0 = (1 - c) * (1 - r)
      const w1 = c * (1 - r)
      const w2 = (1 - c) * r
      const w3 = c * r
      if (look.veil !== undefined) {
        out[o] = out[o + 1] = out[o + 2] = 255
        out[o + 3] = 255 * look.veil * (crossed ? c * 0.45 + r * 0.55 : c)
        continue
      }
      let red = t0[0] * w0 + t1[0] * w1 + t2[0] * w2 + t3[0] * w3
      let green = t0[1] * w0 + t1[1] * w1 + t2[1] * w2 + t3[1] * w3
      let blue = t0[2] * w0 + t1[2] * w1 + t2[2] * w2 + t3[2] * w3
      // Paint covers the color of the grass, its blades still show through a little.
      const cover = painted ? painted[o + 3] / 255 : 0
      if (painted && cover > 0) {
        red += (painted[o] - red) * cover
        green += (painted[o + 1] - green) * cover
        blue += (painted[o + 2] - blue) * cover
      }
      if (grass && grain) {
        // Along the band (u) and across it (v); each band has its own blades.
        const { u, v } = at
        let g = grain[(((v * BLADE_ACROSS) & mask) << 10) | (((u + at.band * 11.7) * BLADE_ALONG) & mask)]
        // Mown twice: a little of the first pass still shows through.
        if (crossed) g = g * 0.7 + 0.25 * grain[(((u * BLADE_ACROSS) & mask) << 10) | ((v * BLADE_ALONG) & mask)]
        const light = crossed ? (c + r) / 2 : c
        let f = 1 + g * 0.165 * fine * (1.18 - 0.36 * light) * grass.blades
        // Faint tracks of the mower, about one meter wide
        if (look.kind !== 'none' && look.kind !== 'painted' && grass.blades > 0) {
          const track = v / 1.02
          const off = Math.abs(track - Math.round(track))
          if (off < 0.16) f -= (1 - off / 0.16) * 0.026 * fine
          f += ((Math.floor(track) & 1) - 0.5) * 0.01
        }
        const large = noise(table, x / 13 + 40, y / 13 + 9) - 0.5
        const medium = noise(table, x / 4.1 + 7, y / 4.1 + 80) - 0.5
        const small = noise(table, x / 1.1, y / 1.1 + 30) - 0.5
        f *= 1 + (large * 0.09 + medium * 0.07 + small * 0.04) * grass.patches
        // Drier patches are a little more yellow.
        f = 1 + (f - 1) * (1 - cover * 0.35)
        const dry = (large + medium) * 6 * grass.patches * (1 - cover)
        red += dry
        blue -= dry / 2
        if (wear) {
          const place = wear(x, y)
          // Ragged edges: the noise counts most where the wear is about half
          const a = Math.min(1, Math.max(0, (place + (medium + small * 1.6) * 0.55 * Math.min(1, place * 3) + Math.max(0, large + small) * 0.12) * grass.wear))
          red += (WORN[0] - red) * a
          green += (WORN[1] - green) * a
          blue += (WORN[2] - blue) * a
        }
        red *= f
        green *= f
        blue *= f
      }
      out[o] = red
      out[o + 1] = green
      out[o + 2] = blue
      out[o + 3] = 255
    }
  }
  return out
}

/** Whether the grass is light at a place (0–1 along and across the field): start for painting an own pattern. */
export function isLightAt(look: TurfLook, size: { length: number; width: number }): (u: number, v: number) => boolean {
  const pattern = mowing(look, { x: 0, y: 0, width: size.length, height: size.width }, 0.05)
  const at: Mown = { first: 0, second: 0, u: 0, v: 0, band: 0 }
  return (u, v) => {
    pattern(u * size.length, v * size.width, at)
    // Mown twice: cells instead of only the rows
    return isCrossed(look.kind) ? at.first > 0.5 === at.second > 0.5 : at.first > 0.5
  }
}

// --- Pictures for the pitch ----------------------------------------------------------------------

/** Pixels per meter: fine enough for the screen, few enough for a tablet. Small previews need less. */
export function turfResolution(area: Rect, scale: number, draft = false): number {
  // While a slider is moved a coarser picture keeps up better.
  const most = Math.min(16, Math.sqrt((draft ? 250_000 : 900_000) / (area.width * area.height)))
  return scale < 5 ? Math.min(5, most) : most
}

/** Two drills may use the same id for different pictures, so every loaded one gets a number of its own. */
const numbers = new WeakMap<HTMLImageElement, number>()
let lastNumber = 0
function pictureNumber(img: HTMLImageElement): number {
  let n = numbers.get(img)
  if (n === undefined) numbers.set(img, (n = ++lastNumber))
  return n
}

const MAX_PICTURES = 8
const pictures = new Map<string, HTMLCanvasElement>()

/** The turf picture for the visible area, or null outside the browser and for designs without one. */
export function turfPicture(
  pitch: PitchStyle,
  size: { length: number; width: number },
  area: Rect,
  scale: number,
  draft = false,
  /** The loaded picture of an own turf */
  img?: HTMLImageElement,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const look = turfLook(pitch, size)
  if (!look) return null
  const perMeter = turfResolution(area, scale, draft)
  const width = Math.max(1, Math.round(area.width * perMeter))
  const height = Math.max(1, Math.round(area.height * perMeter))
  const picture = img && pitch.turf?.picture
  const key = JSON.stringify([look, area.x, area.y, area.width, area.height, width, picture ? [picture, pictureNumber(img)] : null])
  const known = pictures.get(key)
  if (known) {
    // Used again: last to be dropped
    pictures.delete(key)
    pictures.set(key, known)
    return known
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.putImageData(new ImageData(renderTurf(look, area, width, height, picture ? turfInk(picture, img, area, width, height) : null), width, height), 0, 0)
  pictures.set(key, canvas)
  if (pictures.size > MAX_PICTURES) pictures.delete(pictures.keys().next().value!)
  return canvas
}

const PREVIEW_WIDTH = 168

/** Small picture (data URL) of an own turf on the big pitch, or null outside the browser. */
export function turfPreview(pitch: PitchStyle, img?: HTMLImageElement): string | null {
  if (typeof document === 'undefined') return null
  const size = fieldSize('full')
  const look = turfLook(pitch, size)
  if (!look) return null
  // Drawn twice as big and scaled down, so that blades do not turn into noise.
  const large = document.createElement('canvas')
  const small = document.createElement('canvas')
  small.width = PREVIEW_WIDTH
  small.height = Math.round((PREVIEW_WIDTH * size.width) / size.length)
  large.width = small.width * 2
  large.height = small.height * 2
  const [from, to] = [large.getContext('2d'), small.getContext('2d')]
  if (!from || !to) return null
  const area = { x: 0, y: 0, width: size.length, height: size.width }
  const picture = img && pitch.turf?.picture
  const ink = picture ? turfInk(picture, img, area, large.width, large.height) : null
  from.putImageData(new ImageData(renderTurf(look, area, large.width, large.height, ink), large.width, large.height), 0, 0)
  to.drawImage(large, 0, 0, small.width, small.height)
  return small.toDataURL('image/jpeg', 0.85)
}
