// Small rules of the Phase-of-Play dialog (kept apart from the builder core in phaseOfPlay.ts).

import { defaultPhaseOptions, type PhaseArea, type PhaseOptions, type PhaseTarget } from './phaseOfPlay'

/**
 * New part of the pitch: the values that depend on it (block height, ball start, targets) start
 * again from `defaultPhaseOptions`; title, both teams (with their number of players), jokers,
 * labels and names stay as chosen.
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
    jokers: options.jokers,
    jokerPlace: options.jokerPlace,
    ballSide: options.ballSide,
    buildUp: options.buildUp,
    sequence: options.sequence,
    phases: options.phases,
    rules: options.rules,
    zones: options.zones,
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

/** The line of the description with the game form, e.g. "Spielform: 8 + TW gegen 6 plus 2 Joker …". */
export function gameFormLine(description: string): string {
  return description.split('\n').find((line) => line.startsWith('Spielform:')) ?? ''
}
