// Changing the kind of a drawn line afterwards (e.g. a pass into a run).

import type { Line, LineType } from '../model/types'
import { hasBallHeight } from './ballHeight'
import { isFreehand } from './freehand'
import { defaultPattern } from './styles'

/** Kinds a straight or bent line can be switched between (freehand strokes keep theirs). */
export const CHANGEABLE_LINE_TYPES: LineType[] = ['pass', 'run', 'dribble', 'shot', 'line']

export const LINE_TYPE_NAMES: Partial<Record<LineType, string>> = {
  pass: 'Pass',
  run: 'Laufweg',
  dribble: 'Dribbling',
  shot: 'Schuss',
  line: 'Linie',
}

export function canChangeType(line: Pick<Line, 'type'>): boolean {
  return !isFreehand(line.type)
}

/**
 * The line as another kind. The pattern follows the new kind (a pass becomes a dashed run)
 * unless it was changed by hand; a ball height only stays on passes and shots.
 * Color, weight, points, ends and the step number stay.
 */
export function changeLineType(line: Line, type: LineType): Line {
  if (line.type === type || !canChangeType(line) || !CHANGEABLE_LINE_TYPES.includes(type)) return line
  const next: Line = { ...line, type }
  if (line.pattern === defaultPattern(line.type)) next.pattern = defaultPattern(type)
  if (!hasBallHeight(type)) delete next.height
  return next
}
