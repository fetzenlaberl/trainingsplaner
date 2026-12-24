// "Abspielen" without scenes: a drill with one scene and numbered lines (①②③) plays step by step.
// Without any numbers all arrows run at the same time, as "+ Szene" would move them.
// The scenes for it are only made for showing (as "Szenen aus Schritten" would make them); the
// drill itself stays as drawn. Drills with several scenes play as they are.

import type { Scene } from '../model/types'
import { withPacedDurations } from './pace'
import { movingSteps, MOVERS, nextSceneFrom, scenesFromSteps } from './scenes'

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
  /** No numbers: all arrows run at the same time */
  together?: true
}

const NONE: StepPlay = { scenes: null, still: [] }
const MIN_MOVE = 0.05

/** Something is at another place afterwards. */
function moves(from: Scene, to: Scene): boolean {
  const before = new Map(from.items.map((item) => [item.id, item]))
  return to.items.some((item) => {
    const old = before.get(item.id)
    return !!old && Math.hypot(item.x - old.x, item.y - old.y) > MIN_MOVE
  })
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
    const next = nextSceneFrom(scene)
    return moves(scene, next) ? { scenes: withPacedDurations([scene, { ...next, ...same }], steps), still: [], together: true } : NONE
  }
  const made = scenesFromSteps(scene)
  const still: StillStep[] = []
  const scenes: Scene[] = []
  numbers.forEach((step, i) => {
    if (moves(made[i], made[i + 1])) {
      scenes.push({ ...made[i], ...same })
      return
    }
    const types = new Set(scene.lines.filter((l) => l.step === step).flatMap((l) => (l.type === 'dribble' ? (['player'] as const) : MOVERS[l.type])))
    still.push({ step, missing: types.has('ball') && types.has('player') ? 'both' : types.has('ball') ? 'ball' : 'player' })
  })
  if (scenes.length === 0) return { scenes: null, still }
  scenes.push({ ...made[made.length - 1], ...same })
  return { scenes: withPacedDurations(scenes, steps), still }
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

/** "Schritt 3: kein Ball am Anfang der Linie"; several steps are put together. */
export function stillText(still: StillStep[]): string | null {
  if (still.length === 0) return null
  const kinds = new Set(still.map((s) => s.missing))
  const missing = MISSING[kinds.size === 1 ? still[0].missing : 'both']
  const numbers = still.map((s) => s.step)
  const list = numbers.length === 1 ? `Schritt ${numbers[0]}` : `Schritte ${numbers.slice(0, -1).join(', ')} und ${numbers[numbers.length - 1]}`
  return `${list}: ${missing} am Anfang der Linie`
}
