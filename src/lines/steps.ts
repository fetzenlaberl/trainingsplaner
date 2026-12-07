import type { Line, StepPosition, StepShape, StepStyle } from '../model/types'

export const MAX_STEP = 99

/** Next free step number in a scene (one higher than the highest used). */
export function nextStep(lines: Pick<Line, 'step'>[]): number {
  return Math.min(MAX_STEP, lines.reduce((max, l) => Math.max(max, l.step ?? 0), 0) + 1)
}

/** Step number of the last numbered line (to give several lines the same step), or 1. */
export function sameStep(lines: Pick<Line, 'step'>[]): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    const step = lines[i].step
    if (step !== null) return step
  }
  return 1
}

/** Renumbers the numbered lines 1, 2, 3 … in their current order, closing gaps. */
export function renumberSteps<T extends Pick<Line, 'step'>>(lines: T[]): T[] {
  const ordered = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.step !== null)
    .sort((a, b) => a.line.step! - b.line.step! || a.index - b.index)
  const newSteps = new Map(ordered.map(({ index }, i) => [index, i + 1]))
  return lines.map((line, index) => (newSteps.has(index) ? { ...line, step: newSteps.get(index)! } : line))
}

export function clampStep(step: number): number {
  return Math.min(Math.max(Math.round(step), 1), MAX_STEP)
}

export const DEFAULT_STEP_STYLE: StepStyle = { fill: '#111827', text: '#ffffff', shape: 'circle', size: 1, at: 'middle' }
export const STEP_SHAPES: { value: StepShape; label: string }[] = [
  { value: 'circle', label: 'Kreis' },
  { value: 'square', label: 'Quadrat' },
  { value: 'outline', label: 'Ring' },
]
export const STEP_POSITIONS: { value: StepPosition; label: string }[] = [
  { value: 'start', label: 'Anfang' },
  { value: 'middle', label: 'Mitte' },
  { value: 'end', label: 'Ende' },
]
export const MIN_STEP_SIZE = 0.6
export const MAX_STEP_SIZE = 2.5

const COLOR = /^#[0-9a-fA-F]{6}$/

/** The look of a line's step number with defaults filled in. */
export function stepStyleOf(line: Pick<Line, 'stepStyle'>): StepStyle {
  return line.stepStyle ?? DEFAULT_STEP_STYLE
}

/** Reads a stored look leniently: unknown or broken values fall back to the defaults; the default look is left out. */
export function parseStepStyle(value: unknown): StepStyle | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const v = value as Record<string, unknown>
  const d = DEFAULT_STEP_STYLE
  const style: StepStyle = {
    fill: typeof v.fill === 'string' && COLOR.test(v.fill) ? v.fill : d.fill,
    text: typeof v.text === 'string' && COLOR.test(v.text) ? v.text : d.text,
    shape: STEP_SHAPES.some((s) => s.value === v.shape) ? (v.shape as StepShape) : d.shape,
    size: typeof v.size === 'number' && Number.isFinite(v.size) ? Math.min(Math.max(v.size, MIN_STEP_SIZE), MAX_STEP_SIZE) : d.size,
    at: STEP_POSITIONS.some((p) => p.value === v.at) ? (v.at as StepPosition) : d.at,
  }
  return isDefaultStepStyle(style) ? undefined : style
}

export function isDefaultStepStyle(style: StepStyle): boolean {
  const d = DEFAULT_STEP_STYLE
  return style.fill === d.fill && style.text === d.text && style.shape === d.shape && style.size === d.size && style.at === d.at
}

/** A line with a changed step look (the default look is stored as nothing). */
export function withStepStyle<T extends Line>(line: T, change: Partial<StepStyle>): T {
  const next = parseStepStyle({ ...stepStyleOf(line), ...change })
  const { stepStyle: _old, ...rest } = line
  return (next ? { ...rest, stepStyle: next } : rest) as T
}
