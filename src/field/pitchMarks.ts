import { PITCH, type FieldType } from './dimensions'
import type { FunctionalZone, GridLabel, MarkStroke, MarkTweak, PitchMarks } from './pitchStyle'

/* Pressing marks of the pitch: lines, zones and the defensive funnel (independent of the grid). */

export const PRESS_COLORS = { attack: '#eb3b3b', middle: '#f2c94c', defence: '#22c55e', funnel: '#f59e0b' }
/** Opacity of the pressing areas */
export const MARKS_OPACITY = 0.5
/** Distance of the line labels from the touchline (meters) */
const LINE_LABEL_INSET = 4
/** Height difference between the labels of neighbouring lines (meters) */
const LINE_LABEL_STEP = 5

/** Labels of the marks that can get an own text and place, with their usual text. */
export const MARK_LABEL_IDS: { id: string; text: string }[] = [
  { id: 'line1', text: 'Pressinglinie 1' },
  { id: 'line2', text: 'Pressinglinie 2' },
  { id: 'line3', text: 'Pressinglinie 3' },
  { id: 'zone1', text: 'Pressingzone 1' },
  { id: 'zone2', text: 'Pressingzone 2' },
  { id: 'zone3', text: 'Pressingzone 3' },
  { id: 'half1', text: 'Halbraum' },
  { id: 'half2', text: 'Halbraum' },
  { id: 'near', text: 'Ballnah' },
  { id: 'far', text: 'Ballfern' },
  { id: 'zone14', text: 'Zone 14' },
  { id: 'golden', text: 'Golden Zone' },
  { id: 'cutback', text: 'Cutback-Zonen' },
  { id: 'red', text: 'Red Zones' },
  { id: 'rest', text: 'Restverteidigung' },
]
const MARK_LABEL_KNOWN = new Set([...MARK_LABEL_IDS.map((l) => l.id), 'funnel'])
export const MARK_TEXT_MAX = 30
export const MARK_SHIFT_MAX = 60

