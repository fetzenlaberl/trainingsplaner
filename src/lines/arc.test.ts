import { describe, expect, it } from 'vitest'
import { arcMiddle, arcRadius, circleThrough, isArc, sampleArc, toArcPoints } from './arc'

const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6)

describe('arcs', () => {
  it('finds the circle through three points and samples a round arc through the middle', () => {
    const c = circleThrough({ x: -10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 0 })!
    close(c.cx, 0)
    close(c.cy, 0)
    close(c.r, 10)
    const path = sampleArc({ x: -10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 0 })
    for (const p of path) close(Math.hypot(p.x, p.y), 10)
    // Goes over the top (through y = 10), not around the bottom.
    expect(Math.max(...path.map((p) => p.y))).toBeGreaterThan(9.99)
    expect(Math.min(...path.map((p) => p.y))).toBeGreaterThan(-1e-6)
    expect(path[0]).toEqual({ x: -10, y: 0 })
    expect(path[path.length - 1]).toEqual({ x: 10, y: 0 })
    // Same arc the other way round, and through the bottom when the middle is below.
    expect(Math.min(...sampleArc({ x: 10, y: 0 }, { x: 0, y: -10 }, { x: -10, y: 0 }).map((p) => p.y))).toBeLessThan(-9.99)
  })

  it('treats points on one line as straight', () => {
    expect(circleThrough({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 })).toBeNull()
    expect(sampleArc({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 })).toHaveLength(3)
    expect(arcRadius([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }])).toBeNull()
  })

  it('moves the middle handle to give an exact radius on the same side', () => {
    const a = { x: 0, y: 0 }
    const c = { x: 20, y: 0 }
    const m = arcMiddle(a, c, 15, { x: 10, y: 3 })
    close(m.x, 10)
    expect(m.y).toBeGreaterThan(0)
    close(arcRadius([a, m, c])!, 15)
    const below = arcMiddle(a, c, 15, { x: 10, y: -1 })
    expect(below.y).toBeLessThan(0)
    // Smaller than half the chord: a half circle.
    close(arcRadius([a, arcMiddle(a, c, 2, { x: 10, y: 1 }), c])!, 10)
  })

  it('turns any line into start, middle handle and end', () => {
    const straight = toArcPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }])
    expect(straight).toHaveLength(3)
    close(arcRadius(straight)!, 10)
    const bent = toArcPoints([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 6, y: 5 }, { x: 10, y: 0 }])
    expect(bent).toEqual([{ x: 0, y: 0 }, { x: 6, y: 5 }, { x: 10, y: 0 }])
    expect(isArc({ points: bent, arc: true })).toBe(true)
    expect(isArc({ points: bent })).toBe(false)
  })
})
