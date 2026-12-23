import { canGaze, gazeRotation } from '../items/gaze'
import { editAllScenes, editScene, recorded, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

export function gazeActions(set: SetDrill): Pick<DrillState, 'setItemsGaze'> {
  return {
    setItemsGaze: (ids, target, all) =>
      set((s) => ({
        ...recorded(s),
        // In every scene from the place where the player stands there.
        scenes: (all ? editAllScenes : editScene)(s, (scene) => ({
          items: scene.items.map((i) => (ids.includes(i.id) && canGaze(i) ? { ...i, rotation: gazeRotation(i, target, s, scene) } : i)),
        })),
      })),
  }
}
