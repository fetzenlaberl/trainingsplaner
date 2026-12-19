import { describe, expect, it } from 'vitest'
import { PITCH } from './dimensions'
import { hasMarks, marksLayout, marksRange } from './pitchMarks'

describe('pitch marks', () => {
  it('is only available on the big pitch and the half pitches', () => {
    expect(marksRange('full')).toEqual({ x0: 0, x1: PITCH.length })
    expect(marksRange('half')).toEqual({ x0: 0, x1: PITCH.length / 2 })
    expect(marksRange('halfRight')).toEqual({ x0: PITCH.length / 2, x1: PITCH.length })
    expect(marksRange('futsal')).toBeNull()
    expect(marksLayout({ pressLines: true }, 'penalty').lines).toEqual([])
  })

  it('knows whether anything is on', () => {
    expect(hasMarks(undefined)).toBe(false)
    expect(hasMarks({ dir: 'left' })).toBe(false)
    expect(hasMarks({ funnel: 'wide' })).toBe(true)
  })

  it('puts the three lines at the thirds and the middle, red in the attack', () => {
    const { lines } = marksLayout({ pressLines: true }, 'full')
    expect(lines.map((l) => l.points[0])).toEqual([(2 * PITCH.length) / 3, PITCH.length / 2, PITCH.length / 3])
    expect(lines.map((l) => l.color)).toEqual(['#eb3b3b', '#f2c94c', '#22c55e'])
    const left = marksLayout({ pressLines: true, dir: 'left' }, 'full').lines
    expect(left[0].points[0]).toBeCloseTo(PITCH.length / 3)
    expect(left[2].points[0]).toBeCloseTo((2 * PITCH.length) / 3)
  })

  it('numbers the zones from the attacking third', () => {
    const { areas, labels } = marksLayout({ pressZones: true }, 'full')
    expect(areas).toHaveLength(3)
    expect(labels.map((l) => l.text)).toEqual(['Pressingzone 3', 'Pressingzone 2', 'Pressingzone 1'])
    expect(labels[2].x).toBeGreaterThan(labels[0].x)
    const left = marksLayout({ pressZones: true, dir: 'left' }, 'full').labels
    expect(left[2].x).toBeLessThan(left[0].x)
  })

  it('draws the funnel as a trapezoid or two wedges, narrow at the own penalty area', () => {
    const center = marksLayout({ funnel: 'center' }, 'full').areas
    expect(center).toHaveLength(1)
    expect(center[0].points).toHaveLength(8)
    const xs = center[0].points.filter((_, i) => i % 2 === 0)
    expect(Math.min(...xs)).toBeCloseTo(PITCH.penaltyAreaDepth)
    expect(Math.max(...xs)).toBeCloseTo(PITCH.length / 3)
    expect(marksLayout({ funnel: 'wide' }, 'full').areas).toHaveLength(2)
  })

  it('keeps everything on the pitch', () => {
    for (const fieldType of ['full', 'half', 'halfRight'] as const) {
      for (const dir of ['right', 'left'] as const) {
        const layout = marksLayout({ dir, pressLines: true, pressZones: true, funnel: 'center' }, fieldType)
        const all = [...layout.areas.map((a) => a.points), ...layout.lines.map((l) => l.points)].flat()
        expect(all.every((v) => v >= 0 && v <= PITCH.length)).toBe(true)
      }
    }
  })
})
