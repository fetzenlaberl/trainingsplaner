// "Schritte nacheinander": inside one scene transition, movements along numbered lines run in
// the order of their step numbers (all ① together, then ②, …). Lines without a number, and items
// without a line, use the whole transition as before.

import type { Line } from '../model/types'
import { MOVERS } from './scenes'

/** Options for playing a transition. */
export interface MotionOptions {
  /** Numbered lines run one step after the other */
  steps?: boolean
}

/** Time window (0..1) of each step number that moves something in this scene. */
export function stepWindows(lines: Line[]): Map<number, [number, number]> {
  const steps = [...new Set(lines.filter((l) => l.step !== null && MOVERS[l.type].length > 0).map((l) => l.step as number))].sort((a, b) => a - b)
  return new Map(steps.map((step, i) => [step, [i / steps.length, (i + 1) / steps.length]]))
}

/** Progress inside a window: 0 before it starts, 1 after it ends. */
export function windowProgress(t: number, [start, end]: [number, number]): number {
  if (end <= start) return t >= end ? 1 : 0
  return Math.min(1, Math.max(0, (t - start) / (end - start)))
}
