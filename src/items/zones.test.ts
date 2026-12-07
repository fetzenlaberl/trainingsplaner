import { describe, expect, it } from 'vitest'
import { ELLIPSE_POINTS, baseCorners, hasDirectCorners, edgeMidpoints, insertCorner, MAX_CORNERS, removeCorner, ZONE_TEMPLATES, zoneCorners, zoneExtent, zoneGoalPositions, MAX_POLYGON_CORNERS, MIN_POLYGON_CORNERS, regularPolygon, zoneCornerRadius, zonePattern } from './zones'

const rect = (width: number, height: number) => baseCorners('rect', width, height)

describe('baseCorners / zoneCorners / zoneExtent', () => {
  it('lists rectangle corners clockwise from top left', () => {
    expect(rect(30, 20)).toEqual([
      { x: -15, y: -10 },
      { x: 15, y: -10 },
      { x: 15, y: 10 },
      { x: -15, y: 10 },
    ])
  })

  it('starts a triangle at its tip', () => {
    expect(baseCorners('triangle', 20, 10)[0]).toEqual({ x: 0, y: -5 })
  })

  it('uses free corners when set and curve points for ellipses', () => {
    const corners = [
      { x: 0, y: -8 },
      { x: 10, y: 0 },
      { x: 0, y: 8 },
      { x: -10, y: 0 },
    ]
    expect(zoneCorners({ shape: 'rect', width: 1, height: 1, corners })).toBe(corners)
    const curve = zoneCorners({ shape: 'ellipse', width: 10, height: 6, corners: null })
    expect(curve).toHaveLength(ELLIPSE_POINTS)
    expect(curve[0]).toEqual({ x: 0, y: -3 })
    expect(curve[2]).toEqual({ x: 5, y: 0 })
    expect(zoneExtent({ shape: 'rect', width: 1, height: 1, corners })).toEqual({ width: 20, height: 16 })
  })
})

describe('insertCorner / removeCorner / edgeMidpoints', () => {
  const square = rect(10, 10)

  it('inserts a corner after the given one, also on the closing edge', () => {
    expect(insertCorner(square, 0, { x: 0, y: -8 })[1]).toEqual({ x: 0, y: -8 })
    expect(insertCorner(square, 3, { x: -8, y: 0 })).toHaveLength(5)
    expect(insertCorner(square, 3, { x: -8, y: 0 })[4]).toEqual({ x: -8, y: 0 })
  })

  it('stops at the maximum number of corners', () => {
    const many = Array.from({ length: MAX_CORNERS }, (_, i) => ({ x: i, y: 0 }))
    expect(insertCorner(many, 0, { x: 0, y: 1 })).toBe(many)
  })

  it('removes corners but keeps at least a triangle', () => {
    const pentagon = insertCorner(square, 0, { x: 0, y: -8 })
    expect(removeCorner(pentagon, 1)).toEqual(square)
    const triangle = baseCorners('triangle', 10, 10)
    expect(removeCorner(triangle, 0)).toBe(triangle)
  })

  it('finds the middle of every edge including the closing one', () => {
    expect(edgeMidpoints(square)).toEqual([
      { x: 0, y: -5 },
      { x: 5, y: 0 },
      { x: 0, y: 5 },
      { x: -5, y: 0 },
    ])
  })
})

