// Own turf of a drill ("Raseneditor"): colors, mowing pattern and wear chosen freely, or a pattern
// painted cell by cell. Pure logic; drawn by turfImage.ts, edited in components/TurfEditor.tsx.

import { PITCH } from './dimensions'
import { DIAGONAL_ANGLE, DIAMOND_ANGLE, isMowPattern, MOW_PATTERNS, type MowPattern } from './mowPatterns'
import { checkCell, FINE_CHECK_CELL, PITCH_COLORS, resolveLighting, resolveMowing, stripeColor, type MowKind } from './pitchColors'
import type { Mowing, PitchColor, PitchStyle } from './pitchStyle'

export type TurfKind = MowKind | 'painted'

/** Pattern painted by hand: rows of light (1) and dark (0) cells over the whole field */
export interface TurfPaint {
  columns: number
  rows: number
  cells: string
}

/** Picture on the turf: mown into it, painted onto it, or a photo of grass as its structure */
export interface TurfPicture {
  /** Id in Drill.images */
  image: string
  mode: 'mow' | 'paint' | 'grass'
  /** Middle in meters (not for the photo of grass, which covers everything) */
  x: number
  y: number
  /** Width in meters; for the photo of grass: how much of a real lawn it shows */
  size: number
  strength: number
  /** Turned clockwise in steps of 90 degrees (so that it stands upright in portrait) */
  turn?: 90 | 180 | 270
  /** Mown: the light parts of the picture instead of the dark ones */
  invert?: true
  /** Painted: a white background is left out */
  cut?: true
}

export interface OwnTurf {
  pattern: TurfKind
  /** Colors of the light and dark bands (#rrggbb) */
  light: string
  dark: string
  /** Width of a band, ring or check cell in meters */
  band: number
  /** Bands as on UEFA pitches, ending on the lines (only across the big pitch; goes before `band`) */
  uefa?: true
  /** Direction of diagonal bands and diamonds in degrees */
  angle: number
  /** Half the width of the soft edge between two bands in meters */
  soft: number
  /** 1 = exactly the two colors, more = stronger */
  contrast: number
  /** Blades of grass, natural patches and worn places, 0–1 (0.5 = as on the stadium turf) */
  blades: number
  patches: number
  wear: number
  /** Only with the pattern "painted" */
  paint?: TurfPaint
  picture?: TurfPicture
}

export type TurfNumber = 'band' | 'angle' | 'soft' | 'contrast' | 'blades' | 'patches' | 'wear'
export const TURF_LIMITS: Record<TurfNumber, { min: number; max: number; step: number }> = {
  band: { min: 2, max: 15, step: 0.1 },
  angle: { min: 15, max: 75, step: 1 },
  soft: { min: 0, max: 2, step: 0.05 },
  contrast: { min: 0.1, max: 2, step: 0.05 },
  blades: { min: 0, max: 1, step: 0.05 },
  patches: { min: 0, max: 1, step: 0.05 },
  wear: { min: 0, max: 1, step: 0.05 },
}

export const TURF_KINDS: { value: TurfKind; label: string }[] = [
  { value: 'across', label: 'Senkrecht' },
  { value: 'along', label: 'Waagrecht' },
  { value: 'diagonal', label: 'Diagonal' },
  { value: 'check', label: 'Karo' },
  { value: 'diamond', label: 'Rauten' },
  { value: 'circles', label: 'Kreise' },
  { value: 'checkCircle', label: 'Karo + Kreis' },
  { value: 'boxCheck', label: 'Strafraum' },
  { value: 'none', label: 'Ohne' },
  { value: 'painted', label: 'Selbst malen' },
]

/** Cell counts offered for painting */
export const PAINT_GRIDS: { label: string; columns: number; rows: number }[] = [
  { label: 'Grob', columns: 12, rows: 8 },
  { label: 'Mittel', columns: 18, rows: 12 },
  { label: 'Fein', columns: 30, rows: 20 },
]
const MAX_PAINT = { columns: 60, rows: 40 }

const NATURAL = { blades: 0.5, patches: 0.5, wear: 0 }

export const PICTURE_LIMITS = {
  size: { min: 3, max: 105, step: 0.5 },
  photo: { min: 1, max: 30, step: 0.5 },
  strength: { min: 0.1, max: 1, step: 0.05 },
}

