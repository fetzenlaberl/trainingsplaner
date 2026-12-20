// Stadium around the pitch (surround kind 'stadium'): an oval running track of red sand with
// lanes, start and finish line, high advertising boards and a steep stand. Pure geometry in
// meters; drawn flat in PitchSurround.tsx (ground) and standing up in StadiumUpright.tsx (3D).

import type { Rect } from './dimensions'

export const STADIUM_LANE_WIDTH = 1.22
export const STADIUM_LANE_OPTIONS = [4, 6, 8] as const
export const DEFAULT_LANES = 8
/** Height of the high advertising boards (meters, a little higher than real ones for the picture) */
export const BOARD_HEIGHT = 2.4
/** Depth of the board strip on the ground */
export const BOARD_THICKNESS = 0.5
/** Grass and apron between track and boards */
export const APRON = 0.9
/** Room outside the stand in the view */
export const STAND_MARGIN = 0.8
/** Standard colors of the stand: blue and yellow */
export const DEFAULT_STAND_COLORS: [string, string] = ['#1d4ed8', '#facc15']
/** Suggestions for the stand colors (typical club colors) */
export const STAND_COLOR_PRESETS: { name: string; colors: [string, string] }[] = [
  { name: 'Blau-Gelb', colors: DEFAULT_STAND_COLORS },
  { name: 'Rot-Weiß', colors: ['#dc2626', '#f8fafc'] },
  { name: 'Schwarz-Gelb', colors: ['#1f2937', '#facc15'] },
  { name: 'Grün-Weiß', colors: ['#15803d', '#f8fafc'] },
  { name: 'Blau-Weiß', colors: ['#2563eb', '#f8fafc'] },
  { name: 'Rot-Schwarz', colors: ['#dc2626', '#1f2937'] },
  { name: 'Violett-Weiß', colors: ['#7c3aed', '#f8fafc'] },
  { name: 'Orange-Schwarz', colors: ['#ea580c', '#1f2937'] },
  { name: 'Hellblau-Weiß', colors: ['#38bdf8', '#f8fafc'] },
]
export const SAND_COLOR = '#b4533a'
export const SAND_LIGHT = '#c4654a'
export const CONCRETE_COLOR = '#475569'

/** Fields that show the whole stadium (others are a part of a pitch; the stadium is then only drawn where it reaches into the view). */
const WHOLE_FIELDS = ['full', 'empty', 'futsal', 'hall', 'corridor', 'quarter']

export interface StadiumOptions {
  lanes?: number
  track?: boolean
  stand?: boolean
  board?: boolean
}

/** Shape of the stadium: the inner edge of the track is a capsule (two half circles and two straights). */
export interface StadiumLayout {
  /** Middle of the pitch */
  cx: number
  cy: number
  /** Half length of the straight parts */
  c: number
  /** Radius of the half circles at the inner edge */
  radius: number
  lanes: number
  /** Width of the whole track (0 without track) */
  trackWidth: number
  /** Offsets (meters outwards from the inner edge of the track) */
  boardOffset: number
  standOffset: number
  standDepth: number
  /** Offset of the outer edge of everything */
  outer: number
  stand: boolean
  board: boolean
}

export const STAND_DEPTH = 10

/** One step of the stand profile: from the previous point outwards and upwards, with its look. */
export interface StandStep {
  /** Offset from the foot of the stand and height at the end of the step */
  o: number
  h: number
  kind: 'a' | 'b' | 'rim'
  /** Rows of seats (for the lines on the picture) */
  rows: number
}

/** Steep stand like a "box": lower tier, a band of boxes in the second color, upper tier. */
export const STAND_PROFILE: StandStep[] = [
  { o: 3.6, h: 4.8, kind: 'a', rows: 8 },
  { o: 4.2, h: 5.4, kind: 'rim', rows: 0 },
  { o: 6.8, h: 8.6, kind: 'b', rows: 5 },
  { o: 7.4, h: 9.2, kind: 'rim', rows: 0 },
  { o: 10, h: 13.2, kind: 'a', rows: 8 },
]

