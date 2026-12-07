import { describe, expect, it } from 'vitest'
import { elementFromData, elementHit, makeSymbol, resizeElement, symbolItem, type BoardText } from './elements'

const text: BoardText = { id: 't', kind: 'text', x: 100, y: 100, text: 'Pressing', color: '#111827', size: 40, bold: false }

describe('board elements', () => {
  it('numbers players per color and gives the keeper TM', () => {
    const a = makeSymbol('a', 'player-red', 0, 0, [])
    const b = makeSymbol('b', 'player-red', 0, 0, [a])
    const c = makeSymbol('c', 'player-blue', 0, 0, [a, b])
    expect([a.label, b.label, c.label]).toEqual(['1', '2', '1'])
    expect(makeSymbol('k', 'keeper', 0, 0, []).label).toBe('TM')
    expect(makeSymbol('x', 'cone', 0, 0, []).label).toBe('')
  })

  it('draws a symbol as the editor item', () => {
    const item = symbolItem(makeSymbol('a', 'player-yellow', 5, 5, []))
    expect(item).toMatchObject({ type: 'player', color: '#facc15', label: '1', facing: false })
  })

  it('hits texts from their left edge and symbols around their center', () => {
    expect(elementHit(text, 150, 100, 10)).toBe(true)
    expect(elementHit(text, 90, 100, 10)).toBe(false)
    const cone = makeSymbol('c', 'cone', 200, 200, [])
    expect(elementHit(cone, 205, 200, 15)).toBe(true)
    expect(elementHit(cone, 260, 200, 15)).toBe(false)
  })

  it('resizes within limits', () => {
    expect(resizeElement(text, 100)).toMatchObject({ size: 300 })
    expect(resizeElement(makeSymbol('c', 'cone', 0, 0, []), 0.01)).toMatchObject({ size: 0.4 })
  })

  it('reads stored elements and rejects broken ones', () => {
    expect(elementFromData(JSON.parse(JSON.stringify(text)))).toEqual(text)
    expect(elementFromData({ ...text, text: '  ' })).toBeNull()
    expect(elementFromData({ ...makeSymbol('c', 'cone', 0, 0, []), symbol: 'rocket' })).toBeNull()
    expect(elementFromData({ ...text, color: 'red' })).toBeNull()
  })
})