/** Marks that can be moved and get an outline / thickness: id and name. Each has a label of the same id, except the funnel. */
export const MARK_SHAPE_IDS = ['line1', 'line2', 'line3', 'zone1', 'zone2', 'zone3', 'half1', 'half2', 'zone14', 'golden', 'cutback', 'red', 'rest', 'funnel']
const MARK_SHAPE_KNOWN = new Set(MARK_SHAPE_IDS)
/** Thickness factors to choose; 0 = no outline (areas only). */
export const MARK_WEIGHTS: { value: number; label: string }[] = [
  { value: 0, label: 'Ohne' },
  { value: 0.5, label: 'Dünn' },
  { value: 1, label: 'Normal' },
  { value: 1.5, label: 'Dick' },
  { value: 2, label: 'Doppelt (2×)' },
  { value: 2.5, label: 'Extra dick' },
  { value: 3, label: 'Stark (3×)' },
  { value: 4, label: 'Sehr dick (4×)' },
  { value: 6, label: 'Riesig (6×)' },
  { value: 8, label: 'Riesig (8×)' },
  { value: 12, label: 'Maximal (12×)' },
]
/** Size factors of a label (1 = usual). */
export const MARK_LABEL_SCALES: { value: number; label: string }[] = [
  { value: 0.5, label: '50 %' },
  { value: 0.75, label: '75 %' },
  { value: 1, label: '100 %' },
  { value: 1.5, label: '150 %' },
  { value: 2, label: '200 %' },
  { value: 3, label: '300 %' },
]
export const MARK_LABEL_SCALE_LIMITS = { min: 0.5, max: 3 }
/** Usual size of the labels in meters. */
export const MARK_LABEL_SIZE = 3.2
/** Colors to pick for a line or area (the usual one stays the default). */
export const MARK_COLORS = [
  { value: '#eb3b3b', name: 'Rot' },
  { value: '#f2c94c', name: 'Gelb' },
  { value: '#22c55e', name: 'Grün' },
  { value: '#2f80ed', name: 'Blau' },
  { value: '#06b6d4', name: 'Türkis' },
  { value: '#a855f7', name: 'Violett' },
  { value: '#f59e0b', name: 'Orange' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#111827', name: 'Schwarz' },
]
/** Kinds of line; the pressing lines are usually dashed, outlines of areas solid. */
export const MARK_STROKES: { value: MarkStroke; label: string }[] = [
  { value: 'dashed', label: 'Gestrichelt' },
  { value: 'solid', label: 'Durchgezogen' },
  { value: 'dotted', label: 'Punktiert' },
]
/** Dash pattern (none = solid); dots follow the thickness of the line, dashes the line width of the pitch. */
export const markDefaultStroke = (id: string | undefined): MarkStroke => (id?.startsWith('line') ? 'dashed' : 'solid')
export function markDash(stroke: MarkStroke, lineWidth: number, strokeWidth = lineWidth): number[] | undefined {
  if (stroke === 'solid') return undefined
  if (stroke === 'dotted') return [strokeWidth * 0.1, strokeWidth * 2]
  return [lineWidth * 8, lineWidth * 6]
}
/** Usual thickness of a mark: the pressing lines are drawn normal, areas without an outline. */
export const markDefaultWeight = (id: string) => (id.startsWith('line') ? 1 : 0)

/** Tweaks kept clean: known labels only, text trimmed and shortened, shifts rounded and in range; empty ones drop out. */
export function cleanTweaks(value: unknown): Record<string, MarkTweak> | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const result: Record<string, MarkTweak> = {}
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!MARK_LABEL_KNOWN.has(id) || typeof raw !== 'object' || raw === null) continue
    const t = raw as Record<string, unknown>
    const tweak: MarkTweak = {}
    const text = typeof t.text === 'string' ? t.text.trim().slice(0, MARK_TEXT_MAX) : ''
    if (text) tweak.text = text
    for (const key of ['dx', 'dy'] as const) {
      const n = t[key]
      if (typeof n === 'number' && Number.isFinite(n)) {
        const v = Math.round(clamp(n, -MARK_SHIFT_MAX, MARK_SHIFT_MAX) * 10) / 10
        if (v !== 0) tweak[key] = v
      }
    }
    if (t.lh === true) tweak.lh = true
    if (typeof t.ls === 'number' && Number.isFinite(t.ls)) {
      const v = Math.round(clamp(t.ls, MARK_LABEL_SCALE_LIMITS.min, MARK_LABEL_SCALE_LIMITS.max) * 100) / 100
      if (v !== 1) tweak.ls = v
    }
    if (MARK_SHAPE_KNOWN.has(id)) {
      if (typeof t.c === 'string' && HEX.test(t.c)) tweak.c = t.c.toLowerCase()
      for (const key of ['mx', 'my'] as const) {
        const n = t[key]
        if (typeof n === 'number' && Number.isFinite(n)) {
          const v = Math.round(clamp(n, -MARK_SHIFT_MAX, MARK_SHIFT_MAX) * 10) / 10
          if (v !== 0) tweak[key] = v
        }
      }
      if (typeof t.w === 'number' && MARK_WEIGHTS.some((w) => w.value === t.w) && t.w !== markDefaultWeight(id)) tweak.w = t.w
      if ((t.s === 'solid' || t.s === 'dashed' || t.s === 'dotted') && t.s !== markDefaultStroke(id)) tweak.s = t.s
    }
    if (Object.keys(tweak).length > 0) result[id] = tweak
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/** Usual funnel: from the first third down to the penalty area line, goal area wide. */
export const FUNNEL_DEFAULTS = { depth: PITCH.length / 3, end: PITCH.penaltyAreaDepth, width: PITCH.goalAreaWidth }
export const FUNNEL_LIMITS = { depth: { min: 5, max: PITCH.length }, end: { min: 0, max: 30 }, width: { min: 2, max: PITCH.width } }

/** Ready-made funnels; the corner ones leave 5 or 16 m of room beside each post. */
export const FUNNEL_PRESETS: { label: string; depth: number; end: number; width: number }[] = [
  { label: 'Drittel bis Strafraum', ...FUNNEL_DEFAULTS },
  { label: 'Mittellinie bis Torstange', depth: PITCH.length / 2, end: 0, width: PITCH.goalWidth },
  { label: 'Mittellinie bis 5-m-Raum', depth: PITCH.length / 2, end: PITCH.goalAreaDepth, width: PITCH.goalAreaWidth },
  { label: 'Ecke: 5 m Raum', depth: PITCH.length / 3, end: 0, width: PITCH.goalWidth + 2 * 5 },
  { label: 'Ecke: 16 m Raum', depth: PITCH.length / 3, end: 0, width: PITCH.goalWidth + 2 * 16 },
]

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Funnel sizes with the defaults filled in and kept in range (the narrow end always lies in front of the wide one). */
export function funnelSizes(marks: PitchMarks): { depth: number; end: number; width: number } {
  const { depth: d, end: e, width: w } = FUNNEL_LIMITS
  const depth = clamp(marks.funnelDepth ?? FUNNEL_DEFAULTS.depth, d.min, d.max)
  const end = clamp(marks.funnelEnd ?? FUNNEL_DEFAULTS.end, e.min, Math.min(e.max, depth - 1))
  const width = clamp(marks.funnelWidth ?? FUNNEL_DEFAULTS.width, w.min, w.max)
  return { depth, end, width }
}

