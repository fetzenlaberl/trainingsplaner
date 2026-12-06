import { describe, expect, it } from 'vitest'
import { axisAlong, fieldToScreen, formatGuideMeters, guideDirection, rulerTicks, screenToField, snapPoint, tickSteps } from './rulers'
import { viewRect } from './orientation'

const viewport = { x: 0, y: 0, width: 105, height: 68 }
const layout = { scale: 10, offsetX: 20, offsetY: 30 }

describe('rulers', () => {
  it('knows which field axis runs along each screen direction', () => {
    expect([axisAlong('horizontal', 'landscape'), axisAlong('vertical', 'landscape')]).toEqual(['x', 'y'])
    expect([axisAlong('horizontal', 'portrait'), axisAlong('vertical', 'portrait')]).toEqual(['y', 'x'])
    expect(guideDirection('x', 'landscape')).toBe('vertical')
    expect(guideDirection('x', 'portrait')).toBe('horizontal')
  })

  it('converts between field meters and screen pixels both ways, also in portrait', () => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const vr = viewRect(viewport, orientation)
      for (const axis of ['x', 'y'] as const) {
        const px = fieldToScreen(axis, 30, layout, vr, orientation)
        expect(screenToField(axis, px, layout, vr, orientation)).toBeCloseTo(30)
      }
    }
    // Portrait: the goal at x = 0 is at the bottom, so x grows upwards.
    const vr = viewRect(viewport, 'portrait')
    expect(fieldToScreen('x', 0, layout, vr, 'portrait')).toBeGreaterThan(fieldToScreen('x', 50, layout, vr, 'portrait'))
  })

  it('chooses tick steps by zoom and labels them from the field corner', () => {
    expect(tickSteps(10).label).toBe(5)
    expect(tickSteps(50).label).toBe(1)
    expect(tickSteps(2).label).toBe(25)
    const ticks = rulerTicks('x', 20, 20 + 105 * 10, 0, layout, viewport, 'landscape')
    expect(ticks[0]).toMatchObject({ meters: 0, pixel: 20, major: true })
    expect(ticks.filter((t) => t.major).map((t) => t.meters).slice(0, 4)).toEqual([0, 5, 10, 15])
    expect(formatGuideMeters(12.46)).toBe('12,5 m')
  })

  it('snaps a point onto the nearest guide of each axis within the tolerance', () => {
    const guides = [
      { id: 'a', axis: 'x' as const, at: 16.5 },
      { id: 'b', axis: 'x' as const, at: 17.5 },
      { id: 'c', axis: 'y' as const, at: 34 },
    ]
    expect(snapPoint({ x: 16.8, y: 20 }, guides, 0.5)).toEqual({ x: 16.5, y: 20, hits: ['a'] })
    expect(snapPoint({ x: 17.3, y: 33.7 }, guides, 0.5)).toEqual({ x: 17.5, y: 34, hits: ['b', 'c'] })
    expect(snapPoint({ x: 10, y: 10 }, guides, 0.5)).toEqual({ x: 10, y: 10, hits: [] })
  })
})
