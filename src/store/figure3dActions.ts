import { FIGURE_3D_TYPES, withP3, type Camera3d, type FigureAct } from '../model/p3'
import type { Item } from '../model/types'
import { editAllScenes, editScene, recorded, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

// Extras of the view "3D-Figuren" (`p3`, file version 80): action per scene, goalkeeper and look
// in all scenes, remembered camera per scene. Each change is one undo step.

function changeFigures(items: Item[], ids: string[], change: (item: Item) => Item): Item[] {
  return items.map((item) => (ids.includes(item.id) && FIGURE_3D_TYPES.has(item.type) ? change(item) : item))
}

function withItemP3(item: Item, p3: Item['p3']): Item {
  const { p3: _old, ...rest } = item
  return p3 ? { ...rest, p3 } : rest
}

export function figure3dActions(set: SetDrill): Pick<DrillState, 'setFiguresAct' | 'setFiguresKeeper' | 'setFiguresLook' | 'setSceneCamera3d'> {
  return {
    setFiguresAct: (ids, act: FigureAct) =>
      set((s) => ({
        ...recorded(s),
        // Only in this scene: the action happens on the way to the next scene.
        scenes: editScene(s, (scene) => ({
          items: changeFigures(scene.items, ids, (item) => withItemP3(item, withP3(item.p3, 'act', act === 'auto' ? undefined : act))),
        })),
      })),
    setFiguresKeeper: (ids, gk) =>
      set((s) => ({
        ...recorded(s),
        // In all scenes, like the color: a player does not become goalkeeper halfway.
        scenes: editAllScenes(s, (scene) => ({
          items: changeFigures(scene.items, ids, (item) => withItemP3(item, withP3(item.p3, 'gk', gk))),
        })),
      })),
    setFiguresLook: (ids, look) =>
      set((s) => ({
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: changeFigures(scene.items, ids, (item) => withItemP3(item, withP3(item.p3, 'look', typeof look === 'function' ? look(item) : look))),
        })),
      })),
    setSceneCamera3d: (cam: Camera3d | undefined, index?: number) =>
      set((s) => {
        const at = index ?? s.sceneIndex
        if (!s.scenes[at]) return {}
        return {
          ...recorded(s),
          scenes: s.scenes.map((scene, i) => {
            if (i !== at) return scene
            const { p3: _old, ...rest } = scene
            return cam ? { ...rest, p3: { ...scene.p3, cam } } : rest
          }),
        }
      }),
  }
}
