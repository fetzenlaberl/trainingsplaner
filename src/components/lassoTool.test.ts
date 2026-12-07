import { beforeEach, describe, expect, it } from 'vitest'
import { ITEM_TEMPLATES } from '../items/palette'
import { useDrillStore } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'
import { cancelLasso, finishLasso, tapLasso, undoLassoCorner } from './lassoTool'

const corners = () => useToolStore.getState().lassoPoints

beforeEach(() => {
  const drill = useDrillStore.getState()
  drill.newDrill()
  const player = ITEM_TEMPLATES.find((t) => t.item.type === 'player')!.item
  drill.addItem(player, 10, 10)
  drill.addItem(player, 50, 50)
  useToolStore.getState().setMultiSelect(false)
  useToolStore.getState().setTool('lasso')
})

const ids = () => useDrillStore.getState().scenes[0].items.map((i) => i.id)

describe('Lasso', () => {
  it('adds a point per tap, closes on the first point and selects what is inside', () => {
    let t = 0
    for (const p of [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }]) tapLasso(p, 1, (t += 1000))
    expect(corners()).toHaveLength(4)
    tapLasso({ x: 0.3, y: 0.2 }, 1, (t += 1000))
    expect(corners()).toEqual([])
    expect(useDrillStore.getState().selectedIds).toEqual([ids()[0]])
    expect(useToolStore.getState().tool).toBe('select')
  })

  it('closes with a double tap; undo and cancel drop points', () => {
    tapLasso({ x: 40, y: 40 }, 1, 1000)
    tapLasso({ x: 60, y: 40 }, 1, 2000)
    tapLasso({ x: 99, y: 99 }, 1, 3000)
    undoLassoCorner()
    expect(corners()).toHaveLength(2)
    tapLasso({ x: 60, y: 60 }, 1, 4000)
    tapLasso({ x: 60.2, y: 60 }, 1, 4200)
    expect(useDrillStore.getState().selectedIds).toEqual([ids()[1]])
    useToolStore.getState().setTool('lasso')
    tapLasso({ x: 1, y: 1 }, 1, 9000)
    cancelLasso()
    expect(corners()).toEqual([])
  })

  it('a freehand outline closes on release, also after tapped points', () => {
    tapLasso({ x: 0, y: 0 }, 1, 1000)
    expect(finishLasso([{ x: 60, y: 0 }, { x: 60, y: 60 }, { x: 0, y: 60 }])).toBe(true)
    expect([...useDrillStore.getState().selectedIds].sort()).toEqual([...ids()].sort())
  })

  it('adds to the selection when "Mehrfach" is on', () => {
    useDrillStore.getState().selectMany([ids()[1]])
    useToolStore.getState().setMultiSelect(true)
    expect(finishLasso([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }])).toBe(true)
    expect([...useDrillStore.getState().selectedIds].sort()).toEqual([...ids()].sort())
  })
})
