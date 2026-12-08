import { describe, expect, it } from 'vitest'
import { arrowGeometry, finishArrow, headSize, straightLive } from './arrows'
import { notebookFromData } from './board'

describe('drawing board arrows', () => {
  it('keeps only start and end of a straight arrow', () => {
    expect(finishArrow([0, 0, 0.4, 50, 30, 0.6, 100, 0, 1], true)).toEqual([0, 0, 1, 100, 0, 1])
    expect(straightLive([5, 5, 1, 9, 9, 1], 40, 50)).toEqual([5, 5, 1, 40, 50, 1])
  })

  it('thins out a freehand arrow but keeps its bend', () => {
    const flat: number[] = []
    for (let x = 0; x <= 100; x += 2) flat.push(x, 0, 1)
    for (let y = 2; y <= 100; y += 2) flat.push(100, y, 1)
    const kept = finishArrow(flat, false)!
    expect(kept.length / 3).toBe(3)
    expect(kept.slice(3, 5)).toEqual([100, 0])
  })

  it('drops a tap', () => {
    expect(finishArrow([10, 10, 1, 12, 11, 1], false)).toBeNull()
    expect(finishArrow([10, 10, 1], true)).toBeNull()
  })

  it('puts a head at the end, except on a plain line', () => {
    const points = [0, 0, 1, 200, 0, 1]
    const pass = arrowGeometry({ points, width: 5, arrow: 'pass' })
    expect(pass.head?.[0]).toEqual({ x: 200, y: 0 })
    expect(pass.path[pass.path.length - 1].x).toBeCloseTo(200 - headSize(5).length * 0.7)
    expect(pass.dash).toBeNull()
    expect(arrowGeometry({ points, width: 5, arrow: 'line' }).head).toBeNull()
    expect(arrowGeometry({ points, width: 5, arrow: 'run' }).dash).not.toBeNull()
  })

  it('makes a dribble wavy', () => {
    const { path } = arrowGeometry({ points: [0, 0, 1, 300, 0, 1], width: 5, arrow: 'dribble' })
    expect(Math.max(...path.map((p) => Math.abs(p.y)))).toBeGreaterThan(4)
  })

  it('loads arrows from stored notebooks and keeps old ones loadable', () => {
    const nb = notebookFromData({
      id: 'n',
      title: 'H',
      createdAt: 1,
      updatedAt: 1,
      pages: [
        {
          id: 'p',
          orientation: 'landscape',
          background: { kind: 'blank' },
          elements: [],
          strokes: [
            { id: 'a', tool: 'arrow', arrow: 'run', color: '#111827', width: 5, points: [0, 0, 1, 50, 0, 1] },
            { id: 'b', tool: 'arrow', arrow: 'weird', color: '#111827', width: 5, points: [0, 0, 1, 50, 0, 1] },
            { id: 'c', tool: 'arrow', color: '#111827', width: 5, points: [0, 0, 1] },
          ],
        },
      ],
    })!
    const strokes = nb.pages[0].strokes
    expect(strokes.map((s) => s.arrow)).toEqual(['run', 'pass'])
  })
})
