// Surroundings of the pitch: a dark running track or advertising boards with own text and
// crest in the run-off around the playing area. Pure geometry (meters); drawn in Pitch.tsx.

import type { Rect } from './dimensions'
import { parseStadium } from './stadium'
import { parseArena, type ArenaColors } from './arena'

/** 'arena' = football stadium with stands all round (src/field/arena.ts, version 81). */
export type SurroundKind = 'track' | 'boards' | 'stadium' | 'arena'

export interface PitchSurround {
  kind: SurroundKind
  /** Text on the boards (only with boards) */
  text?: string
  /** Crest on the boards: picture id in Drill.images */
  crest?: string
  /** Stadium only: lanes of the track (missing = 8), false = no track / no stand (missing = with) */
  lanes?: number
  track?: false
  stand?: false
  board?: false
  /** Color of the board text (#rrggbb, missing = white) */
  textColor?: string
  /** Boards only: the board ring has rounded corners */
  rounded?: true
  /** Stadium only: the two colors of the stand (missing = blue and yellow) */
  colors?: [string, string]
  /** Football stadium only: seats, stairs, roof and boards (missing = "Klassisch") */
  arenaColors?: ArenaColors
}

export const MAX_SURROUND_TEXT = 40
/** Standard text on new boards */
export const DEFAULT_BOARD_TEXT = 'Fetzenlaberl.com'
export const DEFAULT_BOARD_TEXT_COLOR = '#f8fafc'
export const BOARD_TEXT_COLORS = ['#f8fafc', '#a3e635', '#facc15', '#38bdf8', '#f87171']

export const SURROUND_OPTIONS: { value: SurroundKind | null; label: string }[] = [
  { value: null, label: 'Keine' },
  { value: 'track', label: 'Laufbahn' },
  { value: 'boards', label: 'Bande' },
  { value: 'stadium', label: 'Stadion' },
  { value: 'arena', label: 'Fußballstadion' },
]

/** Colors of the track and the boards. */
export const TRACK_COLOR = '#2f343c'
export const BOARD_COLOR = '#0b1220'

/** Grass between the outer lines and the track (meters, smaller in a narrow run-off). */
export function surroundGap(viewport: Rect, size: { length: number; width: number }): number {
  const runoff = Math.min(-viewport.x, -viewport.y, viewport.x + viewport.width - size.length, viewport.y + viewport.height - size.width)
  const room = Number.isFinite(runoff) && runoff > 0 ? runoff : 4
  return Math.min(1.5, room * 0.3)
}

/** The track: everything in the view farther than `gap` from the playing area, as up to 4 rectangles. */
export function trackBands(viewport: Rect, size: { length: number; width: number }, gap: number): Rect[] {
  const inner = { x0: -gap, y0: -gap, x1: size.length + gap, y1: size.width + gap }
  const v = { x0: viewport.x, y0: viewport.y, x1: viewport.x + viewport.width, y1: viewport.y + viewport.height }
  const bands: Rect[] = []
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const a = { x0: Math.max(x0, v.x0), y0: Math.max(y0, v.y0), x1: Math.min(x1, v.x1), y1: Math.min(y1, v.y1) }
    if (a.x1 - a.x0 > 1e-6 && a.y1 - a.y0 > 1e-6) bands.push({ x: a.x0, y: a.y0, width: a.x1 - a.x0, height: a.y1 - a.y0 })
  }
  add(v.x0, v.y0, v.x1, inner.y0) // top
  add(v.x0, inner.y1, v.x1, v.y1) // bottom
  add(v.x0, inner.y0, inner.x0, inner.y1) // left
  add(inner.x1, inner.y0, v.x1, inner.y1) // right
  return bands
}

/** One strip of boards along a side, with the spots of its labels. */
export interface BoardStrip {
  rect: Rect
  /** Rotation of the labels in degrees (along the strip; top and bottom 0, left 90, right −90) */
  rotation: number
  /** Centers of the labels along the strip */
  slots: { x: number; y: number }[]
}

/**
 * Boards along the four sides, `depth` meters deep, `gap` away from the outer lines; only the
 * sides that lie fully in the view. `slot` = length of one label (text and crest) in meters.
 */
