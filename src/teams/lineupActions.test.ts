import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { useDrillStore } from '../store/drillStore'
import { FORMATIONS } from './formations'
import { itemForPlayer, placeLineup } from './lineupActions'
import type { Team } from './team'

const team: Team = { id: 't', name: 'Test', color: '#dc2626', createdAt: 0, updatedAt: 0, players: [] }
const player = { id: 'p', name: 'Max Muster', number: '7', position: null, starter: true }

describe('itemForPlayer', () => {
  it('keeps the circle with arrow by default', () => {
    const item = itemForPlayer(team, player)
    expect(item.shape).toBe('circle')
    expect(item.facing).toBeUndefined()
  })

  it('draws circle, triangle or shirt without arrow', () => {
    for (const look of ['circle', 'triangle', 'shirt'] as const) {
      expect(itemForPlayer(team, player, 'full', look)).toMatchObject({ shape: look, facing: false, label: '7' })
    }
  })
})

describe('realistic figures from the squad', () => {
  it('gives a dragged player the chosen person, a goalkeeper the goalkeeper figure', () => {
    expect(itemForPlayer(team, player, 'full', 'real', 'Spielerin')).toMatchObject({ real: { id: 'F_stehen' }, label: '7', name: 'Max Muster', color: '#dc2626' })
    expect(itemForPlayer(team, { ...player, position: 'TW' }, 'full', 'real', 'Spielerin')).toMatchObject({ real: { id: 'K_tw_bereit' }, color: '#facc15' })
  })

  it('lines up eleven figures with one goalkeeper and replaces them the next time', () => {
    useDrillStore.setState({ scenes: emptyDrill().scenes, sceneIndex: 0 })
    const squad: Team = { ...team, players: Array.from({ length: 11 }, (_, i) => ({ ...player, id: `p${i}`, name: `Spieler ${i}`, number: String(i + 1) })) }
    const formation = FORMATIONS.find((f) => f.slots.length === 11)!
    for (const person of ['Spieler', 'Spieler 2']) placeLineup(squad, formation, 'left', 'full', 'real', person)
    const items = useDrillStore.getState().scenes[0].items
    expect(items).toHaveLength(11)
    // Nobody is a goalkeeper in the squad list: the one in goal is it anyway.
    const keepers = items.filter((i) => i.real?.id === 'K_tw_bereit')
    expect(keepers).toHaveLength(1)
    expect(keepers[0].color).toBe('#facc15')
    expect(items.filter((i) => i.real?.id === 'Q_stehen')).toHaveLength(10)
  })
})