describe('zoneGoalPositions', () => {
  it('has no goals for plain zones', () => {
    expect(zoneGoalPositions(rect(30, 20), 0)).toEqual([])
  })

  it('puts 2 goals on each short side of a wide field, opening inwards', () => {
    const goals = zoneGoalPositions(rect(30, 20), 4)
    expect(goals).toHaveLength(4)
    const left = goals.filter((g) => g.x === -15)
    const right = goals.filter((g) => g.x === 15)
    expect(left.map((g) => g.y)).toEqual([-5, 5])
    expect(left.every((g) => g.rotation === 0)).toBe(true)
    expect(right.every((g) => g.rotation === 180)).toBe(true)
  })

  it('puts 3 goals on each short side for 6 goals', () => {
    const goals = zoneGoalPositions(rect(40, 24), 6)
    const left = goals.filter((g) => g.x === -20).map((g) => g.y)
    expect(left).toHaveLength(3)
    expect(left[0]).toBeCloseTo(-8)
    expect(left[1]).toBeCloseTo(0)
    expect(left[2]).toBeCloseTo(8)
  })

  it('uses top and bottom as short sides of a tall field', () => {
    const goals = zoneGoalPositions(rect(20, 30), 4)
    expect(goals.every((g) => Math.abs(g.y) === 15)).toBe(true)
    expect(goals.filter((g) => g.y === -15).every((g) => g.rotation === 90)).toBe(true)
    expect(goals.filter((g) => g.y === 15).every((g) => g.rotation === 270)).toBe(true)
  })

  it('follows slanted sides of a trapezoid and still faces inwards', () => {
    // Short slanted sides on the left and right.
    const trapezoid = [
      { x: -12, y: -6 },
      { x: 12, y: -6 },
      { x: 16, y: 6 },
      { x: -16, y: 6 },
    ]
    const goals = zoneGoalPositions(trapezoid, 4)
    const left = goals.filter((g) => g.x < 0)
    expect(left).toHaveLength(2)
    // On the line from (-12, -6) to (-16, 6)
    expect(left[0]).toMatchObject({ x: -13, y: -3 })
    // Perpendicular to the side (-4, 12), pointing inwards: (12, 4) → about 18.4°
    expect(left[0].rotation).toBeCloseTo((Math.atan2(4, 12) * 180) / Math.PI)
  })

  it('needs exactly four corners', () => {
    expect(zoneGoalPositions(baseCorners('triangle', 10, 10), 4)).toEqual([])
  })
})

describe('ZONE_TEMPLATES', () => {
  it('offers small-sided fields with 4 and 6 goals', () => {
    expect(ZONE_TEMPLATES.filter((t) => t.goals > 0).map((t) => t.goals)).toEqual([4, 6])
  })

  it('offers rhombus and trapezoid with four corners', () => {
    for (const key of ['zone-rhombus', 'zone-trapezoid']) {
      expect(ZONE_TEMPLATES.find((t) => t.key === key)?.corners).toHaveLength(4)
    }
  })
})

describe('regularPolygon', () => {
  it('fits n corners into the size, starting at the top', () => {
    const hexagon = regularPolygon(6, 20, 10)
    expect(hexagon).toHaveLength(6)
    expect(hexagon[0]).toEqual({ x: 0, y: -5 })
    expect(Math.max(...hexagon.map((p) => p.x))).toBeLessThanOrEqual(10)
    expect(regularPolygon(1, 10, 10)).toHaveLength(MIN_POLYGON_CORNERS)
    expect(regularPolygon(100, 10, 10)).toHaveLength(MAX_POLYGON_CORNERS)
    expect(MAX_POLYGON_CORNERS).toBe(24)
    expect(MAX_CORNERS).toBe(64)
  })

  it('offers a polygon zone template', () => {
    expect(ZONE_TEMPLATES.find((t) => t.key === 'zone-polygon')?.corners).toHaveLength(6)
  })
})

describe('hasDirectCorners', () => {
  it('offers corner dragging for all zones but a plain circle', () => {
    expect(hasDirectCorners({ shape: 'rect', corners: null })).toBe(true)
    expect(hasDirectCorners({ shape: 'triangle', corners: null })).toBe(true)
    expect(hasDirectCorners({ shape: 'ellipse', corners: null })).toBe(false)
    expect(hasDirectCorners({ shape: 'ellipse', corners: [{ x: 0, y: 0 }] })).toBe(true)
  })
})

describe('zone outline', () => {
  it('falls back to dashed or solid for older zones', () => {
    expect(zonePattern({ dashed: true })).toBe('dashed')
    expect(zonePattern({ dashed: false })).toBe('solid')
    expect(zonePattern({ dashed: true, pattern: 'dotted' })).toBe('dotted')
  })

  it('rounds every outline with straight edges, not circles', () => {
    const rect = { shape: 'rect' as const, width: 30, height: 12, corners: null, rounded: true }
    expect(zoneCornerRadius(rect)).toBe(2)
    expect(zoneCornerRadius({ ...rect, width: 60, height: 40 })).toBe(3)
    expect(zoneCornerRadius({ ...rect, rounded: false })).toBe(0)
    expect(zoneCornerRadius({ ...rect, shape: 'triangle' })).toBe(2)
    expect(zoneCornerRadius({ ...rect, shape: 'ellipse' })).toBe(0)
    // Free corners: radius from the area the corners cover (here 6 × 6 m).
    expect(zoneCornerRadius({ ...rect, corners: [{ x: -3, y: -3 }, { x: 3, y: -3 }, { x: 3, y: 3 }, { x: -3, y: 3 }] })).toBe(1)
  })
})
