// "Abspielen" without scenes: a drill with one scene and numbered lines (①②③) plays step by step.
// Without any numbers all arrows run at the same time, as "+ Szene" would move them; an arrow that
// begins where another one brings the ball or player follows after it.
// The scenes for it are only made for showing (as "Szenen aus Schritten" would make them); the
// drill itself stays as drawn. Drills with several scenes play as they are.

import { distance } from '../lines/geometry'
import { clampStep } from '../lines/steps'
import type { Line, Scene } from '../model/types'
import { withPacedDurations } from './pace'
import { ATTACH_DISTANCE, CHAIN_DISTANCE, movingSteps, MOVERS, nextSceneFrom, scenesFromSteps } from './scenes'

export interface StillStep {
  step: number
  /** What is missing at the start of its line */
  missing: 'ball' | 'player' | 'both'
}

export interface StepPlay {
  /** Scenes to play, or null when no step moves anything */
  scenes: Scene[] | null
  /** Steps in which nothing moves: left out while playing */
  still: StillStep[]
  /** No numbers: all arrows run at the same time, or one after the other where they join */
  order?: 'together' | 'joined'
  /** Ids of all arrows that move nothing (of the steps left out and single ones): the note in the time line means these */
  idle: string[]
}

const NONE: StepPlay = { scenes: null, still: [], idle: [] }
const MIN_MOVE = 0.05

/** Ids of everything that is at another place afterwards. */
function movedIds(from: Scene, to: Scene): string[] {
  const before = new Map(from.items.map((item) => [item.id, item]))
  return to.items
    .filter((item) => {
      const old = before.get(item.id)
      return !!old && Math.hypot(item.x - old.x, item.y - old.y) > MIN_MOVE
    })
    .map((item) => item.id)
}
const moves = (from: Scene, to: Scene) => movedIds(from, to).length > 0

/** A dribble without a ball waits when a pass still to come ends there. */
function waitsForBall(line: Line, scene: Scene, pending: Line[]): boolean {
  if (line.type !== 'dribble') return false
  const start = line.points[0]
  if (scene.items.some((i) => i.type === 'ball' && distance(i, start) <= ATTACH_DISTANCE)) return false
  return pending.some((l) => l.type === 'pass' && distance(l.points[l.points.length - 1], start) <= ATTACH_DISTANCE)
}

/**
 * Arrows without numbers in the order in which they can run: first all that have a player or ball
 * at their start, then those that begin where the first ones ended, and so on. Every arrow runs once.
 */
function joinedRounds(scene: Scene): { rounds: { from: Scene; own: Line[] }[]; end: Scene; idle: string[] } {
  let pending = scene.lines.filter((l) => MOVERS[l.type].length > 0)
  let current = scene
  const rounds: { from: Scene; own: Line[] }[] = []
  /** Moved in an earlier round: later arrows only go on with these, nobody standing by joins in */
  const brought = new Set<string>()
  for (;;) {
    const run = (wait: boolean) => {
      const own: Line[] = []
      let after = current
      for (const line of pending) {
        const waits = waitsForBall(line, current, pending)
        if (wait && waits) continue
        const next = nextSceneFrom({ ...current, lines: [...own, line] })
        const ids = movedIds(after, next)
        if (ids.length === 0 || (rounds.length > 0 && !waits && !ids.some((id) => brought.has(id)))) continue
        own.push(line)
        after = next
      }
      return { own, after }
    }
    let round = run(true)
    // the pass it waits for never comes
    if (round.own.length === 0) round = run(false)
    if (round.own.length === 0) break
    rounds.push({ from: current, own: round.own })
    for (const id of movedIds(current, round.after)) brought.add(id)
    pending = pending.filter((l) => !round.own.includes(l))
    current = round.after
  }
  return { rounds, end: current, idle: pending.map((l) => l.id) }
}

/** The rounds as scenes for playing (and for "Szenen aus Schritten"), with the end positions last. */
export function joinedScenes(scene: Scene): { scenes: Scene[]; idle: string[] } {
  const { rounds, end, idle } = joinedRounds(scene)
  if (rounds.length === 0) return { scenes: [], idle }
  const fixed = scene.lines.filter((l) => l.locked === true)
  const later = new Set(rounds.slice(1).flatMap((r) => r.own))
  const scenes = rounds.map(({ from, own }, i) => ({
    ...from,
    // the first scene also shows everything that never moves
    lines: i === 0 ? scene.lines.filter((l) => l.locked === true || !later.has(l)) : [...fixed, ...own.filter((l) => l.locked !== true)],
  }))
  return { scenes: [...scenes, { ...end, lines: fixed }], idle }
}

const orders = new WeakMap<Scene, Map<string, number>>()

/**
 * Step number for every arrow (by line id) of a scene without numbers whose arrows join; empty when
 * there are numbers already, when everything runs at once, or when there are more rounds than numbers.
 */
