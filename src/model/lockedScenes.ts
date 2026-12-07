import type { Item, Line, Scene, Zone } from './types'

// "Fixiert" holds in every scene: a fixed element stands still at the same place everywhere.
// The app keeps it that way; files written elsewhere (by hand, by other tools) may fix an
// element in one scene only. When loading, this is made whole again.

type Placed = { id: string; locked?: boolean }

/** The element as fixed, at the place of `from` (the first scene where it is fixed). */
function pinned<T extends Item | Line | Zone>(element: T, from: T): T {
  if ('points' in from && 'points' in element) return { ...element, points: from.points.map((p) => ({ ...p })), locked: true }
  if ('x' in from && 'x' in element) return { ...element, x: from.x, y: from.y, rotation: from.rotation, locked: true }
  return { ...element, locked: true }
}

/** Fixes every element that is fixed in any scene in all scenes, at the place of its first fixed scene. */
export function unifyLocked(scenes: Scene[]): Scene[] {
  const first = new Map<string, Placed>()
  for (const scene of scenes) {
    for (const element of [...scene.items, ...scene.lines, ...scene.zones] as Placed[]) {
      if (element.locked && !first.has(element.id)) first.set(element.id, element)
    }
  }
  if (first.size === 0) return scenes
  const fix = <T extends Item | Line | Zone>(element: T): T => {
    const from = first.get(element.id) as T | undefined
    if (!from) return element
    const same =
      element.locked === true &&
      ('points' in element ? JSON.stringify(element.points) === JSON.stringify((from as Line).points) : (element as Item).x === (from as Item).x && (element as Item).y === (from as Item).y && (element as Item).rotation === (from as Item).rotation)
    return same ? element : pinned(element, from)
  }
  return scenes.map((scene) => ({ ...scene, items: scene.items.map(fix), lines: scene.lines.map(fix), zones: scene.zones.map(fix) }))
}
