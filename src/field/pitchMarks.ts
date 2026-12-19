import { PITCH, type FieldType } from './dimensions'
import type { GridLabel, PitchMarks } from './pitchStyle'

/* Pressing marks of the pitch: lines, zones and the defensive funnel (independent of the grid). */

export const PRESS_COLORS = { attack: '#eb3b3b', middle: '#f2c94c', defence: '#22c55e', funnel: '#f59e0b' }
/** Opacity of the pressing areas */
export const MARKS_OPACITY = 0.5
/** Distance of the line labels from the touchline (meters) */
const LINE_LABEL_INSET = 4

export interface MarkLine {
  points: number[]
  color: string
}
export interface MarkArea {
  /** Flat list x1, y1, x2, y2 … in meters */
  points: number[]
  color: string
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
 * trapezoid in the own third of the whole pitch: wide at the border to the opponent's attacking third,
 * goal-area wide at the penalty area line.
 */
export function marksLayout(marks: PitchMarks, fieldType: FieldType): MarksLayout {
  const range = marksRange(fieldType)
  const result: MarksLayout = { areas: [], lines: [], labels: [] }
  if (!range) return result
  const { length, width, penaltyAreaDepth, goalAreaWidth } = PITCH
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
    // The funnel sits at the own goal of the whole pitch: wide end a third in, narrow end at the penalty area line.
    const wideX = right ? length / 3 : length - length / 3
    const narrowX = right ? penaltyAreaDepth : length - penaltyAreaDepth
    const mid = width / 2
    const half = goalAreaWidth / 2
    if (marks.funnel === 'center') {
      areas(result, [wideX, 0, wideX, width, narrowX, mid + half, narrowX, mid - half], PRESS_COLORS.funnel)
    } else {
      areas(result, [wideX, 0, narrowX, 0, narrowX, mid - half], PRESS_COLORS.funnel)
      areas(result, [wideX, width, narrowX, width, narrowX, mid + half], PRESS_COLORS.funnel)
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

function areas(result: MarksLayout, points: number[], color: string) {
  result.areas.push({ points, color })
}