export function boardStrips(viewport: Rect, size: { length: number; width: number }, gap: number, depth: number, slot: number): BoardStrip[] {
  const v = { x0: viewport.x, y0: viewport.y, x1: viewport.x + viewport.width, y1: viewport.y + viewport.height }
  const strips: BoardStrip[] = []
  const slotsAlong = (from: number, to: number, fixed: number, horizontal: boolean, skip?: { from: number; to: number }): { x: number; y: number }[] => {
    // Nothing behind the goal: two runs, one on each side of it.
    if (skip && skip.from > from && skip.to < to) {
      return [...slotsAlong(from, skip.from, fixed, horizontal), ...slotsAlong(skip.to, to, fixed, horizontal)]
    }
    const length = to - from
    if (length < slot * 0.6) return []
    const count = Math.max(1, Math.floor(length / slot))
    const step = length / count
    return Array.from({ length: count }, (_, i) => {
      const along = from + step * (i + 0.5)
      return horizontal ? { x: along, y: fixed } : { x: fixed, y: along }
    })
  }
  const x0 = Math.max(v.x0, -gap - depth)
  const x1 = Math.min(v.x1, size.length + gap + depth)
  const y0 = Math.max(v.y0, -gap - depth)
  const y1 = Math.min(v.y1, size.width + gap + depth)
  // Top and bottom (along the touchlines)
  if (-gap - depth >= v.y0 - 1e-6) {
    const y = -gap - depth
    strips.push({ rect: { x: x0, y, width: x1 - x0, height: depth }, rotation: 0, slots: slotsAlong(x0, x1, y + depth / 2, true) })
  }
  if (size.width + gap + depth <= v.y1 + 1e-6) {
    const y = size.width + gap
    strips.push({ rect: { x: x0, y, width: x1 - x0, height: depth }, rotation: 0, slots: slotsAlong(x0, x1, y + depth / 2, true) })
  }
  // Left and right (behind the goals), between the top and bottom strips
  const goal = { from: size.width / 2 - 6, to: size.width / 2 + 6 }
  const sideFrom = Math.max(y0, -gap)
  const sideTo = Math.min(y1, size.width + gap)
  if (-gap - depth >= v.x0 - 1e-6 && sideTo > sideFrom) {
    const x = -gap - depth
    strips.push({ rect: { x, y: sideFrom, width: depth, height: sideTo - sideFrom }, rotation: 90, slots: slotsAlong(sideFrom, sideTo, x + depth / 2, false, goal) })
  }
  if (size.length + gap + depth <= v.x1 + 1e-6 && sideTo > sideFrom) {
    const x = size.length + gap
    strips.push({ rect: { x, y: sideFrom, width: depth, height: sideTo - sideFrom }, rotation: -90, slots: slotsAlong(sideFrom, sideTo, x + depth / 2, false, goal) })
  }
  return strips
}

/** Turns a label by 180° where needed so it does not stand on its head on screen (portrait). */
export function readableRotation(rotation: number, upright: number): number {
  const screen = (deg: number) => ((((deg - upright) % 360) + 540) % 360) - 180
  const flipped = rotation + 180
  return Math.abs(screen(flipped)) < Math.abs(screen(rotation)) - 1e-6 ? flipped : rotation
}

/** Where the boards go: depth and distance from the outer lines, fitted into the run-off. */
export function boardLayout(viewport: Rect, size: { length: number; width: number }): { gap: number; depth: number; offset: number } {
  const gap = surroundGap(viewport, size)
  const runoff = Math.min(-viewport.x, -viewport.y, viewport.x + viewport.width - size.length, viewport.y + viewport.height - size.width)
  const room = Number.isFinite(runoff) && runoff > 0 ? runoff : 4
  const offset = gap + Math.min(0.6, room * 0.1)
  const depth = Math.max(0.6, Math.min(1.6, room - offset - 0.15))
  return { gap, depth, offset }
}

/** Label length on a board (meters): crest and text side by side with some room around. */
export function boardSlot(depth: number, text: string, crest: boolean): number {
  const font = depth * 0.6
  const textWidth = text.length * font * 0.7
  const crestWidth = crest ? depth * 0.85 : 0
  const inner = textWidth + crestWidth + (text && crest ? font * 0.6 : 0)
  return Math.max(10, inner + depth * 3)
}

/** Checks a surround read from a file. */
export function parseSurround(value: unknown): PitchSurround | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const v = value as Record<string, unknown>
  if (v.kind !== 'track' && v.kind !== 'boards' && v.kind !== 'stadium' && v.kind !== 'arena') return undefined
  const result: PitchSurround = { kind: v.kind }
  if (v.kind === 'stadium') Object.assign(result, parseStadium(v))
  if (v.kind === 'arena') Object.assign(result, parseArena(v))
  if (v.kind === 'boards' || v.kind === 'stadium') {
    if (typeof v.text === 'string' && v.text.trim() !== '') result.text = v.text.slice(0, MAX_SURROUND_TEXT)
    if (typeof v.crest === 'string' && v.crest !== '') result.crest = v.crest
    if (typeof v.textColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.textColor) && v.textColor.toLowerCase() !== DEFAULT_BOARD_TEXT_COLOR) result.textColor = v.textColor
  }
  if (v.kind === 'boards' && v.rounded === true) result.rounded = true
  return result
}
