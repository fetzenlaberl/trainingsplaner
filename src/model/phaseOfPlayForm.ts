// Small rules of the Phase-of-Play dialog (kept apart from the builder core in phaseOfPlay.ts).

import { defaultPhaseOptions, type PhaseArea, type PhaseOptions, type PhaseTarget } from './phaseOfPlay'

/**
 * New part of the pitch: the values that depend on it (block height, ball start, targets) start
 * again from `defaultPhaseOptions`; both teams, labels and names stay as chosen.
 */
export function changePhaseArea(options: PhaseOptions, area: PhaseArea): PhaseOptions {
  const defaults = defaultPhaseOptions(area)
  return {
    ...defaults,
    title: options.title,
    attack: options.attack,
    defence: options.defence,
    labels: options.labels,
    nameStyle: options.nameStyle,
  }
}

/** Mini goals and cone goals come in a number (2–4); the other targets have none. */
export function targetHasCount(target: PhaseTarget): boolean {
  return target === 'miniGoals' || target === 'coneGoals'
}

export const MIN_TARGET_COUNT = 2
export const MAX_TARGET_COUNT = 4

export function clampTargetCount(count: number): number {
  return Math.min(MAX_TARGET_COUNT, Math.max(MIN_TARGET_COUNT, Math.round(count)))
}