export function joinedOrder(scene: Scene): Map<string, number> {
  let order = orders.get(scene)
  if (!order) {
    const rounds = movingSteps(scene).length === 0 ? joinedRounds(scene).rounds : []
    order = new Map(rounds.length > 1 && clampStep(rounds.length) === rounds.length ? rounds.flatMap(({ own }, i) => own.map((l) => [l.id, i + 1] as const)) : [])
    orders.set(scene, order)
  }
  return order
}

/** Arrows of one step that move nothing; `shown` is the scene of this step. */
function idleInStep(shown: Scene, lines: Line[]): string[] {
  const own: Line[] = []
  const idle: string[] = []
  let after = shown
  for (const line of lines) {
    own.push(line)
    const next = nextSceneFrom({ ...shown, lines: own }, CHAIN_DISTANCE)
    if (!moves(after, next)) idle.push(line.id)
    after = next
  }
  return idle
}

function make(scene: Scene, steps: boolean): StepPlay {
  const numbers = movingSteps(scene)
  // Caption, camera and the camera of the 3D figures stay the same all the way through.
  const same = {
    ...(scene.caption !== undefined ? { caption: scene.caption } : {}),
    ...(scene.camera ? { camera: scene.camera } : {}),
    ...(scene.p3 ? { p3: scene.p3 } : {}),
  }
  if (numbers.length === 0) {
    const { scenes, idle } = joinedScenes(scene)
    if (scenes.length === 0) return NONE
    return { scenes: withPacedDurations(scenes.map((s) => ({ ...s, ...same })), steps), still: [], order: scenes.length > 2 ? 'joined' : 'together', idle }
  }
  const made = scenesFromSteps(scene)
  const still: StillStep[] = []
  const scenes: Scene[] = []
  const idle: string[] = []
  numbers.forEach((step, i) => {
    // Arrows without a number run together with the first step.
    idle.push(...idleInStep(made[i], made[i].lines.filter((l) => MOVERS[l.type].length > 0 && (l.step === step || (i === 0 && l.step === null)))))
    if (moves(made[i], made[i + 1])) {
      scenes.push({ ...made[i], ...same })
      return
    }
    const types = new Set(scene.lines.filter((l) => l.step === step).flatMap((l) => (l.type === 'dribble' ? (['player'] as const) : MOVERS[l.type])))
    still.push({ step, missing: types.has('ball') && types.has('player') ? 'both' : types.has('ball') ? 'ball' : 'player' })
  })
  if (scenes.length === 0) return { scenes: null, still, idle }
  scenes.push({ ...made[made.length - 1], ...same })
  return { scenes: withPacedDurations(scenes, steps), still, idle }
}

/** The result belongs to the scene object: it is asked for with every frame. */
const memory = new WeakMap<Scene, Partial<Record<'on' | 'off', StepPlay>>>()

/** Playing the arrows of a drill with a single scene; nothing for all other drills. */
export function stepPlay(scenes: Scene[], steps: boolean): StepPlay {
  if (scenes.length !== 1) return NONE
  const known = memory.get(scenes[0]) ?? {}
  const key = steps ? 'on' : 'off'
  const result = known[key] ?? make(scenes[0], steps)
  memory.set(scenes[0], { ...known, [key]: result })
  return result
}

/** The scenes the animation runs through: the drill's own ones, or its steps when it has only one scene. */
export function playScenes(scenes: Scene[], steps: boolean): Scene[] {
  return stepPlay(scenes, steps).scenes ?? scenes
}

const MISSING = { ball: 'kein Ball', player: 'kein Spieler', both: 'kein Ball oder Spieler' }

/** "2 Pfeile bewegen nichts" for arrows without numbers. */
export function idleText(count: number, further = false): string | null {
  if (count === 0) return null
  return count === 1 ? `1 ${further ? 'weiterer ' : ''}Pfeil bewegt nichts` : `${count} ${further ? 'weitere ' : ''}Pfeile bewegen nichts`
}

/** "Schritt 3: kein Ball am Anfang der Linie"; several steps are put together. */
export function stillText(still: StillStep[]): string | null {
  if (still.length === 0) return null
  const kinds = new Set(still.map((s) => s.missing))
  const missing = MISSING[kinds.size === 1 ? still[0].missing : 'both']
  const numbers = still.map((s) => s.step)
  const list = numbers.length === 1 ? `Schritt ${numbers[0]}` : `Schritte ${numbers.slice(0, -1).join(', ')} und ${numbers[numbers.length - 1]}`
  return `${list}: ${missing} am Anfang der Linie`
}

/** The note in the time line: steps left out first, then single arrows of other steps. */
export function playNote(scenes: Scene[], play: StepPlay): string | null {
  const left = new Set(play.still.map((s) => s.step))
  const single = (scenes[0]?.lines ?? []).filter((l) => play.idle.includes(l.id) && !(l.step !== null && left.has(l.step))).length
  const texts = [stillText(play.still), idleText(single, play.still.length > 0)].filter((t) => t !== null)
  return texts.length ? texts.join(' · ') : null
}