export const FUNNEL_COLORS = [
  { value: PRESS_COLORS.funnel, name: 'Orange' },
  { value: '#eb3b3b', name: 'Rot' },
  { value: '#2f80ed', name: 'Blau' },
  { value: '#22c55e', name: 'Grün' },
  { value: '#a855f7', name: 'Violett' },
  { value: '#ffffff', name: 'Weiß' },
]
export const FUNNEL_ALPHAS = [0.1, 0.25, 0.5, 0.75, 1]
const HEX = /^#[0-9a-fA-F]{6}$/

export function funnelLook(marks: PitchMarks): { color: string; alpha: number } {
  return {
    color: marks.funnelColor && HEX.test(marks.funnelColor) ? marks.funnelColor : PRESS_COLORS.funnel,
    alpha: clamp(marks.funnelAlpha ?? MARKS_OPACITY, 0.1, 1),
  }
}

export interface MarkLine {
  points: number[]
  color: string
  /** Name of the mark (see `MARK_SHAPE_IDS`) */
  id?: string
  /** Thickness factor (1 = usual) */
  weight?: number
  stroke?: MarkStroke
}
export interface MarkArea {
  /** Flat list x1, y1, x2, y2 … in meters */
  points: number[]
  color: string
  /** Opacity (missing = usual opacity of the marks) */
  opacity?: number
  id?: string
  /** Thickness factor of an outline in the color of the area (missing or 0 = no outline) */
  weight?: number
  stroke?: MarkStroke
}
export interface MarksLayout {
  areas: MarkArea[]
  lines: MarkLine[]
  labels: GridLabel[]
}

/** Part of the big pitch (x range in meters) the marks are laid over; null = marks are off on this field. */
export function marksRange(fieldType: FieldType): { x0: number; x1: number } | null {
  const { length } = PITCH
  if (fieldType === 'full') return { x0: 0, x1: length }
  if (fieldType === 'half') return { x0: 0, x1: length / 2 }
  if (fieldType === 'halfRight') return { x0: length / 2, x1: length }
  return null
}

export const FUNCTIONAL_ZONES: { value: FunctionalZone; label: string; hint: string }[] = [
  { value: 'zone14', label: 'Zone 14', hint: 'Mittige Zone direkt vor dem gegnerischen Strafraum (16,5 m tief, 20 m breit)' },
  { value: 'golden', label: 'Golden Zone', hint: 'Mittige Zone vor dem Tor zwischen Fünfmeterraum und Elfmeterpunkt' },
  { value: 'cutback', label: 'Cutback-Zonen', hint: 'Die beiden Zonen neben dem Torraum, in die zurückgelegt wird' },
  { value: 'red', label: 'Red Zones', hint: 'Gefährliche Halbräume im Angriffsdrittel' },
  { value: 'rest', label: 'Restverteidigung', hint: 'Mittige Absicherungszone vor dem eigenen Strafraum' },
]
const FUNCTIONAL_ORDER = FUNCTIONAL_ZONES.map((z) => z.value)
export const FUNCTIONAL_COLORS: Record<FunctionalZone, string> = {
  zone14: '#eab308',
  golden: '#f59e0b',
  cutback: '#06b6d4',
  red: '#dc2626',
  rest: '#a855f7',
}
export const HALF_SPACE_COLOR = '#06b6d4'
export const BALL_SIDE_COLORS = { near: '#eb3b3b', far: '#2f80ed' }
export const MARKS_ALPHAS = [0.1, 0.25, 0.5, 0.75, 1]

/** Known functional zones of a list, once each, in the usual order. */
export function cleanFunctional(list: unknown): FunctionalZone[] {
  return Array.isArray(list) ? FUNCTIONAL_ORDER.filter((z) => list.includes(z)) : []
}

export function marksAlpha(marks: PitchMarks): number {
  return clamp(marks.alpha ?? MARKS_OPACITY, 0.1, 1)
}

