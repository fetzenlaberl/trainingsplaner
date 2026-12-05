import type { Item, Line, Scene } from '../model/types'

/** A faded copy of an item or line of an earlier scene ("Geisterbild"). */
export type GhostItem = Item & { opacity: number }
export type GhostLine = Line

export interface Ghosts {
  items: GhostItem[]
  lines: GhostLine[]
}

const NONE: Ghosts = { items: [], lines: [] }

/**
 * Opacity of earlier scene `index` while scene `current` is shown: rising evenly up to the
 * current scene (in scene 4: scene 1 25 %, scene 2 50 %, scene 3 75 %, scene 4 itself 100 %).
 */
export function ghostOpacity(index: number, current: number): number {
  return (index + 1) / (current + 1)
}

/**
 * Start positions and paths of the scenes before `current`, faded by their distance.
 * Only free items that moved afterwards (same place in the next scene = hidden behind it anyway)
 * and only free lines (fixed lines are markings that stay in every scene).
 * Ghost ids get a prefix so they never collide with the real elements.
 */
export function ghostsFor(scenes: Scene[], current: number): Ghosts {
  if (current <= 0 || current >= scenes.length) return NONE
  const items: GhostItem[] = []
  const lines: GhostLine[] = []
  for (let i = 0; i < current; i++) {
    const opacity = ghostOpacity(i, current)
    const next = new Map(scenes[i + 1].items.map((item) => [item.id, item]))
    for (const item of scenes[i].items) {
      if (item.locked) continue
      const later = next.get(item.id)
      if (later && later.x === item.x && later.y === item.y) continue
      items.push({ ...item, id: `ghost-${i}-${item.id}`, highlight: false, opacity })
    }
    for (const line of scenes[i].lines) {
      if (line.locked) continue
      lines.push({ ...line, id: `ghost-${i}-${line.id}`, alpha: Math.round((line.alpha ?? 1) * opacity * 100) / 100 })
    }
  }
  return { items, lines }
}

/** Where an item came from in the previous scene: a dashed trail to its current place. */
export interface Trail {
  id: string
  from: { x: number; y: number }
  to: { x: number; y: number }
  /** Radius of the item in meters (for the faint marker at the old place) */
  radius: number
}

/** Shorter moves get no trail (the marker would sit under the item anyway). */
const MIN_TRAIL = 0.3

/**
 * Trails from the previous scene to the current one, for free items that moved – like the
 * tactics board: a faint circle where the player stood, a dashed line to where he stands now.
 */
export function trailsFor(scenes: Scene[], current: number, extent: (item: Item) => number): Trail[] {
  if (current <= 0 || current >= scenes.length) return []
  const before = new Map(scenes[current - 1].items.map((item) => [item.id, item]))
  const trails: Trail[] = []
  for (const item of scenes[current].items) {
    const old = before.get(item.id)
    if (!old || item.locked) continue
    if (Math.hypot(item.x - old.x, item.y - old.y) < MIN_TRAIL) continue
    trails.push({ id: item.id, from: { x: old.x, y: old.y }, to: { x: item.x, y: item.y }, radius: extent(old) / 2 })
  }
  return trails
}
