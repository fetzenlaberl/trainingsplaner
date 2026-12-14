import { describe, expect, it } from 'vitest'
import { FIELD_TYPES, getViewport } from '../field/dimensions'
import { nextPlayerLetter, nextPlayerNumber } from '../store/drillHelpers'
import { canHalfColor } from '../items/palette'
import { parseDrill, serializeDrill } from './serialize'
import { templateDrill } from './templates'
import type { Item } from './types'

function item(id: string, type: Item['type'], extra: Partial<Item> = {}): Item {
  return { id, type, x: 10, y: 10, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...extra }
}

describe('editor extras (Dec. 2026)', () => {
  it('numbers figure dummies separately from players', () => {
    const items = [item('a', 'player', { label: '9' }), item('b', 'figureDummy', { label: '3' })]
    expect(nextPlayerNumber(items, '#dc2626', 'circle', 'figureDummy')).toBe(4)
    expect(nextPlayerNumber(items, '#dc2626')).toBe(10)
    expect(nextPlayerLetter([item('c', 'figureDummy', { label: 'A' })], '#dc2626', 'circle', 'figureDummy')).toBe('B')
  })

  it('shows the other half of the pitch', () => {
    expect(FIELD_TYPES).toContain('halfRight')
    const left = getViewport('half')
    const right = getViewport('halfRight')
    expect(right.x).toBeGreaterThan(left.x)
    expect(right.x + right.width).toBeCloseTo(getViewport('full').x + getViewport('full').width)
  })

  it('keeps two-colored players, numbered figures and the other half when saving', () => {
    expect(canHalfColor({ type: 'player', shape: 'circle' })).toBe(true)
    expect(canHalfColor({ type: 'player', shape: 'shirt' })).toBe(false)
    const drill = { ...templateDrill('perspective'), fieldType: 'halfRight' as const }
    drill.scenes[0].items.push(item('p', 'player', { label: '7', kit: { half: '#facc15' } }), item('f', 'figureDummy', { label: '5' }))
    const loaded = parseDrill(serializeDrill(drill))
    expect(loaded.fieldType).toBe('halfRight')
    expect(loaded.scenes[0].items.find((i) => i.id === 'p')?.kit).toEqual({ half: '#facc15' })
    expect(loaded.scenes[0].items.find((i) => i.id === 'f')?.label).toBe('5')
  })
})
