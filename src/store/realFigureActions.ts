import { goalkeeperIds } from '../design/design'
import { clampItemSize, REAL_START_SIZE } from '../items/palette'
import type { Item } from '../model/types'
import { realFigureOf, samePose, startFigure, turnedRotation, type RealFigureStyle } from '../realfigures/figureList'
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

/** A player in the usual size (150 %) becomes a figure in the usual size (160 %). */
const REAL_SCALE = REAL_START_SIZE / 1.5

/** Labels and position codes of a goalkeeper */
const KEEPER_CODE = /^(tw|tm|gk)$/i

/**
 * A normal player becomes a realistic figure, or the other way round. Only `real` and the size
 * change: number, name, colors and the former shape stay, so the way back shows the old look.
 */
function converted(item: Item, on: boolean, keeper: boolean): Item {
  if (item.type !== 'player' || (realFigureOf(item) !== undefined) === on) return item
  if (on) return { ...item, size: clampItemSize(item.size * REAL_SCALE), real: { id: startFigure(keeper).id } }
  const { real: _old, ...rest } = item
  return { ...rest, size: clampItemSize(item.size / REAL_SCALE) }
}

export function realFigureActions(set: SetDrill): Pick<DrillState, 'setRealPose' | 'setRealPerson' | 'setRealShadow' | 'setRealBall' | 'setPlayersReal' | 'turnRealFigures'> {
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
    setPlayersReal: (ids, on) =>
      set((s) => {
        const keepers = goalkeeperIds(s)
        for (const { items } of s.scenes)
          for (const i of items) {
            if (i.p3?.gk !== undefined) keepers[i.p3.gk ? 'add' : 'delete'](i.id)
            else if (KEEPER_CODE.test(i.label) || KEEPER_CODE.test(i.position ?? '')) keepers.add(i.id)
          }
        return {
          ...recorded(s),
          scenes: editAllScenes(s, (scene) => ({ items: scene.items.map((i) => (ids.includes(i.id) ? converted(i, on, keepers.has(i.id)) : i)) })),
        }
      }),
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
