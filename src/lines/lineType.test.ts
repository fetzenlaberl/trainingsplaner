import { describe, expect, it } from 'vitest'
import type { Line } from '../model/types'
import { changeLineType } from './lineType'

const line = (extra: Partial<Line> = {}): Line => ({
  id: 'l', type: 'pass', points: [{ x: 0, y: 0 }, { x: 5, y: 0 }], smooth: true, color: '#fff', pattern: 'solid', weight: 'medium', step: 2, ...extra,
})

describe('changeLineType', () => {
  it('turns a pass into a dashed run and keeps color, weight, points and step', () => {
    const run = changeLineType(line({ height: 'high', weight: 'thick' }), 'run')
    expect(run).toMatchObject({ type: 'run', pattern: 'dashed', weight: 'thick', step: 2, color: '#fff' })
    expect('height' in run).toBe(false)
    expect(changeLineType(run, 'pass').pattern).toBe('solid')
  })

  it('keeps a pattern chosen by hand and the ball height between pass and shot', () => {
    expect(changeLineType(line({ pattern: 'dotted' }), 'run').pattern).toBe('dotted')
    expect(changeLineType(line({ height: 'mid' }), 'shot').height).toBe('mid')
  })

  it('leaves freehand strokes as they are', () => {
    const free = line({ type: 'free' })
    expect(changeLineType(free, 'pass')).toBe(free)
  })
})