export function hasMarks(marks: PitchMarks | undefined): boolean {
  return (
    !!marks &&
    (marks.pressLines === true ||
      marks.pressZones === true ||
      marks.funnel !== undefined ||
      marks.halfSpaces === true ||
      marks.ballSide !== undefined ||
      (marks.functional?.length ?? 0) > 0)
  )
}

/**
 * Pressing marks in meters. `dir` is the attacking direction (default right): zone 1 is the
 * attacking third (red, high pressure), 2 the middle (yellow), 3 the defensive third (green).
 * Lines sit at the thirds borders and the middle (of the visible part on half pitches). The funnel is a
 * trapezoid at the own goal of the whole pitch: full width at `funnelDepth` (usually a third in), narrowing
 * to `funnelWidth` at `funnelEnd` (usually the penalty area line, goal area wide).
 */
export function marksLayout(marks: PitchMarks, fieldType: FieldType): MarksLayout {
  const range = marksRange(fieldType)
  const result: MarksLayout = { areas: [], lines: [], labels: [] }
  if (!range) return result
  const { length, width } = PITCH
  const span = range.x1 - range.x0
  const right = marks.dir !== 'left'
  // Position from the own goal side (0) to the attacking side (1) as x in meters.
  const at = (fraction: number) => (right ? range.x0 + fraction * span : range.x1 - fraction * span)
  const colors = [PRESS_COLORS.defence, PRESS_COLORS.middle, PRESS_COLORS.attack]

  const alpha = marksAlpha(marks)
  const { penaltyAreaWidth, goalAreaWidth, penaltyAreaDepth, goalAreaDepth } = PITCH
  const mid = width / 2
  // Rectangle by distance from the own goal line (d1, d2) and lanes (y1, y2); `rect` draws it in the attacking direction.
  const x = (d: number) => (right ? d : length - d)
  const rect = (d1: number, d2: number, y1: number, y2: number, color: string, id?: string) => {
    const a = x(d1)
    const b = x(d2)
    areas(result, [Math.min(a, b), y1, Math.max(a, b), y1, Math.max(a, b), y2, Math.min(a, b), y2], { color, alpha }, id)
  }
  // Lengthwise strips cover the visible part (range), not the whole pitch.
  const strip = (y1: number, y2: number, color: string, id?: string) =>
    areas(result, [range.x0, y1, range.x1, y1, range.x1, y2, range.x0, y2], { color, alpha }, id)
  const inner = penaltyAreaWidth / 2
  const outer = goalAreaWidth / 2

  if (marks.ballSide) {
    const top = marks.ballSide === 'top'
    strip(0, mid, top ? BALL_SIDE_COLORS.near : BALL_SIDE_COLORS.far)
    strip(mid, width, top ? BALL_SIDE_COLORS.far : BALL_SIDE_COLORS.near)
    result.labels.push({ id: 'near', text: 'Ballnah', x: at(0.12), y: top ? width / 4 : (3 * width) / 4, badge: true })
    result.labels.push({ id: 'far', text: 'Ballfern', x: at(0.12), y: top ? (3 * width) / 4 : width / 4, badge: true })
  }
  if (marks.pressZones) {
    for (let i = 0; i < 3; i++) {
      const a = at(i / 3)
      const b = at((i + 1) / 3)
      const x1 = Math.min(a, b)
      const x2 = Math.max(a, b)
      areas(result, [x1, 0, x2, 0, x2, width, x1, width], { color: colors[i], alpha }, `zone${3 - i}`)
      result.labels.push({ id: `zone${3 - i}`, text: `Pressingzone ${3 - i}`, x: (a + b) / 2, y: width / 2, badge: true })
    }
  }
  if (marks.halfSpaces) {
    strip(mid - inner, mid - outer, HALF_SPACE_COLOR, 'half1')
    strip(mid + outer, mid + inner, HALF_SPACE_COLOR, 'half2')
    ;[mid - (inner + outer) / 2, mid + (inner + outer) / 2].forEach((y, i) => result.labels.push({ id: `half${i + 1}`, text: 'Halbraum', x: at(0.5), y, badge: true }))
  }
  const functional = cleanFunctional(marks.functional)
  for (const zone of functional) {
    const color = FUNCTIONAL_COLORS[zone]
    const name = FUNCTIONAL_ZONES.find((z) => z.value === zone)!.label
    const label = (d: number, y: number, text = name) => result.labels.push({ id: zone, text, x: x(d), y, badge: true })
    if (zone === 'zone14') {
      rect(length - penaltyAreaDepth - 16.5, length - penaltyAreaDepth, mid - 10, mid + 10, color, zone)
      label(length - penaltyAreaDepth - 8.25, mid)
    } else if (zone === 'golden') {
      rect(length - 13, length - goalAreaDepth, mid - outer, mid + outer, color, zone)
      label(length - 9, mid)
    } else if (zone === 'cutback') {
      rect(length - penaltyAreaDepth, length, mid - inner, mid - outer, color, zone)
      rect(length - penaltyAreaDepth, length, mid + outer, mid + inner, color, zone)
      label(length - penaltyAreaDepth / 2, mid - (inner + outer) / 2)
    } else if (zone === 'red') {
      rect((2 * length) / 3, length, mid - inner, mid - outer, color, zone)
      rect((2 * length) / 3, length, mid + outer, mid + inner, color, zone)
      label((5 * length) / 6, mid - (inner + outer) / 2)
    } else {
      rect(penaltyAreaDepth, length / 3, mid - inner, mid + inner, color, zone)
      label((penaltyAreaDepth + length / 3) / 2, mid)
    }
  }
  if (marks.funnel) {
    // The funnel sits at the own goal of the whole pitch: the wide end spans the pitch width, the narrow end is centred.
    const sizes = funnelSizes(marks)
    const wideX = right ? sizes.depth : length - sizes.depth
    const narrowX = right ? sizes.end : length - sizes.end
    const half = sizes.width / 2
    const look = funnelLook(marks)
    if (marks.funnel === 'center') {
      areas(result, [wideX, 0, wideX, width, narrowX, mid + half, narrowX, mid - half], look, 'funnel')
    } else {
      areas(result, [wideX, 0, narrowX, 0, narrowX, mid - half], look, 'funnel')
      areas(result, [wideX, width, narrowX, width, narrowX, mid + half], look, 'funnel')
    }
  }
  if (marks.pressLines) {
    // Red = attack (line 1), yellow = midfield (2), green = defence (3).
    const fractions = [2 / 3, 1 / 2, 1 / 3]
    const lineColors = [PRESS_COLORS.attack, PRESS_COLORS.middle, PRESS_COLORS.defence]
    fractions.forEach((f, i) => {
      const x = at(f)
      result.lines.push({ points: [x, 0, x, width], color: lineColors[i], id: `line${i + 1}` })
      // The labels sit at different heights, so neighbouring lines (close together on a half pitch) do not overlap.
      result.labels.push({ id: `line${i + 1}`, text: `Pressinglinie ${i + 1}`, x, y: LINE_LABEL_INSET + i * LINE_LABEL_STEP, badge: true })
    })
  }
  applyTweaks(result, marks.tweaks)
  return result
}

