// Shared helpers and colours for the extra templates (zone layouts, Phase of Play, youth pitches,
// running drills, rondos, games, pressing, tactics). One file per group in this folder.

import { PITCH } from '../../field/dimensions'
import type { PitchStyle } from '../../field/pitchStyle'
import type { LinePattern } from '../../lines/styles'
import { addItem, addLine, type Builder, fieldDrill } from '../fieldTemplates'
import { emptyDrill } from '../serialize'
import type { Category, Drill, Item, Point, Zone } from '../types'

export const WHITE = '#ffffff'
export const RED = '#dc2626'
export const BLUE = '#2563eb'
export const YELLOW = '#facc15'
export const ORANGE = '#f97316'
export const BLACK = '#111827'
export const GREEN = '#22c55e'
export const GREY = '#9ca3af'
export const PASS = '#facc15'
export const SKY = '#38bdf8'
export const PURPLE = '#a855f7'
export const NAVY_TEAM = '#1e3a8a'
export const CYAN_TEAM = '#22d3ee'

export type Pt = [number, number]

export const FULL = { length: PITCH.length, width: PITCH.width }
/** Penalty area edges across the pitch and the inner lanes (half-spaces) */
export const PA_NEAR = PITCH.penaltyAreaDepth
export const PA_FAR = PITCH.length - PITCH.penaltyAreaDepth
export const SIDE_L = (PITCH.width - PITCH.penaltyAreaWidth) / 2
export const SIDE_R = PITCH.width - SIDE_L
export const LANE_L = 27.9
export const LANE_R = PITCH.width - LANE_L
export const HALF = PITCH.length / 2

export const pts = (list: Pt[]): Point[] => list.map(([x, y]) => ({ x, y }))

/** Marking line of the field (fixed with it). */
export function mark(b: Builder, list: Pt[], pattern: LinePattern = 'dashed', color = WHITE): void {
  addLine(b, 'line', pts(list), { pattern, weight: 'extraThin', color })
  b.lines[b.lines.length - 1].locked = true
}

/** Plain drawn line, e.g. connections between players (not fixed). */
export function link(b: Builder, a: Pt, c: Pt, color = GREY, pattern: LinePattern = 'solid'): void {
  addLine(b, 'line', pts([a, c]), { pattern, weight: 'extraThin', color })
}

export function run(b: Builder, list: Pt[], pattern: LinePattern = 'solid', color = WHITE): void {
  addLine(b, 'run', pts(list), { pattern, weight: 'extraThin', color })
}

export function pass(b: Builder, from: Pt, to: Pt, pattern: LinePattern = 'dashed', step: number | null = null): void {
  addLine(b, 'pass', pts([from, to]), { pattern, color: PASS, step })
}

export function player(b: Builder, color: string, label: string, [x, y]: Pt, extra: Partial<Item> = {}): void {
  addItem(b, 'player', x, y, { color, label, size: 1.5 * b.k, ...extra })
}

export function team(b: Builder, color: string, list: [string, number, number][], rotation = 0): void {
  for (const [label, x, y] of list) player(b, color, label, [x, y], { rotation })
}

export function text(b: Builder, label: string, [x, y]: Pt, size = 0.6, rotation = 0): void {
  addItem(b, 'text', x, y, { label, size, rotation })
}

export function cone(b: Builder, [x, y]: Pt): void {
  addItem(b, 'cone', x, y, { color: ORANGE, size: b.k })
}

/** Rectangle zone from corner (x0, y0) to (x1, y1). */
export function rect(b: Builder, x0: number, y0: number, x1: number, y1: number, style: Partial<Zone> = {}): void {
  b.zones.push({
    id: `zone-tpl-z${b.zones.length + 1}`,
    shape: 'rect',
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    width: Math.abs(x1 - x0),
    height: Math.abs(y1 - y0),
    rotation: 0,
    color: WHITE,
    fillColor: WHITE,
    fillOpacity: 0,
    dashed: false,
    label: '',
    goals: 0,
    corners: null,
    ...style,
  })
}

/** Zone with free corners (e.g. pentagon or block shape), given as points on the field. */
export function poly(b: Builder, corners: Pt[], style: Partial<Zone> = {}): void {
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  rect(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), {
    corners: corners.map(([x, y]) => ({ x: x - cx, y: y - cy })),
    ...style,
  })
}

/** Lines through several players in a row (a chain), e.g. a defensive line. */
export function chain(b: Builder, list: Pt[], color = WHITE): void {
  for (let i = 1; i < list.length; i++) link(b, list[i - 1], list[i], color)
}

export interface DrillOptions {
  description: string
  players: number | null
  area: 'drill' | 'tactic'
  category: Category | null
  fieldSize?: string
  pitch?: Partial<PitchStyle>
}

/** Drill on the big pitch or half pitch, shown upright (own goal at the bottom). */
export function pitchDrill(title: string, fieldType: 'full' | 'half', b: Builder, o: DrillOptions): Drill {
  const drill = emptyDrill()
  return {
    ...drill,
    title,
    description: o.description,
    area: o.area,
    category: o.category,
    info: { ...drill.info, players: o.players, fieldSize: o.fieldSize ?? '' },
    fieldType,
    pitch: { ...drill.pitch, orientation: 'portrait', ...o.pitch },
    scenes: [{ ...drill.scenes[0], items: b.items, lines: b.lines, zones: b.zones }],
  }
}

/** Drill on an empty field of its own size. */
export function areaDrill(
  title: string,
  area: { length: number; width: number },
  b: Builder,
  o: DrillOptions & { orientation?: 'landscape' | 'portrait' },
): Drill {
  const drill = fieldDrill(title, area, b, {
    description: o.description,
    players: o.players,
    fieldSize: o.fieldSize ?? `${area.length} × ${area.width} m`,
    orientation: o.orientation ?? 'landscape',
    area: o.area,
  })
  return { ...drill, category: o.category, pitch: { ...drill.pitch, ...o.pitch } }
}
