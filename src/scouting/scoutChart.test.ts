import { describe, expect, it } from 'vitest'
import { createReport, createScout } from './scout'
import { formSeries, formTrend, radarPoint, radarPolygon, radarValues } from './scoutChart'

describe('scoutChart', () => {
  it('puts the first axis on top and value 5 on the outer ring', () => {
    expect(radarPoint(0, 5, 5, 100, 150, 150)).toEqual([150, 50])
    expect(radarPoint(0, 5, 0, 100, 150, 150)).toEqual([150, 150])
  })
  it('needs at least three judged areas for a polygon', () => {
    expect(radarPolygon([3, null, null, null, null], 100, 0, 0)).toBe('')
    expect(radarPolygon([3, 4, 5, null, null], 100, 0, 0).split(' ')).toHaveLength(5)
  })
  it('averages areas per player', () => {
    const p = { ...createScout('a', 1), ratings: { passing: 4, firstTouch: 2 } }
    expect(radarValues(p)[0].value).toBe(3)
    expect(radarValues(p)[1].value).toBeNull()
  })
  it('builds a shared time axis', () => {
    const a = { ...createScout('a', 1), reports: [{ ...createReport('r1', '2026-01-01', null), mark: 2 }, { ...createReport('r2', '2026-01-11', null), mark: 4 }] }
    const b = { ...createScout('b', 1), reports: [{ ...createReport('r3', '2026-01-06', null), mark: 3 }] }
    const r = formSeries([a, b])
    expect(r.from).toBe('2026-01-01')
    expect(r.series[0].map((p) => p.x)).toEqual([0, 1])
    expect(r.series[1][0].x).toBe(0.5)
  })
  it('computes a trend', () => {
    expect(formTrend([{ mark: 3 }, { mark: 4 }])).toBeNull()
    expect(formTrend([{ mark: 2 }, { mark: 3 }, { mark: 4 }, { mark: 4 }])).toBe(1.5)
  })
})
