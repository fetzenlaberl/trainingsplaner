import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import type { Item, ItemType } from '../model/types'
import { fieldLayout } from '../stage3d/field'
import { buildMotion } from '../stage3d/motion'
import { useDrillStore } from '../store/drillStore'

const item = (id: string, x: number, y: number, type: ItemType = 'player', extra: Partial<Item> = {}): Item => ({
  id, type, x, y, rotation: 0, size: 1.5, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...extra,
})
const scene = (items: Item[], durationMs = 3000) => ({ durationMs, items, lines: [], zones: [] })
const goals = fieldLayout('full', undefined).goals
/** Looking direction in degrees as on the pitch: 0 = right goal, 90 = down */
const look = (items: Item[][], id: string, t: number, faceBall = false) => {
  const yaw = buildMotion(items.map((i) => scene(i)), goals, undefined, { faceBall }).fig(id, t).yaw
  return (((90 - (yaw * 180) / Math.PI) % 360) + 360) % 360
}

describe('looking direction', () => {
  it('shows standing players in "3D-Figuren" as drawn, with and without a ball', () => {
    for (const rotation of [0.001, 90, 180, 225]) {
      expect(look([[item('a', 30, 30, 'player', { rotation })]], 'a', 0)).toBeCloseTo(rotation, 0)
      expect(look([[item('a', 30, 30, 'player', { rotation }), item('b', 10, 30, 'ball')]], 'a', 0)).toBeCloseTo(rotation, 0)
    }
  })

  it('looks at the ball when "Blick zum Ball" is on, also in files drawn with another direction', () => {
    const ball = [[item('a', 30, 30, 'player', { rotation: 90 }), item('b', 10, 30, 'ball')]]
    expect(look(ball, 'a', 0, true)).toBeCloseTo(180, 0)
  })

  it('lets the ball holder look towards his pass partner', () => {
    const pass = [[item('a', 20, 30), item('c', 40, 30), item('b', 20.2, 30, 'ball')], [item('a', 20, 30), item('c', 40, 30), item('b', 39, 30, 'ball')]]
    expect(Math.cos((look(pass, 'a', 0, true) * Math.PI) / 180)).toBeCloseTo(1, 2)
  })

  it('looks where he runs and at the end as drawn in the next scene', () => {
    const run = [[item('a', 50, 30)], [item('a', 30, 30, 'player', { rotation: 90 })]]
    expect(look(run, 'a', 1.5)).toBeCloseTo(180, 0)
    expect(look(run, 'a', 4)).toBeCloseTo(90, 0)
  })

  it('lets the receiver of a pass look at the ball while it comes', () => {
    const pass = [[item('a', 20, 30), item('c', 40, 30), item('b', 21, 30, 'ball')], [item('a', 20, 30), item('c', 40, 30), item('b', 39, 30, 'ball')]]
    expect(look(pass, 'c', 1.6)).toBeCloseTo(180, -1)
  })

  it('turns players to the ball or a goal, in one or in all scenes', () => {
    const store = () => useDrillStore.getState()
    const rotations = () => store().scenes.map((s) => s.items[0].rotation)
    useDrillStore.setState({ ...emptyDrill(), scenes: [scene([item('a', 52.5, 34), item('b', 52.5, 50, 'ball')]), scene([item('a', 52.5, 34), item('b', 52.5, 10, 'ball')])], sceneIndex: 0, past: [], future: [] } as never)
    store().setItemsGaze(['a'], 'ball', true)
    expect(rotations()).toEqual([90, 270])
    store().setItemsGaze(['a'], 'left', false)
    expect(rotations()).toEqual([180, 270])
    store().setItemsGaze(['a'], 'right', true)
    expect(rotations()).toEqual([0, 0])
    store().undo()
    expect(rotations()).toEqual([180, 270])
  })
})
