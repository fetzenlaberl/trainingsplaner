import type { Selection } from '../items/arrange'
import { currentScene, editScene, followMoves, recorded, type ItemMove, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'
import { useFollowStore } from './followStore'

/** Writes arranged elements (same ids, new places) into the current scene as one undo step. */
export function arrangeActions(set: SetDrill): Pick<DrillState, 'applyArrangement'> {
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
  }
}
