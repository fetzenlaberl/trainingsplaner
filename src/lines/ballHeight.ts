// Ball flight height of pass and shot lines: flat (on the ground), half high (chip) or high
// (long ball, cross). The ball flies a parabola; its top lies in the middle of the line and
// grows with the length of the line, up to a limit.

import type { BallHeight, LineType } from '../model/types'

export const BALL_HEIGHTS: BallHeight[] = ['flat', 'mid', 'high']

export const BALL_HEIGHT_LABELS: Record<BallHeight, string> = {
  flat: 'Flach',
  mid: 'Halbhoch',
  high: 'Hoch',
}

/** Share of the line length the ball rises to, and the highest top in meters. */
const APEX: Record<BallHeight, { share: number; max: number }> = {
  flat: { share: 0, max: 0 },
  mid: { share: 0.12, max: 3 },
  high: { share: 0.25, max: 12 },
}

/** Only passes and shots can be played through the air. */
export function hasBallHeight(type: LineType): boolean {
  return type === 'pass' || type === 'shot'
}

/** Top of the flight in meters for a line of this length. */
export function apexHeight(height: BallHeight | undefined, length: number): number {
  const apex = APEX[height ?? 'flat']
  return Math.min(apex.share * length, apex.max)
}

/** Height of the ball in meters at progress t (0..1) along the line: 0 at both ends, the top in the middle. */
export function ballHeightAt(height: BallHeight | undefined, length: number, t: number): number {
  const c = Math.min(Math.max(t, 0), 1)
  return 4 * apexHeight(height, length) * c * (1 - c)
}

/** How much larger the ball looks in the flat view at a height (1 on the ground, about 1.6 at 12 m). */
export function ballLiftScale(lift: number): number {
  return 1 + Math.min(lift, 12) * 0.05
}
