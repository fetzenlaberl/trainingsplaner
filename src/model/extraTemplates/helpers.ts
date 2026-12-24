// Shared helpers and colours for the extra templates (zone layouts, Phase of Play, youth pitches,
// running drills, rondos, games, pressing, tactics). One file per group in this folder.

import { PITCH } from '../../field/dimensions'
import type { PitchStyle } from '../../field/pitchStyle'
import type { LinePattern } from '../../lines/styles'
import { clampItemSize } from '../../items/palette'
import { addItem, addLine, addSizeLabel, type Builder, fieldDrill } from '../fieldTemplates'
import { emptyDrill } from '../serialize'
import type { Camera, Category, Drill, Item, Point, Zone } from '../types'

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

export function run(b: Builder, list: Pt[], pattern: LinePattern = 'solid', color = WHITE, step: number | null = null): void {
  addLine(b, 'run', pts(list), { pattern, weight: 'extraThin', color, step })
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
export function pitchDrill(title: string, fieldType: 'full' | 'half' | 'halfRight', b: Builder, o: DrillOptions): Drill {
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

// ---------------------------------------------------------------------------------------
// Perspective templates (3D view, portrait, goal at the top)

/**
 * Turns everything drawn so far by 180° on the area (x → length − x, y → width − y): a field drawn
 * with its goal at x = 0 then has the goal at the far end, which the portrait view shows at the
 * top. Players and goals turn along; texts keep their direction, so they stay readable.
 */
export function turnAround(b: Builder, area: { length: number; width: number }): void {
  const turn = (x: number, y: number) => ({ x: area.length - x, y: area.width - y })
  for (const item of b.items) {
    Object.assign(item, turn(item.x, item.y))
    if (item.type !== 'text' && item.type !== 'textbox') item.rotation = ((item.rotation + 360) % 360) - 180
  }
  for (const line of b.lines) line.points = line.points.map((p) => turn(p.x, p.y))
  for (const zone of b.zones) {
    Object.assign(zone, turn(zone.x, zone.y))
    if (zone.corners) zone.corners = zone.corners.map((c) => ({ x: -c.x, y: -c.y }))
  }
}

/** Camera measured from a reference picture (3D on, tilt, own distance, turn). */
export function measuredCamera(tilt: number, distance: number, turn = 0): Camera {
  return { on: true, tilt, turn, distance }
}

/** Big text painted flat on the grass, under everything else. */
export function groundText(b: Builder, label: string, [x, y]: Pt, size: number, extra: Partial<Item> = {}): void {
  addItem(b, 'text', x, y, { label, color: WHITE, alpha: 0.25, textFlat: true, textFamily: 'heavy', textCaps: true, ...extra })
  b.items[b.items.length - 1].size = clampItemSize(size, 'text')
}

/**
 * Penalty box, goal area, penalty spot and arc in front of a goal at x = 0 (y = middle of the
 * goal); scale < 1 draws them smaller, as on many training pitches.
 */
export function penaltyBox(b: Builder, midY: number, color: string, scale = 1): void {
  const s = (v: number) => v * scale
  mark(b, [[0, midY - s(20.16)], [s(16.5), midY - s(20.16)], [s(16.5), midY + s(20.16)], [0, midY + s(20.16)]], 'solid', color)
  mark(b, [[0, midY - s(9.16)], [s(5.5), midY - s(9.16)], [s(5.5), midY + s(9.16)], [0, midY + s(9.16)]], 'solid', color)
  const arc: Pt[] = []
  const end = Math.acos(5.5 / 9.15)
  for (let i = 0; i <= 12; i++) {
    const a = -end + (2 * end * i) / 12
    arc.push([s(11 + Math.cos(a) * 9.15), midY + s(Math.sin(a) * 9.15)])
  }
  mark(b, arc, 'solid', color)
  addItem(b, 'marker', s(11), midY, { color, size: 0.4 })
}

/** Half of a centre circle on the line x = at, bulging towards smaller x (into the field). */
export function centreArc(b: Builder, at: number, midY: number, radius: number, color: string): void {
  const arc: Pt[] = []
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / 16
    arc.push([at + Math.cos(a) * radius, midY + Math.sin(a) * radius])
  }
  mark(b, arc, 'solid', color)
}

/** Size labels for the portrait view: width under the field, length along the right side. */
export function portraitSizes(b: Builder, area: { length: number; width: number }): void {
  addSizeLabel(b, area, 'left', `${area.width} m`, 0)
  addSizeLabel(b, area, 'bottom', `${area.length} m`, -90)
}

/** Finishes a perspective template: portrait view (goal at the top) with the measured camera. */
export function inPerspective(drill: Drill, camera: Camera): Drill {
  return { ...drill, camera, pitch: { ...drill.pitch, orientation: 'portrait' } }
}
