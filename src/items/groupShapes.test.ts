import { describe, expect, it } from 'vitest'
import { cleanGroupSettings, DEFAULT_GROUP, facingCentre, groupCount, groupOffsets, groupPositions, groupTemplate } from './groupShapes'

const settings = (extra: Partial<typeof DEFAULT_GROUP>) => ({ ...DEFAULT_GROUP, ...extra })

describe('group shapes', () => {
  it('places a row and a zigzag centred on the drop point', () => {
    expect(groupOffsets(settings({ shape: 'row', count: 3, size: 2 }))).toEqual([
      { x: -2, y: 0 },
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ])
    expect(groupOffsets(settings({ shape: 'zigzag', count: 3, size: 2 })).map((p) => p.y)).toEqual([-1, 1, -1])
  })

  it('places a circle with the diameter, a square with four corners and a grid row by row', () => {
    const circle = groupOffsets(settings({ shape: 'circle', count: 4, size: 10 }))
    expect(circle[0]).toEqual({ x: 0, y: -5 })
    for (const p of circle) expect(Math.hypot(p.x, p.y)).toBeCloseTo(5)
    expect(groupCount(settings({ shape: 'square', count: 9 }))).toBe(4)
    expect(groupOffsets(settings({ shape: 'square', size: 4 }))).toEqual([
      { x: -2, y: -2 },
      { x: 2, y: -2 },
      { x: 2, y: 2 },
      { x: -2, y: 2 },
    ])
    const grid = groupOffsets(settings({ shape: 'grid', count: 5, columns: 2, size: 3 }))
    expect(grid).toEqual([
      { x: -1.5, y: -3 },
      { x: 1.5, y: -3 },
      { x: -1.5, y: 0 },
      { x: 1.5, y: 0 },
      { x: -1.5, y: 3 },
    ])
  })

  it('keeps a row level on the screen in portrait (along the field width)', () => {
    const row = groupPositions(settings({ shape: 'row', count: 2, size: 4 }), { x: 30, y: 20 }, 'portrait')
    expect(row).toEqual([
      { x: 30, y: 18 },
      { x: 30, y: 22 },
    ])
    expect(groupPositions(settings({ shape: 'row', count: 2, size: 4 }), { x: 30, y: 20 }, 'landscape')).toEqual([
      { x: 28, y: 20 },
      { x: 32, y: 20 },
    ])
  })

  it('lets players face the middle and cleans settings', () => {
    expect(facingCentre({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(0)
    expect(facingCentre({ x: 10, y: 0 }, { x: 0, y: 0 })).toBe(180)
    expect(cleanGroupSettings({ object: 'nope', shape: 'star' as never, count: 99, size: -1, columns: 0 })).toEqual({
      object: 'cone',
      shape: 'row',
      count: 30,
      size: 0.5,
      columns: 1,
    })
    expect(groupTemplate(settings({ object: 'player-red' })).item.type).toBe('player')
  })
})
