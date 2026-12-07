import { beforeEach, describe, expect, it } from 'vitest'
import { currentScene, useDrillStore } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'
import { cancelArea, finishArea, tapArea, undoAreaCorner } from './areaTool'

const zones = () => currentScene(useDrillStore.getState()).zones
const corners = () => useToolStore.getState().areaPoints

beforeEach(() => {
  useDrillStore.getState().newDrill()
  useToolStore.getState().setTool('area')
  useToolStore.getState().setAreaRounded(false)
})

describe('Fläche zeichnen', () => {
  it('adds a corner per tap and closes on the first corner into a zone', () => {
    let t = 0
    for (const p of [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 25 }, { x: 15, y: 30 }]) tapArea(p, 1, (t += 1000))
    expect(corners()).toHaveLength(4)
    tapArea({ x: 10.4, y: 10.3 }, 1, (t += 1000))
    expect(corners()).toEqual([])
    expect(zones()).toHaveLength(1)
    expect(zones()[0]).toMatchObject({ x: 20, y: 20, width: 20, height: 20, goals: 0 })
    expect(zones()[0].corners).toHaveLength(4)
    expect(useToolStore.getState().tool).toBe('area')
  })

  it('closes with a double tap, keeps the rounded choice and ignores too few corners', () => {
    useToolStore.getState().setAreaRounded(true)
    tapArea({ x: 0, y: 0 }, 1, 1000)
    tapArea({ x: 0, y: 0.2 }, 1, 1100)
    expect(zones()).toHaveLength(0)
    tapArea({ x: 10, y: 0 }, 1, 3000)
    tapArea({ x: 5, y: 8 }, 1, 5000)
    tapArea({ x: 5, y: 8 }, 1, 5200)
    expect(zones()).toHaveLength(1)
    expect(zones()[0].rounded).toBe(true)
    expect(zones()[0].corners).toHaveLength(3)
  })

  it('removes the last corner, drops the area and is one undo step', () => {
    tapArea({ x: 0, y: 0 }, 1, 1000)
    tapArea({ x: 10, y: 0 }, 1, 2000)
    undoAreaCorner()
    expect(corners()).toEqual([{ x: 0, y: 0 }])
    cancelArea()
    expect(corners()).toEqual([])
    for (const [i, p] of [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }].entries()) tapArea(p, 1, 10000 + i * 1000)
    expect(finishArea()).toBe(true)
    expect(zones()).toHaveLength(1)
    useDrillStore.getState().undo()
    expect(zones()).toHaveLength(0)
  })

  it('switching tools drops an unfinished area', () => {
    tapArea({ x: 0, y: 0 }, 1, 1000)
    useToolStore.getState().setTool('select')
    expect(corners()).toEqual([])
  })
})
