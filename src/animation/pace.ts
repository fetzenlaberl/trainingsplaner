// "Echtes Tempo" (`scene.pace`, file version 83): everybody moves at a believable speed on the way
// to the next scene. Whoever has the shorter way arrives earlier and waits; the length of the scene
// follows from the longest way. Scenes without a pace keep their fixed length, in which every
// movement takes the whole time.

import { linePath } from '../lines/arc'
import { distance, polylineLength } from '../lines/geometry'
import { FIGURE_3D_TYPES } from '../model/p3'
import type { Drill, Item, Line, Pace, Scene } from '../model/types'
import { ballOwner } from './ballOwner'
import { findPathLine } from './pathLine'
import { MOVERS } from './scenes'

/** Speeds of the players in meters per second */
export const PACES: Record<Pace, { name: string; speed: number }> = {
  jog: { name: 'Traben', speed: 3 },
  run: { name: 'Laufen', speed: 5 },
  sprint: { name: 'Sprint', speed: 7.5 },
}
export const DEFAULT_PACE: Pace = 'run'
/** The ball flies at its own speed, however fast the players run. */
const PASS_SPEED = 14
const SHOT_SPEED = 22
/** A player who passes starts running only when the ball has left his foot (seconds). */
const AFTER_PASS = 0.5
const MIN_MS = 500
const MAX_MS = 60_000
/** Smaller changes of place are no movement (meters). */
const STILL = 0.1

export function isPace(value: unknown): value is Pace {
  return typeof value === 'string' && Object.hasOwn(PACES, value)
}

type PacedScene = Pick<Scene, 'items' | 'pace'> & { lines?: Line[] }

export interface PacedTimes {
  /** Seconds the whole transition needs */
  total: number
  /** Start and end of every movement in seconds, by item id */
  times: Map<string, [number, number]>
}

const isBallLine = (line: Line | undefined) => line?.type === 'pass' || line?.type === 'shot'
const lengthOf = (line: Line) => polylineLength(linePath(line))

function computeTimes(from: PacedScene, to: PacedScene, steps: boolean): PacedTimes | null {
  if (!from.pace) return null
  const speed = PACES[from.pace].speed
  const lines = from.lines ?? []
  const lineSpeed = (line: Line) => (line.type === 'shot' ? SHOT_SPEED : line.type === 'pass' ? PASS_SPEED : speed)

  // "Schritte nacheinander": each step starts when the slowest line of the step before has ended.
  const stepped = new Map<string, [number, number]>()
  if (steps) {
    const numbered = lines.filter((l) => l.step !== null && MOVERS[l.type].length > 0)
    let start = 0
    for (const step of [...new Set(numbered.map((l) => l.step as number))].sort((a, b) => a - b)) {
      let end = start
      for (const line of numbered.filter((l) => l.step === step)) {
        const done = start + lengthOf(line) / lineSpeed(line)
        stepped.set(line.id, [start, done])
        end = Math.max(end, done)
      }
      start = end
    }
  }

  const targets = new Map(to.items.map((i) => [i.id, i]))
  const times = new Map<string, [number, number]>()
  const moves = (item: Item, target: Item, path: Line | undefined) => path !== undefined || distance(item, target) > STILL
  const balls = from.items.filter((i) => i.type === 'ball' && targets.has(i.id))
  const holders = new Map(balls.map((b) => [b.id, [ballOwner(b, from.items)?.id, ballOwner(targets.get(b.id)!, to.items)?.id] as const]))
  const passers = new Set<string>()
  for (const [before, after] of holders.values()) if (before && before !== after) passers.add(before)

  for (const item of from.items) {
    const target = targets.get(item.id)
    if (!target || !FIGURE_3D_TYPES.has(item.type)) continue
    const path = findPathLine(lines, item, target)
    if (!moves(item, target, path)) continue
    const step = path && stepped.get(path.id)
    const start = passers.has(item.id) ? AFTER_PASS : 0
    times.set(item.id, step ?? [start, start + (path ? lengthOf(path) : distance(item, target)) / speed])
  }
  for (const ball of balls) {
    const target = targets.get(ball.id)!
    const path = findPathLine(lines, ball, target)
    if (!moves(ball, target, path)) continue
    const [before, after] = holders.get(ball.id)!
    const step = path && stepped.get(path.id)
    if (before && before === after && !isBallLine(path)) {
      // Dribbling: the ball stays with its player.
      const own = times.get(before) ?? step
      if (own) times.set(ball.id, own)
      continue
    }
    if (step) {
      times.set(ball.id, step)
      continue
    }
    const seconds = path ? lengthOf(path) / lineSpeed(path) : distance(ball, target) / PASS_SPEED
    // A pass into the run arrives together with the receiver, unless the passer runs off himself.
    const arrives = after ? (times.get(after)?.[1] ?? 0) : 0
    const start = before && times.has(before) ? 0 : Math.max(0, arrives - seconds)
    times.set(ball.id, [start, start + seconds])
  }
  if (times.size === 0) return null
  return { total: Math.max(...[...times.values()].map(([, end]) => end)), times }
}

const cache = new WeakMap<object, { to: object; steps: boolean; result: PacedTimes | null }>()

/** Movements of a transition in seconds; null without a pace or when nobody moves. */
export function pacedTimes(from: PacedScene, to: PacedScene | undefined, steps: boolean): PacedTimes | null {
  if (!to || !from.pace) return null
  // Asked for every frame; scenes never change in place.
  const known = cache.get(from)
  if (known && known.to === to && known.steps === steps) return known.result
  const result = computeTimes(from, to, steps)
  cache.set(from, { to, steps, result })
  return result
}

/** The same as parts (0..1) of the scene's length. */
export function pacedWindow(paced: PacedTimes, id: string, durationMs: number): [number, number] | undefined {
  const time = paced.times.get(id)
  if (!time) return undefined
  const all = Math.max(paced.total, durationMs / 1000)
  return [time[0] / all, time[1] / all]
}

/** Scenes with a pace get the length their ways need; without movement the length stays as it is. */
export function withPacedDurations(scenes: Scene[], steps: boolean): Scene[] {
  let changed = false
  const next = scenes.map((scene, i) => {
    const paced = pacedTimes(scene, scenes[i + 1], steps)
    if (!paced) return scene
    const durationMs = Math.min(MAX_MS, Math.max(MIN_MS, Math.ceil(paced.total * 10 - 1e-6) * 100))
    if (durationMs === scene.durationMs) return scene
    changed = true
    return { ...scene, durationMs }
  })
  return changed ? next : scenes
}

/** A drill with these lengths, e.g. a template or an older file that was never edited since; the same object if they fit. */
export function withDrillDurations(drill: Drill): Drill {
  const scenes = withPacedDurations(drill.scenes, drill.stepTiming === true)
  return scenes === drill.scenes ? drill : { ...drill, scenes }
}
