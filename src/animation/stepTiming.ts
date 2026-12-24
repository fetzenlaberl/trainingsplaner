// Timing inside one scene transition.
// "Schritte nacheinander": movements along numbered lines run in the order of their step numbers
// (all ① together, then ②, …). A step lasts as long as its longest way takes; the ball on a pass or
// shot is three times as fast as a player. Lines without a number, and items without a line, use the
// whole transition as before.
// "Blickrichtung": players look where they run while moving.

import { linePath } from '../lines/arc'
import { distance, polylineLength } from '../lines/geometry'
import type { Item, Line, Scene } from '../model/types'
import { MOVERS } from './scenes'

/** Options for playing a transition. */
export interface MotionOptions {
  /** Numbered lines run one step after the other */
  steps?: boolean
  /** Players turn in the direction they run while moving */
  face?: boolean
  /** Standing realistic players show what they are doing */
  pose?: boolean
}

/** Running players and dribbling (meters per second, as it looks good in the animation). */
export const RUN_SPEED = 5
/** A ball on a pass or shot is this much faster than a player. */
export const BALL_FACTOR = 3

const isBallLine = (line: Line) => line.type === 'pass' || line.type === 'shot'
const lineLength = (line: Line) => polylineLength(linePath(line))
/** Time the movement along a line takes, in "player meters". */
const lineCost = (line: Line) => Math.max(0.001, lineLength(line) / (isBallLine(line) ? BALL_FACTOR : 1))

/** Numbered lines that move something, grouped by step number in order. */
function stepGroups(lines: Line[]): Line[][] {
  const moving = lines.filter((l) => l.step !== null && MOVERS[l.type].length > 0)
  const steps = [...new Set(moving.map((l) => l.step as number))].sort((a, b) => a - b)
  return steps.map((step) => moving.filter((l) => l.step === step))
}

/**
 * Time window (0..1) of every numbered line: steps follow each other, each as long as its slowest
 * line; inside a step every line starts together and ends after its own time (a pass arrives first).
 */
export function lineWindows(lines: Line[]): Map<string, [number, number]> {
  const groups = stepGroups(lines)
  const costs = groups.map((g) => Math.max(...g.map(lineCost)))
  const total = costs.reduce((a, b) => a + b, 0)
  const windows = new Map<string, [number, number]>()
  let start = 0
  groups.forEach((group, i) => {
    const share = costs[i] / total
    for (const line of group) windows.set(line.id, [start, start + (share * lineCost(line)) / costs[i]])
    start += share
  })
  return windows
}

/** Progress inside a window: 0 before it starts, 1 after it ends. */
export function windowProgress(t: number, [start, end]: [number, number]): number {
  if (end <= start) return t >= end ? 1 : 0
  return Math.min(1, Math.max(0, (t - start) / (end - start)))
}

/** Part of the movement used to turn into the running direction and back again at the end. */
const TURN_SHARE = 0.15
/** Players moving less than this (meters) keep their own facing. */
const MIN_FACE_DISTANCE = 1

/** On long ways turning takes no longer than this (seconds). */
const TURN_SECONDS = 0.35
export const turnShare = (seconds: number) => Math.min(TURN_SHARE, TURN_SECONDS / Math.max(0.01, seconds))

/** How much a moving player looks in the running direction (0..1): turns in at the start, back at the end. */
export function faceWeight(p: number, share = TURN_SHARE): number {
  if (p <= 0 || p >= 1) return 0
  return Math.min(1, p / share, (1 - p) / share)
}

/** People drawn with a direction (the others look the same from every side). */
const FACING_TYPES: ReadonlySet<Item['type']> = new Set(['player', 'figure', 'refereeFigure', 'assistantFigure'])

export function shouldFace(item: Item, target: Item): boolean {
  return FACING_TYPES.has(item.type) && distance(item, target) >= MIN_FACE_DISTANCE
}

/** Running direction (degrees, 0–360) from one point to the next; null if they are the same. */
export function headingBetween(a: { x: number; y: number }, b: { x: number; y: number }): number | null {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (Math.hypot(dx, dy) < 1e-6) return null
  return (((Math.atan2(dy, dx) * 180) / Math.PI) % 360 + 360) % 360
}

/** Shortest and longest scene length "⏱ Dauer passend" suggests (ms). */
export const MIN_SUGGESTED_MS = 1000
export const MAX_SUGGESTED_MS = 10_000

/**
 * Scene length that fits the ways in it: with steps one after the other the steps add up,
 * otherwise the longest way counts. Rounded up to half seconds.
 */
export function suggestedDuration(from: Scene, to: Scene | undefined, steps: boolean, findPath: (lines: Line[], a: Item, b: Item) => Line | undefined): number {
  if (!to) return from.durationMs
  const targets = new Map(to.items.map((i) => [i.id, i]))
  const windows = steps ? lineWindows(from.lines) : null
  let free = 0
  for (const item of from.items) {
    const target = targets.get(item.id)
    if (!target) continue
    const path = findPath(from.lines, item, target)
    if (path && windows?.has(path.id)) continue
    const meters = path ? lineLength(path) : distance(item, target)
    const ballFast = path && isBallLine(path) && item.type === 'ball'
    free = Math.max(free, meters / (ballFast ? BALL_FACTOR : 1))
  }
  const stepped = steps ? stepGroups(from.lines).reduce((sum, g) => sum + Math.max(...g.map(lineCost)), 0) : 0
  const seconds = Math.max(free, stepped) / RUN_SPEED
  const ms = Math.ceil((seconds * 1000) / 500) * 500
  return Math.min(MAX_SUGGESTED_MS, Math.max(MIN_SUGGESTED_MS, ms))
}
