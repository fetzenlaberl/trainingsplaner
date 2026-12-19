import { PITCH, type FieldType } from './dimensions'
import type { GridLabel, PitchMarks } from './pitchStyle'

/* Pressing marks of the pitch: lines, zones and the defensive funnel (independent of the grid). */

export const PRESS_COLORS = { attack: '#eb3b3b', middle: '#f2c94c', defence: '#22c55e', funnel: '#f59e0b' }
/** Opacity of the pressing areas */
export const MARKS_OPACITY = 0.5
/** Distance of the line labels from the touchline (meters) */
const LINE_LABEL_INSET = 4

/** Usual funnel: from the first third down to the penalty area line, goal area wide. */
export const FUNNEL_DEFAULTS = { depth: PITCH.length / 3, end: PITCH.penaltyAreaDepth, width: PITCH.goalAreaWidth }
export const FUNNEL_LIMITS = { depth: { min: 5, max: PITCH.length / 2 }, end: { min: 0, max: 30 }, width: { min: 2, max: PITCH.width } }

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
export const FUNNEL_ALPHAS = [0.25, 0.5, 0.75, 1]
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
}
export interface MarkArea {
  /** Flat list x1, y1, x2, y2 … in meters */
  points: number[]
  color: string
  /** Opacity (missing = usual opacity of the marks) */
  opacity?: number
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

export function hasMarks(marks: PitchMarks | undefined): boolean {
  return !!marks && (marks.pressLines === true || marks.pressZones === true || marks.funnel !== undefined)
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

  if (marks.pressZones) {
    for (let i = 0; i < 3; i++) {
      const a = at(i / 3)
      const b = at((i + 1) / 3)
      const x1 = Math.min(a, b)
      const x2 = Math.max(a, b)
      areas(result, [x1, 0, x2, 0, x2, width, x1, width], colors[i])
      result.labels.push({ text: `Pressingzone ${3 - i}`, x: (a + b) / 2, y: width / 2, badge: true })
    }
  }
  if (marks.funnel) {
    // The funnel sits at the own goal of the whole pitch: the wide end spans the pitch width, the narrow end is centred.
    const sizes = funnelSizes(marks)
    const wideX = right ? sizes.depth : length - sizes.depth
    const narrowX = right ? sizes.end : length - sizes.end
    const mid = width / 2
    const half = sizes.width / 2
    const look = funnelLook(marks)
    if (marks.funnel === 'center') {
      areas(result, [wideX, 0, wideX, width, narrowX, mid + half, narrowX, mid - half], look)
    } else {
      areas(result, [wideX, 0, narrowX, 0, narrowX, mid - half], look)
      areas(result, [wideX, width, narrowX, width, narrowX, mid + half], look)
    }
  }
  if (marks.pressLines) {
    // Red = attack (line 1), yellow = midfield (2), green = defence (3).
    const fractions = [2 / 3, 1 / 2, 1 / 3]
    const lineColors = [PRESS_COLORS.attack, PRESS_COLORS.middle, PRESS_COLORS.defence]
    fractions.forEach((f, i) => {
      const x = at(f)
      result.lines.push({ points: [x, 0, x, width], color: lineColors[i] })
      result.labels.push({ text: `Pressinglinie ${i + 1}`, x, y: LINE_LABEL_INSET, badge: true })
    })
  }
  return result
}

function areas(result: MarksLayout, points: number[], look: string | { color: string; alpha: number }) {
  result.areas.push(typeof look === 'string' ? { points, color: look } : { points, color: look.color, opacity: look.alpha })
}
