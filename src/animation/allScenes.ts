import type { Item, Line, Scene, Zone } from '../model/types'

/**
 * "Auf alle Szenen anwenden": copies the look of the given elements from one scene to the
 * same elements (same id) in every other scene.
 *
 * Free elements keep their own place per scene (items: x, y, rotation; lines: waypoints and
 * step number; zones: x, y, rotation), so the animation is unchanged. Fixed (`locked`)
 * elements do not move anyway and are copied completely, including their place.
 */
export function applyLookToAllScenes(scenes: Scene[], sourceIndex: number, ids: string[]): Scene[] {
  const source = scenes[sourceIndex]
  if (!source || ids.length === 0) return scenes
  const wanted = new Set(ids)
  const items = new Map(source.items.filter((e) => wanted.has(e.id)).map((e) => [e.id, e]))
  const lines = new Map(source.lines.filter((e) => wanted.has(e.id)).map((e) => [e.id, e]))
  const zones = new Map(source.zones.filter((e) => wanted.has(e.id)).map((e) => [e.id, e]))

  const item = (own: Item): Item => {
    const from = items.get(own.id)
    if (!from) return own
    return from.locked ? { ...from } : { ...from, x: own.x, y: own.y, rotation: own.rotation }
  }
  const line = (own: Line): Line => {
    const from = lines.get(own.id)
    if (!from) return own
    return from.locked ? { ...from, points: [...from.points] } : { ...from, points: own.points, step: own.step }
  }
  const zone = (own: Zone): Zone => {
    const from = zones.get(own.id)
    if (!from) return own
    return from.locked ? { ...from } : { ...from, x: own.x, y: own.y, rotation: own.rotation }
  }

  return scenes.map((scene, i) =>
    i === sourceIndex
      ? scene
      : { ...scene, items: scene.items.map(item), lines: scene.lines.map(line), zones: scene.zones.map(zone) },
  )
}

/** Ids among `ids` that also appear in another scene than `sceneIndex` (only those can be applied). */
export function idsInOtherScenes(scenes: Scene[], sceneIndex: number, ids: string[]): string[] {
  const others = new Set<string>()
  scenes.forEach((scene, i) => {
    if (i === sceneIndex) return
    for (const e of [...scene.items, ...scene.lines, ...scene.zones]) others.add(e.id)
  })
  return ids.filter((id) => others.has(id))
}
