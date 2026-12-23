import type { Item } from '../model/types'
import { realFigureOf, samePose, turnedRotation, type RealFigureStyle } from '../realfigures/figureList'
import { editAllScenes, editScene, recorded, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

// Realistic figures (`real`, file version 82). Pose, ball and direction belong to one scene;
// person and shadow are the same in all scenes. Each change is one undo step.

function change(items: Item[], ids: string[], edit: (item: Item) => Partial<Item>): Item[] {
  return items.map((item) => (ids.includes(item.id) && realFigureOf(item) ? { ...item, ...edit(item) } : item))
}

function withFlag(real: RealFigureStyle, flag: 'ball' | 'noShadow', on: boolean): RealFigureStyle {
  const { [flag]: _old, ...rest } = real
  return on ? { ...rest, [flag]: true } : rest
}

export function realFigureActions(set: SetDrill): Pick<DrillState, 'setRealPose' | 'setRealPerson' | 'setRealShadow' | 'setRealBall' | 'turnRealFigures'> {
  return {
    setRealPose: (ids, id) =>
      set((s) => ({
        ...recorded(s),
        scenes: editScene(s, (scene) => ({ items: change(scene.items, ids, (item) => ({ real: { ...item.real, id } })) })),
      })),
    setRealPerson: (ids, person) =>
      set((s) => ({
        ...recorded(s),
        // In all scenes: nobody turns into someone else halfway. Every scene keeps its pose.
        scenes: editAllScenes(s, (scene) => ({
          items: change(scene.items, ids, (item) => ({ real: { ...item.real, id: samePose(realFigureOf(item)!, person).id } })),
        })),
      })),
    setRealShadow: (ids, on) =>
      set((s) => ({
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({ items: change(scene.items, ids, (item) => ({ real: withFlag(item.real!, 'noShadow', !on) })) })),
      })),
    setRealBall: (ids, on) =>
      set((s) => ({
        ...recorded(s),
        scenes: editScene(s, (scene) => ({ items: change(scene.items, ids, (item) => ({ real: withFlag(item.real!, 'ball', on) })) })),
      })),
    turnRealFigures: (ids, step) =>
      set((s) => ({
        ...recorded(s),
        scenes: editScene(s, (scene) => ({ items: change(scene.items, ids, (item) => ({ rotation: turnedRotation(item.rotation, step) })) })),
      })),
  }
}
