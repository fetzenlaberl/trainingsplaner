import { describe, expect, it } from 'vitest'
import { recognizeShape } from './shapes'

// Deterministic wobble so the tests look like a real hand.
const wobble = (i: number) => Math.sin(i * 1.7) * 1.5

function path(fn: (t: number) => [number, number], steps = 80): number[] {
  const out: number[] = []
  for (let i = 0; i <= steps; i++) {
    const [x, y] = fn(i / steps)
    out.push(x + wobble(i), y + wobble(i + 3), 0.6)
  }
  return out
}

function polygon(corners: [number, number][], steps = 120): number[] {
  const n = corners.length
  return path((t) => {
    const pos = t * n
    const i = Math.min(n - 1, Math.floor(pos))
    const f = pos - i
    const [ax, ay] = corners[i]
    const [bx, by] = corners[(i + 1) % n]
    return [ax + (bx - ax) * f, ay + (by - ay) * f]
  }, steps)
}

describe('shape straightening', () => {
  it('makes a straight line from a wobbly stroke', () => {
    const r = recognizeShape(path((t) => [100 + 300 * t, 100 + 100 * t]))!
    expect(r.kind).toBe('line')
    expect(r.points).toHaveLength(6)
    expect(r.points[2]).toBe(0.6)
  })

  it('keeps the corners of an arrow drawn in one stroke', () => {
    const r = recognizeShape(polygon([[100, 300], [400, 300], [360, 270], [400, 300], [360, 330]].slice(0, 5) as [number, number][]).slice(0, -3 * 25))
    expect(r?.kind).toBe('polyline')
  })

  it('recognizes a rectangle and levels it', () => {
    const r = recognizeShape(polygon([[100, 100], [400, 100], [400, 300], [100, 300]]))!
    expect(r.kind).toBe('rectangle')
    expect(r.points).toHaveLength(15)
    expect(r.points[1]).toBeCloseTo(r.points[4], 5)
  })

  it('recognizes a triangle', () => {
    expect(recognizeShape(polygon([[200, 100], [350, 350], [50, 350]]))?.kind).toBe('triangle')
  })

  it('recognizes a circle as an ellipse', () => {
    const r = recognizeShape(path((t) => [300 + 120 * Math.cos(t * Math.PI * 2), 300 + 80 * Math.sin(t * Math.PI * 2)]))!
    expect(r.kind).toBe('ellipse')
  })

  it('ignores tiny strokes', () => {
    expect(recognizeShape([10, 10, 1, 12, 11, 1, 13, 12, 1])).toBeNull()
  })
})