/** Ready-made turfs of the editor */
export const TURF_PRESETS: { name: string; turf: OwnTurf }[] = [
  { name: 'Winterreif', turf: { pattern: 'check', light: '#a9c0ac', dark: '#7f9f8a', band: 7.5, angle: 45, soft: 0.9, contrast: 0.8, blades: 0.5, patches: 0.9, wear: 0 } },
  { name: 'Dorfplatz', turf: { pattern: 'across', light: '#86a04b', dark: '#6c8a3d', band: 7.5, angle: 45, soft: 0.9, contrast: 0.7, blades: 0.55, patches: 1, wear: 0.9 } },
  { name: 'Kunstrasen', turf: { pattern: 'across', light: '#3f9440', dark: '#358238', band: 10.5, angle: 45, soft: 0.05, contrast: 1, blades: 0.35, patches: 0.05, wear: 0 } },
]

// --- Turf and the usual pitch style --------------------------------------------------------------

/** The turf that looks like the current design: where the editor starts. */
export function turfFromPitch(pitch: PitchStyle): OwnTurf {
  if (pitch.turf) return pitch.turf
  const scheme = PITCH_COLORS[pitch.color]
  const { kind, count } = resolveMowing(pitch)
  const natural = scheme.texture === 'grassPro'
  const band =
    kind === 'across' ? PITCH.length / count : kind === 'along' ? PITCH.width / count : kind === 'check' ? checkCell(count).length : kind === 'circles' ? 4.6 : kind === 'checkCircle' ? FINE_CHECK_CELL.length : 6
  return {
    pattern: kind,
    light: toHex(stripeColor(pitch.color)),
    dark: scheme.base,
    band: round(band, TURF_LIMITS.band.step),
    ...(natural && (kind === 'across' || kind === 'boxCheck') && (kind === 'boxCheck' || count === 18) ? { uefa: true as const } : {}),
    angle: kind === 'diamond' ? DIAMOND_ANGLE : DIAGONAL_ANGLE,
    soft: 0.35,
    contrast: natural ? 1.5 : 1,
    ...(natural ? NATURAL : { blades: 0, patches: 0, wear: 0 }),
  }
}

/** Designs an own turf may stand for: they give the color of the lines and what older versions show. */
const STAND_INS: PitchColor[] = [
  'grassPro', 'grassProLight', 'grassProDark', 'grassProEmerald', 'grassProOlive', 'grassLightFlat', 'mintGreen',
  'blue', 'navy', 'purple', 'tartan', 'sand', 'grey', 'anthracite', 'black', 'white',
]

export function nearestDesign(turf: Pick<OwnTurf, 'light' | 'dark'>): PitchColor {
  const middle = (a: string, b: string) => rgb(a).map((v, i) => (v + rgb(b)[i]) / 2)
  const own = middle(turf.light, turf.dark)
  let best: PitchColor = 'grassPro'
  let least = Infinity
  for (const color of STAND_INS) {
    const other = middle(PITCH_COLORS[color].base, toHex(stripeColor(color)))
    // Weighted like the eye sees differences
    const d = 2 * (own[0] - other[0]) ** 2 + 4 * (own[1] - other[1]) ** 2 + 3 * (own[2] - other[2]) ** 2
    if (d < least) {
      least = d
      best = color
    }
  }
  return best
}

/**
 * The pitch style with an own turf, or without one. The closest usual design and pattern are saved
 * along with it, so versions of the app that do not know own turfs show something similar.
 */
export function withTurf(pitch: PitchStyle, turf: OwnTurf | undefined): PitchStyle {
  const next = { ...pitch }
  if (!turf) {
    delete next.turf
    return next
  }
  delete next.gradient
  delete next.mowPattern
  const { mowing, mowPattern } = usualMowing(turf)
  // The light stays as it was, whatever design stands in for the colors.
  return { ...next, color: nearestDesign(turf), lighting: resolveLighting(pitch), mowing, ...(mowPattern ? { mowPattern } : {}), turf }
}

function usualMowing({ pattern, band }: OwnTurf): { mowing: Mowing; mowPattern?: MowPattern } {
  if (pattern === 'painted') return { mowing: 'check' }
  if (pattern === 'check') return { mowing: 'check', ...(band < 9 ? { mowPattern: 'checkFine' as const } : {}) }
  if (isMowPattern(pattern)) return { mowing: MOW_PATTERNS.find((p) => p.value === pattern)!.mowing, mowPattern: pattern }
  return { mowing: pattern as Mowing }
}

// --- Painting ------------------------------------------------------------------------------------

/** Cell at a point of the field in meters, or -1 beside it. */
export function paintCellAt(paint: TurfPaint, size: { length: number; width: number }, x: number, y: number): number {
  const c = Math.floor((x / size.length) * paint.columns)
  const r = Math.floor((y / size.width) * paint.rows)
  return c < 0 || r < 0 || c >= paint.columns || r >= paint.rows ? -1 : r * paint.columns + c
}

