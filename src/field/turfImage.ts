// Turf drawn as one picture instead of flat stripes: soft edges between the mown bands, blades that
// lie along the mowing direction, and natural patches that never repeat on the pitch.
// Only numbers and colors go in (seeded), so the turf looks the same on screen and in every export.

import { PITCH, type Rect } from './dimensions'
import { CHECK_CELL, checkDarkRows, PITCH_COLORS, resolveMowing, stripeColor } from './pitchColors'
import type { PitchStyle } from './pitchStyle'

export type Rgb = [number, number, number]

/** Everything the turf picture depends on, apart from its size in pixels. */
export interface TurfLook {
  kind: 'across' | 'along' | 'check' | 'none'
  /** Edges of the bands along the length and across the width, in meters */
  columns: number[]
  rows: number[]
  /**
   * Colors by the bands that cross: [dark column, light column] in dark rows, then in light rows.
   * Stripes only use the direction they run in.
   */
  tones: [Rgb, Rgb, Rgb, Rgb]
  /** Half the width of the soft edge between two bands (meters) */
  soft: number
  /** Real grass: blades, patches, mower tracks and frayed edges; false = plain colors with soft edges */
  natural: boolean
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
 * always drawn as a picture, all other designs only with the check pattern (soft edges).
 */
export function turfLook(pitch: PitchStyle, size: { length: number; width: number }): TurfLook | null {
  const scheme = PITCH_COLORS[pitch.color]
  const natural = scheme.texture === 'grassPro' && !pitch.gradient
  const mowing = resolveMowing(pitch)
  if (!natural && mowing.kind !== 'check') return null
  // The counts hold for the big pitch; small fields get bands of the same width.
  const columns =
    mowing.kind === 'check'
      ? evenEdges(size.length, CHECK_CELL.length)
      : mowing.kind === 'across' && mowing.count === UEFA_BANDS && size.length === PITCH.length
        ? uefaEdges()
        : evenEdges(size.length, PITCH.length / (mowing.kind === 'across' ? mowing.count : UEFA_BANDS))
  const rows = evenEdges(size.width, mowing.kind === 'check' ? CHECK_CELL.width : PITCH.width / (mowing.kind === 'along' ? mowing.count : 9))
  const look = { kind: mowing.kind, columns, rows, soft: mowing.kind === 'check' ? 0.55 : 0.35, natural }
  if (pitch.gradient) return { ...look, tones: [[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]], veil: 0.08 }
  const base = parseColor(scheme.base)
  const light = parseColor(stripeColor(pitch.color))
  const darkRows = checkDarkRows(pitch.color)
  if (darkRows && mowing.kind === 'check') return { ...look, tones: [parseColor(darkRows[0]), parseColor(darkRows[1]), base, light] }
  const spread = natural ? NATURAL_CONTRAST[mowing.kind === 'check' ? 'check' : 'stripes'] : 1
  const tone = (t: number) => mix(base, light, 0.5 + (t - 0.5) * spread)
  // A real check comes from mowing twice, crosswise: where both agree the grass is lightest or darkest,
  // elsewhere it lies in between, with the second pass (the rows) a little stronger.
  return { ...look, tones: mowing.kind === 'check' ? [tone(-0.06), tone(0.44), tone(0.56), tone(1.06)] : [tone(0), tone(1), tone(0), tone(1)] }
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
function bandTable(edges: number[], from: number, to: number, soft: number): { value: Float32Array; index: Int16Array; start: number } {
  const start = from - 1
  const n = Math.ceil((to - from + 2) / STEP) + 2
  const value = new Float32Array(n)
  const index = new Int16Array(n)
  for (let i = 0; i < n; i++) {
    const band = bandAt(edges, start + i * STEP, soft)
    value[i] = band.value
    index[i] = band.index
  }
  return { value, index, start }
}

/** Calculates the turf of an area (in meters) as RGBA pixels. */
export function renderTurf(look: TurfLook, area: Rect, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4)
  const perMeter = width / area.width
  // Never finer than the pixels, otherwise the edges would flicker.
  const soft = Math.max(look.soft, 0.6 / perMeter)
  const cols = bandTable(look.columns, area.x, area.x + area.width, soft)
  const rows = bandTable(look.rows, area.y, area.y + area.height, soft)
  const table = noiseTable()
  const grain = look.natural ? blades() : null
  // Close up the fine blades of the texture on top do the work, in small previews grain would only flicker.
  const fine = perMeter < 9 ? perMeter / 9 : 9 / perMeter
  const [t0, t1, t2, t3] = look.tones
  const { kind } = look
  const mask = BLADE_N - 1
  for (let py = 0, o = 0; py < height; py++) {
    const y = area.y + ((py + 0.5) / height) * area.height
    for (let px = 0; px < width; px++, o += 4) {
      const x = area.x + ((px + 0.5) / width) * area.width
      // Frayed edges: a slow wave (the mower's path) and small teeth (the blades)
      const fray = grain ? (noise(table, x * 0.35, y * 0.35) - 0.5) * 0.14 + (noise(table, x * 5, y * 5) - 0.5) * 0.28 : 0
      const ci = Math.round((x + fray - cols.start) / STEP)
      const ri = Math.round((y + fray - rows.start) / STEP)
      const c = kind === 'across' || kind === 'check' ? 0.5 + cols.value[ci] / 2 : kind === 'none' ? 0.5 : 0.5 + rows.value[ri] / 2
      const r = kind === 'check' ? 0.5 + rows.value[ri] / 2 : 0
      const w0 = (1 - c) * (1 - r)
      const w1 = c * (1 - r)
      const w2 = (1 - c) * r
      const w3 = c * r
      if (look.veil !== undefined) {
        out[o] = out[o + 1] = out[o + 2] = 255
        out[o + 3] = 255 * look.veil * (c * 0.45 + r * 0.55)
        continue
      }
      let red = t0[0] * w0 + t1[0] * w1 + t2[0] * w2 + t3[0] * w3
      let green = t0[1] * w0 + t1[1] * w1 + t2[1] * w2 + t3[1] * w3
      let blue = t0[2] * w0 + t1[2] * w1 + t2[2] * w2 + t3[2] * w3
      if (grain) {
        // Along the band (u) and across it (v); each band has its own blades.
        const across = kind === 'across'
        const u = across ? y : x
        const v = across ? x : y
        const band = across ? cols.index[ci] : rows.index[ri]
        let g = grain[(((v * BLADE_ACROSS) & mask) << 10) | (((u + band * 11.7) * BLADE_ALONG) & mask)]
        if (kind === 'check') g = g * 0.7 + 0.25 * grain[(((x * BLADE_ACROSS) & mask) << 10) | (((y + cols.index[ci] * 7.3) * BLADE_ALONG) & mask)]
        const light = kind === 'check' ? (c + r) / 2 : c
        let f = 1 + g * 0.165 * fine * (1.18 - 0.36 * light)
        // Faint tracks of the mower, about one meter wide
        if (kind !== 'none') {
          const track = v / 1.02
          const off = Math.abs(track - Math.round(track))
          if (off < 0.16) f -= (1 - off / 0.16) * 0.026 * fine
          f += ((Math.floor(track) & 1) - 0.5) * 0.01
        }
        const large = noise(table, x / 13 + 40, y / 13 + 9) - 0.5
        const medium = noise(table, x / 4.1 + 7, y / 4.1 + 80) - 0.5
        const small = noise(table, x / 1.1, y / 1.1 + 30) - 0.5
        f *= 1 + large * 0.09 + medium * 0.07 + small * 0.04
        // Drier patches are a little more yellow.
        const dry = (large + medium) * 6
        red = (red + dry) * f
        green *= f
        blue = (blue - dry / 2) * f
      }
      out[o] = red
      out[o + 1] = green
      out[o + 2] = blue
      out[o + 3] = 255
    }
  }
  return out
}

// --- Pictures for the pitch ----------------------------------------------------------------------

/** Pixels per meter: fine enough for the screen, few enough for a tablet. Small previews need less. */
export function turfResolution(area: Rect, scale: number): number {
  const most = Math.min(16, Math.sqrt(900_000 / (area.width * area.height)))
  return scale < 5 ? Math.min(5, most) : most
}

const MAX_PICTURES = 8
const pictures = new Map<string, HTMLCanvasElement>()

/** The turf picture for the visible area, or null outside the browser and for designs without one. */
export function turfPicture(pitch: PitchStyle, size: { length: number; width: number }, area: Rect, scale: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const look = turfLook(pitch, size)
  if (!look) return null
  const perMeter = turfResolution(area, scale)
  const width = Math.max(1, Math.round(area.width * perMeter))
  const height = Math.max(1, Math.round(area.height * perMeter))
  const key = JSON.stringify([look, area.x, area.y, area.width, area.height, width])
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
  ctx.putImageData(new ImageData(renderTurf(look, area, width, height), width, height), 0, 0)
  pictures.set(key, canvas)
  if (pictures.size > MAX_PICTURES) pictures.delete(pictures.keys().next().value!)
  return canvas
}
