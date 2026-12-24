// Camera "Nah": the part of the field where something happens, instead of the whole field.

import { FIGURE_3D_TYPES } from '../model/p3'
import type { Item, Scene } from '../model/types'

export interface ActionArea {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Room around everything that moves, so that players standing by are seen as well (meters) */
const MARGIN = 5
/** The picture never gets closer than this (meters) */
const MIN_SIZE = 16
const MIN_MOVE = 0.05

/**
 * The area (field meters) around the ways of all players and balls that move; when nothing moves,
 * around all of them. Null without any player or ball.
 */
export function actionArea(scenes: Pick<Scene, 'items'>[]): ActionArea | null {
  const places = new Map<string, Item[]>()
  for (const scene of scenes) {
    for (const item of scene.items) {
      if (item.type === 'ball' || FIGURE_3D_TYPES.has(item.type)) places.set(item.id, [...(places.get(item.id) ?? []), item])
    }
  }
  const all = [...places.values()]
  if (all.length === 0) return null
  const moving = all.filter(([first, ...rest]) => rest.some((i) => Math.hypot(i.x - first.x, i.y - first.y) > MIN_MOVE))
  const shown = (moving.length > 0 ? moving : all).flat()
  const range = (values: number[]): [number, number] => {
    const lo = Math.min(...values), hi = Math.max(...values)
    const half = Math.max(MIN_SIZE, hi - lo + 2 * MARGIN) / 2, mid = (lo + hi) / 2
    return [mid - half, mid + half]
  }
  const [x1, x2] = range(shown.map((i) => i.x))
  const [y1, y2] = range(shown.map((i) => i.y))
  return { x1, y1, x2, y2 }
}
