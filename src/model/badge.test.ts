import { describe, expect, it } from 'vitest'
import { cleanPositionCode, emptyDrill, parseDrill, serializeDrill } from './serialize'
import { badgeFontSize } from '../items/badge'
import type { Item } from './types'

const player = (extra: Partial<Item>): Item => ({
  id: 'a',
  type: 'player',
  x: 10,
  y: 10,
  rotation: 0,
  size: 1.5,
  shape: 'badge',
  color: '#dc2626',
  label: '7',
  name: '',
  highlight: false,
  ...extra,
})

function roundTrip(items: Item[]): Item[] {
  const drill = emptyDrill()
  drill.scenes[0] = { ...drill.scenes[0], items }
  return parseDrill(serializeDrill(drill)).scenes[0].items
}

describe('position icon', () => {
  it('keeps shape, position and letter color through saving and loading', () => {
    const [back] = roundTrip([player({ position: 'ZM10', badgeText: '#FACC15', rim: '#111827' })])
    expect(back.shape).toBe('badge')
    expect(back.position).toBe('ZM10')
    expect(back.badgeText).toBe('#facc15')
    expect(back.rim).toBe('#111827')
  })

  it('drops invalid values and fields on other items', () => {
    const [bad, ball] = roundTrip([
      player({ position: '  !!', badgeText: 'yellow' }),
      { ...player({ id: 'b', position: 'ST', badgeText: '#ffffff' }), type: 'ball', shape: 'circle' },
    ])
    expect(bad.position).toBeUndefined()
    expect(bad.badgeText).toBeUndefined()
    expect(ball.position).toBeUndefined()
    expect(ball.badgeText).toBeUndefined()
  })

  it('cleans position codes', () => {
    expect(cleanPositionCode('zm 10')).toBe('ZM10')
    expect(cleanPositionCode('LONGCODE')).toBe('LONGCO')
    expect(cleanPositionCode(5)).toBe('')
  })

  it('makes the letters smaller for longer codes', () => {
    expect(badgeFontSize('ST')).toBeGreaterThan(badgeFontSize('ZDM'))
    expect(badgeFontSize('ZDM')).toBeGreaterThan(badgeFontSize('ZM10'))
    expect(badgeFontSize('7')).toBe(badgeFontSize('IV'))
  })
})

describe('setItemsBadge', () => {
  it('sets code and letter color in every scene and removes them again', async () => {
    const { useDrillStore } = await import('../store/drillStore')
    const store = () => useDrillStore.getState()
    const drill = emptyDrill()
    drill.scenes = [
      { ...drill.scenes[0], items: [player({})] },
      { ...drill.scenes[0], items: [player({ x: 20 })] },
    ]
    store().loadDrill(drill)
    store().setItemsBadge(['a'], { position: 'cb', badgeText: '#FFFFFF' })
    expect(store().scenes.map((s) => s.items[0].position)).toEqual(['CB', 'CB'])
    expect(store().scenes.map((s) => s.items[0].badgeText)).toEqual(['#ffffff', '#ffffff'])
    store().setItemsBadge(['a'], { position: null, badgeText: null })
    expect(store().scenes[1].items[0].position).toBeUndefined()
    expect(store().scenes[1].items[0].badgeText).toBeUndefined()
  })
})
