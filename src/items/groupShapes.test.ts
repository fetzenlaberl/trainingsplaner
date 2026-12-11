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
      formation: '4-4-2',
    })
    expect(groupTemplate(settings({ object: 'player-red' })).item.type).toBe('player')
  })
})

describe('more group shapes', () => {
  it('places diamond, hexagon and octagon on a circle with the diameter', () => {
    const diamond = groupOffsets(settings({ shape: 'diamond', size: 10, count: 20 }))
    expect(diamond).toEqual([
      { x: 0, y: -5 },
      { x: 5, y: 0 },
      { x: 0, y: 5 },
      { x: -5, y: 0 },
    ])
    for (const [shape, n] of [
      ['hexagon', 6],
      ['octagon', 8],
    ] as const) {
      const corners = groupOffsets(settings({ shape, size: 10 }))
      expect(corners).toHaveLength(n)
      expect(groupCount(settings({ shape, count: 3 }))).toBe(n)
      for (const p of corners) expect(Math.hypot(p.x, p.y)).toBeCloseTo(5)
      // A flat side on top: the two top corners are level.
      const top = [...corners].sort((a, b) => a.y - b.y).slice(0, 2)
      expect(top[0].y).toBeCloseTo(top[1].y)
    }
  })

  it('places a Y with foot, fork and two arms', () => {
    const y = groupOffsets(settings({ shape: 'y', size: 10 }))
    expect(y).toHaveLength(4)
    expect(y[0]).toEqual({ x: 0, y: 10 })
    expect(y[1]).toEqual({ x: 0, y: 0 })
    expect(Math.hypot(y[2].x, y[2].y)).toBeCloseTo(10)
    expect(y[2].x).toBeCloseTo(-y[3].x)
  })

  it('places a formation with the goalkeeper first, playing to the right', () => {
    const f = settings({ shape: 'formation', formation: '4-2-3-1', size: 40 })
    const places = groupOffsets(f)
    expect(groupCount(f)).toBe(11)
    expect(places).toHaveLength(11)
    // Goalkeeper furthest left, striker furthest right, everybody within the width.
    expect(Math.min(...places.map((p) => p.x))).toBe(places[0].x)
    expect(Math.max(...places.map((p) => p.x))).toBe(places[10].x)
    for (const p of places) expect(Math.abs(p.y)).toBeLessThanOrEqual(20)
    expect(cleanGroupSettings({ shape: 'formation', formation: 'gibt es nicht' }).formation).toBe('4-4-2')
    expect(cleanGroupSettings({ shape: 'formation', formation: '3-5-2' }).formation).toBe('3-5-2')
  })
})