export function stadiumLayout(size: { length: number; width: number }, options: StadiumOptions = {}): StadiumLayout {
  const lanes = options.track === false ? 0 : Math.min(8, Math.max(1, Math.round(options.lanes ?? DEFAULT_LANES)))
  const stand = options.stand !== false
  const half = size.width / 2
  // Radius: wide enough that the corners of the pitch lie well inside the half circles.
  const radius = (half + 4) * 1.2
  const reach = Math.sqrt(Math.max(0, (radius - 3) ** 2 - half ** 2))
  const c = Math.max(0, size.length / 2 - reach)
  const trackWidth = lanes * STADIUM_LANE_WIDTH
  const boardOffset = trackWidth + APRON
  const standOffset = boardOffset + BOARD_THICKNESS + 0.3
  const standDepth = stand ? STAND_DEPTH : 0
  return {
    cx: size.length / 2,
    cy: size.width / 2,
    c,
    radius,
    lanes,
    trackWidth,
    boardOffset,
    standOffset,
    standDepth,
    outer: standOffset + standDepth + STAND_MARGIN,
    stand,
    board: options.board !== false,
  }
}

/** Visible area of a field with the stadium around it; the same field as before for parts of the pitch. */
export function stadiumViewport(type: string, size: { length: number; width: number }, options: StadiumOptions): Rect | null {
  if (!WHOLE_FIELDS.includes(type)) return null
  const l = stadiumLayout(size, options)
  const x = l.c + l.radius + l.outer
  const y = l.radius + l.outer
  return { x: l.cx - x, y: l.cy - y, width: 2 * x, height: 2 * y }
}

export interface RingPoint {
  x: number
  y: number
  /** Unit vector pointing outwards */
  nx: number
  ny: number
}

/** Points of the capsule `offset` meters outside the inner edge of the track (closed, `steps` per half circle). */
export function ringPoints(layout: StadiumLayout, offset: number, steps = 24): RingPoint[] {
  const r = layout.radius + offset
  const points: RingPoint[] = []
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps
    points.push({ x: layout.cx + layout.c + r * Math.cos(a), y: layout.cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
  }
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / steps
    points.push({ x: layout.cx - layout.c + r * Math.cos(a), y: layout.cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
  }
  return points
}

/** Flat [x, y, …] list of a ring, for a closed Konva line. */
export function ringLine(layout: StadiumLayout, offset: number, steps = 24): number[] {
  return ringPoints(layout, offset, steps).flatMap((p) => [p.x, p.y])
}

/** Colors of the ground bands outside the track, starting at the foot of the stand. */
export function standBands(layout: StadiumLayout): { from: number; to: number; kind: StandStep['kind'] }[] {
  const bands: { from: number; to: number; kind: StandStep['kind'] }[] = []
  let from = 0
  for (const step of STAND_PROFILE) {
    bands.push({ from: layout.standOffset + from, to: layout.standOffset + step.o, kind: step.kind })
    from = step.o
  }
  return bands
}

/** Position of the finish line: on the lower straight, a little right of the middle; the start line on the upper one. */
export function finishLineX(layout: StadiumLayout): number {
  return layout.cx + layout.c * 0.45
}
export function startLineX(layout: StadiumLayout): number {
  return layout.cx - layout.c * 0.45
}

/** Checks the stadium values read from a file. */
export function parseStadium(v: Record<string, unknown>): { lanes?: number; track?: false; stand?: false; board?: false; colors?: [string, string] } {
  const result: { lanes?: number; track?: false; stand?: false; board?: false; colors?: [string, string] } = {}
  if (typeof v.lanes === 'number' && (STADIUM_LANE_OPTIONS as readonly number[]).includes(v.lanes) && v.lanes !== DEFAULT_LANES) result.lanes = v.lanes
  if (v.track === false) result.track = false
  if (v.stand === false) result.stand = false
  if (v.board === false) result.board = false
  if (Array.isArray(v.colors) && v.colors.length === 2 && v.colors.every((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))) {
    const colors: [string, string] = [v.colors[0] as string, v.colors[1] as string]
    if (colors[0] !== DEFAULT_STAND_COLORS[0] || colors[1] !== DEFAULT_STAND_COLORS[1]) result.colors = colors
  }
  return result
}

/** Darker or lighter shade of a #rrggbb color (factor < 1 darker, > 1 lighter). */
export function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(factor > 1 ? v + (255 - v) * (factor - 1) : v * factor)))
  const r = ch((n >> 16) & 255)
  const g = ch((n >> 8) & 255)
  const b = ch(n & 255)
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}
