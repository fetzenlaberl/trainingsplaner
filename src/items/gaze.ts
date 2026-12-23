// "👁 Blick": turns players towards the ball or a goal.

import { headingBetween } from '../animation/stepTiming'
import { fieldSize } from '../field/dimensions'
import { distance } from '../lines/geometry'
import { FIGURE_3D_TYPES } from '../model/p3'
import type { Drill, Item, Point, Scene } from '../model/types'
import { fieldLayout } from '../stage3d/field'
import { canRotate } from './palette'

/** left / right as on a landscape pitch: the goal at x = 0 / at the other end */
export type GazeTarget = 'ball' | 'left' | 'right'

const GOALS: Item['type'][] = ['goal', 'goalFront']

/** Players and figures with a visible direction. */
export const canGaze = (item: Item): boolean => FIGURE_3D_TYPES.has(item.type) && canRotate(item)

/** Middle of the goal at one end: painted or placed; without a goal the middle of that edge. */
export function goalPoint(field: Pick<Drill, 'fieldType' | 'pitch'>, scene: Pick<Scene, 'items'>, side: 'left' | 'right'): Point {
  const { length, width } = fieldSize(field.fieldType, field.pitch.area)
  const goals = [...fieldLayout(field.fieldType, field.pitch).goals, ...scene.items.filter((i) => GOALS.includes(i.type))]
    .filter((g) => (side === 'left' ? g.x < length / 2 : g.x > length / 2))
    .sort((a, b) => (side === 'left' ? a.x - b.x : b.x - a.x))
  return goals[0] ? { x: goals[0].x, y: goals[0].y } : { x: side === 'left' ? 0 : length, y: width / 2 }
}

/** Rotation with which the item looks at the target; its own one when there is nothing to look at. */
export function gazeRotation(item: Item, target: GazeTarget, field: Pick<Drill, 'fieldType' | 'pitch'>, scene: Pick<Scene, 'items'>): number {
  const point =
    target === 'ball'
      ? scene.items.filter((i) => i.type === 'ball').sort((a, b) => distance(a, item) - distance(b, item))[0]
      : goalPoint(field, scene, target)
  const heading = point ? headingBetween(item, point) : null
  return heading === null ? item.rotation : Math.round(heading) % 360
}
