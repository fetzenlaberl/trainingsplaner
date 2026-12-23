import { realFigureOf } from '../realfigures/figureList'
import { linePath } from '../lines/arc'
import { pointAtDistance, polylineLength } from '../lines/geometry'
import type { Item, Line, Scene, Zone } from '../model/types'
import { zoneCorners } from '../items/zones'
import { pacedTimes, pacedWindow } from './pace'
import { autoPoses, type Way } from './autoPose'
import { findPathLine } from './pathLine'
import { ballHeightAt, hasBallHeight } from '../lines/ballHeight'
import { typeInProgress } from './typeIn'
import { faceWeight, headingBetween, lineWindows, shouldFace, turnShare, windowProgress, type MotionOptions } from './stepTiming'

/** An item as shown in an animation frame; opacity < 1 while fading in or out. */
export interface FrameItem extends Item {
  opacity: number
  /** Strength of the highlight ring, 0..1 (fades between scenes) */
  glow: number
  /** Height above the ground in meters (a ball flying along a lofted pass or shot); missing = on the ground */
  lift?: number
  /** Typing progress of the text, 0..1 (phase AB4); missing = whole text */
  typed?: number
}

const glowOf = (item: Item) => (item.highlight ? 1 : 0)

/** A zone as shown in an animation frame; opacity < 1 while fading in or out. */
export interface FrameZone extends Zone {
  opacity: number
}

export interface Frame {
  items: FrameItem[]
  lines: Line[]
  zones: FrameZone[]
  /** Scene the current transition starts from */
  sceneIndex: number
  /** Progress of the transition, 0..1 */
  progress: number
}

/** Total animation length: each scene's duration is its transition to the next scene. */
export function totalDuration(scenes: Scene[]): number {
  let total = 0
  for (let i = 0; i < scenes.length - 1; i++) total += scenes[i].durationMs
  return total
}

/** Time (ms) at which the given scene is reached. */
export function sceneStartTime(scenes: Scene[], index: number): number {
  let time = 0
  for (let i = 0; i < Math.min(index, scenes.length - 1); i++) time += scenes[i].durationMs
  return time
}

/** Finds the transition that is running at `time`. */
export function locateTime(scenes: Pick<Scene, 'durationMs'>[], time: number): { index: number; progress: number } {
  let start = 0
  for (let i = 0; i < scenes.length - 1; i++) {
    const end = start + scenes[i].durationMs
    if (time < end) return { index: i, progress: Math.max(0, (time - start) / scenes[i].durationMs) }
    start = end
  }
  return { index: scenes.length - 1, progress: 0 }
}

/** Interpolates an angle in degrees along the shorter way round. */
export function lerpAngle(from: number, to: number, t: number): number {
  const diff = ((((to - from) % 360) + 540) % 360) - 180
  return (((from + diff * t) % 360) + 360) % 360
}

export { findPathLine }

function positionAt(from: Item, to: Item, path: Line | undefined, t: number) {
  if (!path) return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  const start = path.points[0]
  const end = path.points[path.points.length - 1]
  // Follow the line at constant speed (by distance), also through tight bends.
  const sampled = linePath(path)
  const onPath = pointAtDistance(sampled, t * polylineLength(sampled))
  // Blend out the small offsets between item and line ends so start and end positions are exact.
  return {
    x: onPath.x + (from.x - start.x) * (1 - t) + (to.x - end.x) * t,
    y: onPath.y + (from.y - start.y) * (1 - t) + (to.y - end.y) * t,
  }
}

function flightHeight(path: Line, t: number): number {
  return ballHeightAt(path.height, polylineLength(linePath(path)), t)
}

/** Rotation of an item; with "Blickrichtung" a moving player looks where he runs. */
function facing(item: Item, target: Item, path: Line | undefined, p: number, at: { x: number; y: number }, face: boolean, share?: number): number {
  // A realistic figure has only eight sides: it turns when the next scene is reached.
  const own = realFigureOf(item) ? item.rotation : lerpAngle(item.rotation, target.rotation, p)
  const weight = face && shouldFace(item, target) ? faceWeight(p, share) : 0
  if (weight === 0) return own
  // Direction of the way at this moment: a little further along it.
  const ahead = positionAt(item, target, path, Math.min(1, p + 0.02))
  const heading = headingBetween(at, ahead) ?? headingBetween(item, target)
  return heading === null ? own : lerpAngle(own, heading, weight)
}

