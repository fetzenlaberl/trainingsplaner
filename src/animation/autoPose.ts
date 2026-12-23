// "Haltung automatisch" (`drill.autoPose`, file version 84): while the animation plays, a standing
// realistic player shows what he is doing – running, sprinting, dribbling, passing, shooting or
// receiving. A pose chosen by hand stays, and the drill itself is not changed.

import { distance, polylineLength } from '../lines/geometry'
import { linePath } from '../lines/arc'
import type { Item, Line, Scene } from '../model/types'
import { realPoseOf, withRealPose } from '../realfigures/figureList'
import { ballOwner } from './ballOwner'
import { pacedTimes, pacedWindow } from './pace'
import { findPathLine } from './pathLine'
import { headingBetween, lineWindows } from './stepTiming'

/** Way of an item in a transition; times in seconds from its start */
export interface Way {
  from: Item
  to: Item
  path: Line | undefined
  /** Part of the transition in which it moves; missing = the whole */
  window: [number, number] | undefined
  start: number
  end: number
}

/** Ways of all items that are in both scenes. */
export function sceneWays(from: Scene, to: Scene, steps: boolean): Way[] {
  const targets = new Map(to.items.map((item) => [item.id, item]))
  const paced = pacedTimes(from, to, steps)
  const windows = steps && !from.pace ? lineWindows(from.lines) : null
  const seconds = from.durationMs / 1000
  return from.items.flatMap((item) => {
    const target = targets.get(item.id)
    if (!target) return []
    const path = findPathLine(from.lines, item, target)
    // With "Schritte nacheinander" an item on a numbered line moves only in the time of its step.
    // With a pace everybody needs the time of his own way.
    const window = paced ? pacedWindow(paced, item.id, from.durationMs) : path ? windows?.get(path.id) : undefined
    const [start, end] = window ?? [0, 1]
    return [{ from: item, to: target, path, window, start: start * seconds, end: end * seconds }]
  })
}

export interface AutoPose {
  real: NonNullable<Item['real']>
  /** Looks towards the ball's way while passing and receiving */
  heading?: number
  /** Turns even without "Blickrichtung" (a dive must go to the right side) */
  turn?: true
}

/** From this speed (m/s) on the sprint is shown. */
const SPRINT_FROM = 6
/** Shorter ways are only a step aside (meters). */
export const MIN_WAY = 1
/** How long the kick is shown, and the receiving before and after the ball arrives (seconds) */
const KICK = 0.45
const RECEIVE_BEFORE = 0.25
const RECEIVE_AFTER = 0.3

export const metersOf = ({ from, to, path }: Way) => (path ? polylineLength(linePath(path)) : distance(from, to))

/** Poses of all standing realistic players at `time` (seconds since the transition started). */
export function autoPoses(ways: Way[], time: number): Map<string, AutoPose> {
  const poses = new Map<string, AutoPose>()
  const players = ways.filter((w) => realPoseOf(w.from) === 'stehen')
  if (players.length === 0) return poses
  const before = ways.map((w) => w.from)
  const after = ways.map((w) => w.to)
  const balls = ways
    .filter((w) => w.from.type === 'ball' && metersOf(w) >= MIN_WAY)
    .map((way) => ({ way, giver: ballOwner(way.from, before)?.id, taker: ballOwner(way.to, after)?.id }))

  for (const way of players) {
    const { from } = way
    const show = (pose: string, heading?: number | null) => {
      const real = withRealPose(from.real!, pose)
      if (real) poses.set(from.id, { real, ...(heading != null ? { heading } : {}) })
    }
    const line = (ball: Way) => ball.path?.type
    const kicked = (b: (typeof balls)[number]) => b.giver !== b.taker || line(b.way) === 'pass' || line(b.way) === 'shot'

    const given = balls.find((b) => b.giver === from.id && kicked(b) && time >= b.way.start && time < b.way.start + KICK)
    if (given) {
      show(from.p3?.act === 'header' ? 'kopfball' : line(given.way) === 'shot' ? 'schuss' : 'passen', headingBetween(given.way.from, given.way.to))
      continue
    }
    const taken = balls.find((b) => b.taker === from.id && b.giver !== from.id && time >= b.way.end - RECEIVE_BEFORE && time < b.way.end + RECEIVE_AFTER)
    if (taken) {
      show('annahme', headingBetween(taken.way.to, taken.way.from))
      continue
    }
    const meters = metersOf(way)
    if (meters < MIN_WAY || time <= way.start || time >= way.end) continue
    if (balls.some((b) => b.giver === from.id && b.taker === from.id && !kicked(b))) show('dribbeln')
    else show(meters / Math.max(0.01, way.end - way.start) >= SPRINT_FROM ? 'sprint' : 'traben')
  }
  return poses
}
