import { distance } from '../lines/geometry'
import type { Item, ItemType, LineType, Point, Scene } from '../model/types'

/** An item counts as standing at a line's start (or end) within this distance (meters). */
export const ATTACH_DISTANCE = 2

/** Which item types move along which line type when a new scene is created. */
export const MOVERS: Record<LineType, ItemType[]> = {
  pass: ['ball'],
  shot: ['ball'],
  run: ['player'],
  dribble: ['player', 'ball'],
  // Plain lines are markings and move nothing.
  line: [],
  // Freehand strokes are drawings and move nothing either.
  free: [],
  freeArrow: [],
}

function nearestItem(items: Item[], type: ItemType, point: Point, exclude: Set<string>) {
  let best: Item | undefined
  let bestDistance = ATTACH_DISTANCE
  for (const item of items) {
    if (item.type !== type || exclude.has(item.id)) continue
    const d = distance(item, point)
    if (d <= bestDistance) {
      best = item
      bestDistance = d
    }
  }
  return best
}

/**
 * Creates the scene that follows `scene`: same items (same ids), only the fixed lines
 * (markings, same ids), and every
 * ball/player standing at the start of a matching line moved to that line's end.
 */
/** The 3D action and ball flight belong to one scene only; a new scene starts without them. */
function withoutSceneP3(item: Item): Item {
  if (!item.p3 || (item.p3.act === undefined && item.p3.height === undefined)) return item
  const { act: _act, height: _height, ...rest } = item.p3
  const { p3: _p3, ...plain } = item
  return Object.keys(rest).length ? { ...plain, p3: rest } : plain
}

export function nextSceneFrom(scene: Scene): Scene {
  const targets = new Map<string, Point>()
  for (const line of scene.lines) {
    for (const type of MOVERS[line.type]) {
      const item = nearestItem(scene.items, type, line.points[0], new Set(targets.keys()))
      if (item) targets.set(item.id, line.points[line.points.length - 1])
    }
  }
  return {
    durationMs: scene.durationMs,
    ...(scene.pace ? { pace: scene.pace } : {}),
    items: scene.items.map((item) => {
      const target = targets.get(item.id)
      const next = target ? { ...item, x: target.x, y: target.y } : item
      return withoutSceneP3(next)
    }),
    lines: scene.lines.filter((line) => line.locked === true),
    zones: scene.zones,
  }
}

/** Step numbers of lines that move something (pass, shot, run, dribble), in order. */
export function movingSteps(scene: Scene): number[] {
  return [...new Set(scene.lines.filter((l) => l.step !== null && MOVERS[l.type].length > 0).map((l) => l.step as number))].sort((a, b) => a - b)
}

/**
 * "Szenen aus Schritten": one scene with the whole sequence drawn as numbered lines becomes a
 * series of scenes – the first shows the lines of the first step (and all lines without a number),
 * each next one the items after the previous step with the lines of its own step, the last one the
 * end positions without lines. Fixed lines stay in every scene. Returns [] without numbered steps.
 */
export function scenesFromSteps(scene: Scene): Scene[] {
  const steps = movingSteps(scene)
  if (steps.length === 0) return []
  const fixed = scene.lines.filter((l) => l.locked === true)
  const result: Scene[] = []
  let current: Scene = scene
  steps.forEach((step, i) => {
    const own = scene.lines.filter((l) => l.locked !== true && (l.step === step || (i === 0 && l.step === null)))
    // Keep the first scene's caption and camera; later scenes only take the content.
    const shown: Scene = i === 0 ? { ...scene, lines: [...fixed, ...own] } : { durationMs: scene.durationMs, ...(scene.pace ? { pace: scene.pace } : {}), items: current.items, lines: [...fixed, ...own], zones: scene.zones }
    result.push(shown)
    current = nextSceneFrom(shown)
  })
  result.push(current)
  return result
}
