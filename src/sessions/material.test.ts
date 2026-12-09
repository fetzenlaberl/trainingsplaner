import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import type { Drill, Item, ItemType } from '../model/types'
import { drillMaterial, drillPlayers, materialLine, sessionNeeds } from './material'

function item(type: ItemType, i: number): Item {
  return { id: `${type}-${i}`, type, x: i, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#ffffff', label: '', name: '', highlight: false }
}

function drill(scenes: ItemType[][], players: number | null = null): Drill {
  const base = emptyDrill()
  return {
    ...base,
    info: { ...base.info, players },
    scenes: scenes.map((types) => ({ ...base.scenes[0], items: types.map((t, i) => item(t, i)) })),
  }
}

describe('session material', () => {
  it('counts equipment of a drill, the busiest scene per kind', () => {
    const d = drill([
      ['ball', 'ball', 'cone', 'player'],
      ['ball', 'cone', 'cone', 'cone', 'minigoal', 'minigoalFront'],
    ])
    const m = drillMaterial(d)
    expect(m.get('balls')).toBe(2)
    expect(m.get('cones')).toBe(3)
    expect(m.get('minigoals')).toBe(2)
    expect(m.has('players')).toBe(false)
  })

  it('takes the players from the facts or the drawing', () => {
    expect(drillPlayers(drill([['player', 'figure', 'coach']]))).toBe(2)
    expect(drillPlayers(drill([['player']], 14))).toBe(14)
    expect(drillPlayers(drill([['cone']]))).toBeNull()
  })

  it('needs the highest count of one drill per kind, not the sum', () => {
    const needs = sessionNeeds([drill([['ball', 'ball', 'cone']], 8), drill([['ball', 'cone', 'cone', 'cone', 'cone']], 12)])
    expect(needs.material).toEqual([
      { name: 'Bälle', count: 2 },
      { name: 'Hütchen', count: 4 },
    ])
    expect(needs.players).toBe(12)
    expect(materialLine(needs)).toBe('2 Bälle · 4 Hütchen')
    expect(sessionNeeds([])).toEqual({ material: [], players: null })
  })
})