/** Item states between two scenes at progress t (0..1). */
export function interpolateScenes(from: Scene, to: Scene, t: number, options: MotionOptions = {}): FrameItem[] {
  const targets = new Map(to.items.map((item) => [item.id, item]))
  const paced = pacedTimes(from, to, options.steps === true)
  const windows = options.steps && !from.pace ? lineWindows(from.lines) : null
  const seconds = from.durationMs / 1000
  const ways = new Map<string, Way & { window: [number, number] | undefined }>()
  for (const item of from.items) {
    const target = targets.get(item.id)
    if (!target) continue
    const path = findPathLine(from.lines, item, target)
    // With "Schritte nacheinander" an item on a numbered line moves only in the time of its step.
    // With a pace everybody needs the time of his own way.
    const window = paced ? pacedWindow(paced, item.id, from.durationMs) : path ? windows?.get(path.id) : undefined
    const [start, end] = window ?? [0, 1]
    ways.set(item.id, { from: item, to: target, path, window, start: start * seconds, end: end * seconds })
  }
  const poses = options.pose ? autoPoses([...ways.values()], t * seconds) : null
  const result: FrameItem[] = from.items.map((item) => {
    const way = ways.get(item.id)
    if (!way) return { ...item, opacity: 1 - t, glow: glowOf(item) }
    const { to: target, path, window } = way
    const p = window ? windowProgress(t, window) : t
    const pose = poses?.get(item.id)
    // Nobody runs sideways for long: with a real pace or running figures the turn is quick.
    const share = from.pace || options.pose ? turnShare(way.end - way.start) : undefined
    const position = positionAt(item, target, path, p)
    // A ball on a lofted pass or shot flies a parabola above its line.
    const lift = item.type === 'ball' && path?.height && hasBallHeight(path.type) ? flightHeight(path, p) : 0
    return {
      ...item,
      ...position,
      ...(lift > 0 ? { lift } : {}),
      rotation: options.face && pose?.heading !== undefined ? pose.heading : facing(item, target, path, p, position, options.face === true, share),
      ...(pose ? { real: pose.real } : {}),
      size: item.size + (target.size - item.size) * t,
      glow: glowOf(item) + (glowOf(target) - glowOf(item)) * t,
      opacity: 1,
      // A typed-in text that changes shows the new text and types it.
      ...(item.typeIn && target.label !== item.label ? { label: target.label, typed: typeInProgress(t) } : {}),
    }
  })
  const existing = new Set(from.items.map((item) => item.id))
  for (const item of to.items) {
    if (existing.has(item.id)) continue
    // A typed-in text shows its box at once and types the text.
    if (item.typeIn) result.push({ ...item, opacity: Math.min(1, t * 5), glow: glowOf(item), typed: typeInProgress(t) })
    else result.push({ ...item, opacity: t, glow: glowOf(item) })
  }
  return result
}

/** In the first scene, typed-in texts that are already there type at the start of the animation. */
function typeFirstScene(items: FrameItem[], first: Scene, progress: number): FrameItem[] {
  const there = new Set(first.items.filter((i) => i.typeIn).map((i) => i.id))
  if (there.size === 0) return items
  return items.map((item) => (there.has(item.id) && item.typed === undefined ? { ...item, typed: typeInProgress(progress) } : item))
}

/** Corners move evenly when at least one scene has free corners of the same shape. */
function lerpCorners(from: Zone, to: Zone, t: number): Zone['corners'] {
  if (!from.corners && !to.corners) return null
  const a = zoneCorners(from)
  const b = zoneCorners(to)
  if (a.length === 0 || a.length !== b.length) return from.corners
  return a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t }))
}

/** Zone states between two scenes: position, size and rotation change evenly; others fade. */
export function interpolateZones(from: Zone[], to: Zone[], t: number): FrameZone[] {
  const targets = new Map(to.map((zone) => [zone.id, zone]))
  const lerp = (a: number, b: number) => a + (b - a) * t
  const result: FrameZone[] = from.map((zone) => {
    const target = targets.get(zone.id)
    if (!target) return { ...zone, opacity: 1 - t }
    return {
      ...zone,
      x: lerp(zone.x, target.x),
      y: lerp(zone.y, target.y),
      width: lerp(zone.width, target.width),
      height: lerp(zone.height, target.height),
      rotation: lerpAngle(zone.rotation, target.rotation, t),
      corners: lerpCorners(zone, target, t),
      opacity: 1,
    }
  })
  const existing = new Set(from.map((zone) => zone.id))
  for (const zone of to) {
    if (!existing.has(zone.id)) result.push({ ...zone, opacity: t })
  }
  return result
}

/** Everything needed to draw the animation at `time` (ms). */
export function frameAt(scenes: Scene[], time: number, options: MotionOptions = {}): Frame {
  const { index, progress } = locateTime(scenes, time)
  const from = scenes[index]
  const to = scenes[index + 1]
  const items = to ? interpolateScenes(from, to, progress, options) : from.items.map((i) => ({ ...i, opacity: 1, glow: glowOf(i) }))
  return {
    items: index === 0 ? typeFirstScene(items, from, progress) : items,
    lines: from.lines,
    zones: to ? interpolateZones(from.zones, to.zones, progress) : from.zones.map((z) => ({ ...z, opacity: 1 })),
    sceneIndex: index,
    progress,
  }
}
