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