/** Gives cells a new shade; `mirror` does the same on the other half of the field. */
export function paintCells(paint: TurfPaint, indices: number[], light: boolean, mirror: boolean): TurfPaint {
  const cells = [...paint.cells]
  for (const i of indices) {
    if (i < 0 || i >= cells.length) continue
    cells[i] = light ? '1' : '0'
    if (mirror) {
      const row = Math.floor(i / paint.columns)
      cells[row * paint.columns + (paint.columns - 1 - (i % paint.columns))] = light ? '1' : '0'
    }
  }
  const text = cells.join('')
  return text === paint.cells ? paint : { ...paint, cells: text }
}

/** All cells a straight stroke passes, so that a fast finger leaves no gaps. */
export function paintStroke(paint: TurfPaint, size: { length: number; width: number }, from: { x: number; y: number }, to: { x: number; y: number }): number[] {
  const step = Math.min(size.length / paint.columns, size.width / paint.rows) / 3
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step))
  const found = new Set<number>()
  for (let i = 0; i <= n; i++) found.add(paintCellAt(paint, size, from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n))
  found.delete(-1)
  return [...found]
}

/** A new grid from any function of the field (0–1 along and across), e.g. another pattern or a coarser grid. */
export function paintFrom(columns: number, rows: number, light: (u: number, v: number) => boolean): TurfPaint {
  let cells = ''
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) cells += light((c + 0.5) / columns, (r + 0.5) / rows) ? '1' : '0'
  return { columns, rows, cells }
}

/** The same picture in another grid */
export function resizePaint(paint: TurfPaint, columns: number, rows: number): TurfPaint {
  return paintFrom(columns, rows, (u, v) => paint.cells[Math.floor(v * paint.rows) * paint.columns + Math.floor(u * paint.columns)] === '1')
}

// --- Loading -------------------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i

/** Reads a saved turf; a broken one is left out (then the usual design next to it shows). */
export function parseTurf(value: unknown): OwnTurf | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const v = value as Record<string, unknown>
  if (!TURF_KINDS.some((k) => k.value === v.pattern)) return undefined
  if (typeof v.light !== 'string' || !HEX.test(v.light) || typeof v.dark !== 'string' || !HEX.test(v.dark)) return undefined
  const numbers = {} as Record<TurfNumber, number>
  for (const key of Object.keys(TURF_LIMITS) as TurfNumber[]) {
    const n = v[key]
    if (typeof n !== 'number' || !Number.isFinite(n)) return undefined
    numbers[key] = Math.min(TURF_LIMITS[key].max, Math.max(TURF_LIMITS[key].min, n))
  }
  const paint = v.pattern === 'painted' ? parsePaint(v.paint) : undefined
  if (v.pattern === 'painted' && !paint) return undefined
  const picture = parsePicture(v.picture)
  return {
    pattern: v.pattern as TurfKind,
    light: v.light.toLowerCase(),
    dark: v.dark.toLowerCase(),
    ...numbers,
    ...(v.uefa === true ? { uefa: true as const } : {}),
    ...(paint ? { paint } : {}),
    ...(picture ? { picture } : {}),
  }
}

function parsePicture(value: unknown): TurfPicture | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { image, mode, x, y, size, strength, turn, invert, cut } = value as Record<string, unknown>
  if (typeof image !== 'string' || image === '' || (mode !== 'mow' && mode !== 'paint' && mode !== 'grass')) return undefined
  const numbers = [x, y, size, strength]
  if (!numbers.every((n): n is number => typeof n === 'number' && Number.isFinite(n))) return undefined
  const within = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
  return {
    image,
    mode,
    x: within(numbers[0], -20, 125),
    y: within(numbers[1], -20, 125),
    size: within(numbers[2], PICTURE_LIMITS.photo.min, PICTURE_LIMITS.size.max),
    strength: within(numbers[3], 0, 1),
    ...(turn === 90 || turn === 180 || turn === 270 ? { turn } : {}),
    ...(invert === true ? { invert: true as const } : {}),
    ...(cut === true ? { cut: true as const } : {}),
  }
}

function parsePaint(value: unknown): TurfPaint | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { columns, rows, cells } = value as Record<string, unknown>
  const whole = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 2 && n <= max
  if (!whole(columns, MAX_PAINT.columns) || !whole(rows, MAX_PAINT.rows)) return undefined
  if (typeof cells !== 'string' || cells.length !== columns * rows || !/^[01]+$/.test(cells)) return undefined
  return { columns, rows, cells }
}

// --- Helpers -------------------------------------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** #rrggbb of a color given as #rrggbb or rgb(…) */
export function toHex(color: string): string {
  if (color.startsWith('#')) return color.toLowerCase()
  const parts = (color.match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3)
  return `#${parts.map((p) => Number(p).toString(16).padStart(2, '0')).join('')}`
}

export function round(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(3))
}
