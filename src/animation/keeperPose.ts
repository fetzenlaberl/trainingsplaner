// The goalkeeper's part of "Haltung automatisch": a realistic goalkeeper in the pose "Bereit"
// dives, catches a high ball or goes down for a flat one, then holds the ball safely until he
// throws it out. What he does carries on into the next scene.

import { distance } from '../lines/geometry'
import type { Item, Line, Scene } from '../model/types'
import { realPoseOf, withRealPose } from '../realfigures/figureList'
import { MIN_WAY, metersOf, sceneWays, type AutoPose, type Way } from './autoPose'
import { ballOwner, ballReach } from './ballOwner'
import { headingBetween } from './stepTiming'

export interface KeeperPose extends AutoPose {
  /** The ball in his arms belongs to the picture; the drawn one is hidden meanwhile */
  holds?: string
}

/** What a goalkeeper takes along into the next scene */
interface Carried {
  /** Ball he holds */
  ball?: string
  /** Save still shown for `left` seconds */
  save?: AutoPose
  left: number
}
type KeeperState = Map<string, Carried>

/** A shot counts for the goalkeeper nearest to its end, up to this distance (meters). */
const NEAR = 8
/** How long the save is shown before the ball arrives, after a goal, and before the ball lies in his arms; and the throw (seconds) */
const SAVE_BEFORE = 0.35
const SAVE_AFTER = 0.5
const CATCH_AFTER = 0.25
const THROW = 0.5

const inAir = (line: Line | undefined) => line?.height === 'mid' || line?.height === 'high'
const isReady = (item: Item) => realPoseOf(item) === 'tw_bereit'

function saveOf(keeper: Item, shot: Way): AutoPose | undefined {
  const pose = distance(keeper, shot.to) > ballReach(keeper, shot.to) ? 'tw_hecht' : inAir(shot.path) ? 'tw_fangen' : 'tw_flach'
  const real = withRealPose(keeper.real!, pose)
  if (!real) return undefined
  if (pose !== 'tw_hecht') return { real, heading: headingBetween(shot.to, shot.from) ?? undefined }
  // The pictures show a dive to his left hand; turned like this it goes towards the ball.
  const side = headingBetween(keeper, shot.to) ?? keeper.rotation
  return { real, heading: (side + 90) % 360, turn: true }
}

/** Everything one goalkeeper does in a transition of `seconds`: his pose at `time`, or what he takes along at the end. */
function follow(keeper: Item, ways: Way[], ready: Item[], start: Carried | undefined) {
  const before = ways.map((w) => w.from)
  const after = ways.map((w) => w.to)
  const balls = ways.filter((w) => w.from.type === 'ball' && metersOf(w) >= MIN_WAY)
  const has = (way: Way) => way.from.id === start?.ball || ballOwner(way.from, before)?.id === keeper.id
  const gets = (way: Way) => ballOwner(way.to, after)?.id === keeper.id
  const given = balls.find((w) => has(w) && (!gets(w) || w.path?.type === 'pass' || w.path?.type === 'shot'))
  const nearest = (way: Way) =>
    ready.reduce<Item | undefined>((best, k) => (distance(k, way.to) <= NEAR && (!best || distance(k, way.to) < distance(best, way.to)) ? k : best), undefined)
  const incoming = balls.find((w) => w !== given && !has(w) && (w.path?.type === 'shot' ? nearest(w)?.id === keeper.id : w.path?.type === 'pass' && inAir(w.path) && gets(w)))
  return { given, incoming, caught: incoming !== undefined && gets(incoming), save: incoming && saveOf(keeper, incoming) }
}

const holding = (keeper: Item, ball: string): KeeperPose | undefined => {
  const real = withRealPose(keeper.real!, 'tw_halten')
  return real && { real, holds: ball }
}

/** Poses of all ready goalkeepers at `time` (seconds since the transition started). */
export function keeperPoses(ways: Way[], time: number, start: KeeperState): Map<string, KeeperPose> {
  const poses = new Map<string, KeeperPose>()
  const ready = ways.map((w) => w.from).filter(isReady)
  for (const keeper of ready) {
    const carried = start.get(keeper.id)
    const { given, incoming, caught, save } = follow(keeper, ways, ready, carried)
    const pose = (): KeeperPose | undefined => {
      if (given && given.path?.type !== 'shot' && time >= given.start && time < given.start + THROW) {
        const real = withRealPose(keeper.real!, 'tw_abwurf')
        return real && { real, heading: headingBetween(given.from, given.to) ?? undefined }
      }
      if (incoming && save && time >= incoming.start) {
        if (time < incoming.end - SAVE_BEFORE) return { real: keeper.real!, heading: headingBetween(keeper, incoming.from) ?? undefined }
        if (time < incoming.end + (caught ? CATCH_AFTER : SAVE_AFTER)) return save
        if (caught) return holding(keeper, incoming.from.id)
      }
      if (carried?.save && time < carried.left) return carried.save
      return carried?.ball && !(given && time >= given.start) ? holding(keeper, carried.ball) : undefined
    }
    const shown = pose()
    if (shown) poses.set(keeper.id, shown)
  }
  return poses
}

function carriedOn(ways: Way[], seconds: number, start: KeeperState): KeeperState {
  const next: KeeperState = new Map()
  const ready = ways.map((w) => w.from).filter(isReady)
  for (const way of ways) {
    // A pose chosen by hand in the next scene counts.
    if (!isReady(way.from) || !isReady(way.to)) continue
    const carried = start.get(way.from.id)
    const { given, incoming, caught, save } = follow(way.from, ways, ready, carried)
    const held = caught ? incoming!.from.id : given ? undefined : carried?.ball
    const ball = held !== undefined && ways.some((w) => w.from.id === held) ? held : undefined
    const left = incoming ? incoming.end + (caught ? CATCH_AFTER : SAVE_AFTER) - seconds : 0
    if (ball !== undefined || left > 0) next.set(way.from.id, { ...(ball !== undefined ? { ball } : {}), ...(save && left > 0 ? { save } : {}), left })
  }
  return next
}

const cache = new WeakMap<Scene[], { steps: boolean; states: KeeperState[] }>()

/** What the goalkeepers bring into every scene. */
export function keeperStates(scenes: Scene[], steps: boolean): KeeperState[] {
  // Asked for every frame; scenes never change in place.
  const known = cache.get(scenes)
  if (known && known.steps === steps) return known.states
  const states: KeeperState[] = [new Map()]
  for (let i = 0; i < scenes.length - 1; i++) {
    const some = scenes[i].items.some(isReady)
    states.push(some ? carriedOn(sceneWays(scenes[i], scenes[i + 1], steps), scenes[i].durationMs / 1000, states[i]) : new Map())
  }
  cache.set(scenes, { steps, states })
  return states
}

/** The last scene stands still: the ball stays in his arms, a beaten goalkeeper stays in the dive. */
export function finalKeeperPoses(items: Item[], start: KeeperState): Map<string, KeeperPose> {
  const poses = new Map<string, KeeperPose>()
  for (const keeper of items) {
    const carried = start.get(keeper.id)
    const pose = carried && (carried.ball !== undefined ? holding(keeper, carried.ball) : carried.save)
    if (pose) poses.set(keeper.id, pose)
  }
  return poses
}
