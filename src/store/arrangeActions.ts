import type { Selection } from '../items/arrange'
import type { Item, Line, Zone } from '../model/types'
import { copyOf, currentScene, editScene, followMoves, isLine, isZone, recorded, selection, type ItemMove, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'
import { useFollowStore } from './followStore'

/** Writes arranged elements (same ids, new places) into the current scene as one undo step. */
export function arrangeActions(set: SetDrill): Pick<DrillState, 'applyArrangement' | 'insertPlacedCopies'> {
  return {
    applyArrangement: (changed: Selection, follow = useFollowStore.getState().on) =>
      set((s) => {
        const byId = new Map<string, unknown>([...changed.items, ...changed.lines, ...changed.zones].map((el) => [el.id, el]))
        if (byId.size === 0) return {}
        const scene = currentScene(s)
        const swap = <T extends { id: string }>(list: T[]): T[] => list.map((el) => (byId.get(el.id) as T | undefined) ?? el)
        const scenes = editScene(s, (sc) => ({ items: swap(sc.items), lines: swap(sc.lines), zones: swap(sc.zones) }))
        // "Mitziehen": later scenes follow where the object still stood at its old place.
        const moves: ItemMove[] = follow
          ? changed.items.flatMap((item) => {
              const old = scene.items.find((i) => i.id === item.id)
              return old && (old.x !== item.x || old.y !== item.y) ? [{ id: item.id, from: { x: old.x, y: old.y }, to: { x: item.x, y: item.y } }] : []
            })
          : []
        return { ...recorded(s), scenes: followMoves(scenes, s.sceneIndex, moves) }
      }),
    insertPlacedCopies: (placed) =>
      set((s) => {
        const list = [...placed.items, ...placed.lines, ...placed.zones]
        if (list.length === 0) return {}
        const items = [...currentScene(s).items]
        // New ids and the next free player numbers, but exactly at the given places (no copy offset).
        const copies = list.map((el) => {
          const copy = copyOf(el, items)
          if (isLine(copy)) return { ...copy, points: (el as Line).points }
          if (isZone(copy)) return { ...copy, x: (el as Zone).x, y: (el as Zone).y }
          const item = { ...copy, x: (el as Item).x, y: (el as Item).y } as Item
          items.push(item)
          return item
        })
        return {
          ...recorded(s),
          scenes: editScene(s, (scene) => ({
            items: [...scene.items, ...copies.filter((c): c is Item => !isLine(c) && !isZone(c))],
            lines: [...scene.lines, ...copies.filter(isLine)],
            zones: [...scene.zones, ...copies.filter(isZone)],
          })),
          ...selection(copies.map((c) => c.id)),
        }
      }),
  }
}