function areas(result: MarksLayout, points: number[], look: string | { color: string; alpha: number }, id?: string) {
  result.areas.push(typeof look === 'string' ? { points, color: look, id } : { points, color: look.color, opacity: look.alpha, id })
}

/** Own text and shift of the labels (the shift is along / across the pitch; across keeps its direction in the attacking direction). */
function applyTweaks(result: MarksLayout, tweaks: Record<string, MarkTweak> | undefined) {
  if (!tweaks) return
  const move = (points: number[], t: MarkTweak) => points.map((v, i) => v + (i % 2 === 0 ? (t.mx ?? 0) : (t.my ?? 0)))
  result.areas = result.areas.map((a) => {
    const t = a.id ? tweaks[a.id] : undefined
    return t ? { ...a, points: move(a.points, t), weight: t.w ?? a.weight, stroke: t.s, color: t.c ?? a.color } : a
  })
  result.lines = result.lines.map((l) => {
    const t = l.id ? tweaks[l.id] : undefined
    return t ? { ...l, points: move(l.points, t), weight: t.w ?? l.weight, stroke: t.s, color: t.c ?? l.color } : l
  })
  // A label moves on its own: the shift of the mark does not drag it along.
  result.labels = result.labels
    .filter((l) => !(l.id && tweaks[l.id]?.lh))
    .map((l) => {
      const t = l.id ? tweaks[l.id] : undefined
      return t ? { ...l, text: t.text ?? l.text, x: l.x + (t.dx ?? 0), y: l.y + (t.dy ?? 0), size: MARK_LABEL_SIZE * (t.ls ?? 1) } : l
    })
}
