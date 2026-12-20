import { describe, expect, it } from 'vitest'
import { getViewport, fieldSize } from './dimensions'
import { parseSurround } from './surround'
import { finishLineX, ringPoints, shade, stadiumLayout, stadiumViewport } from './stadium'

const FULL = { length: 105, width: 68 }

describe('stadium', () => {
  it('keeps the corners of the pitch inside the inner edge of the track', () => {
    const l = stadiumLayout(FULL)
    // Nearest point on the inner edge (rounded straight/half circle): the pitch corner is inside the half circle.
    const dx = FULL.length / 2 - l.c
    const dy = FULL.width / 2
    expect(Math.hypot(dx, dy)).toBeLessThan(l.radius - 2)
    expect(l.c).toBeGreaterThanOrEqual(0)
  })

  it('makes the view bigger for whole fields only', () => {
    const view = stadiumViewport('full', FULL, {})
    expect(view).not.toBeNull()
    expect(view!.width).toBeGreaterThan(FULL.length * 1.4)
    // The pitch lies in the middle of the view
    expect(view!.x + view!.width / 2).toBeCloseTo(FULL.length / 2)
    expect(view!.y + view!.height / 2).toBeCloseTo(FULL.width / 2)
    expect(stadiumViewport('half', FULL, {})).toBeNull()
  })

  it('getViewport uses the stadium only when asked for', () => {
    const plain = getViewport('full')
    const stadium = getViewport('full', undefined, { kind: 'stadium' })
    expect(stadium.width).toBeGreaterThan(plain.width)
    expect(getViewport('half', undefined, { kind: 'stadium' })).toEqual(getViewport('half'))
    expect(getViewport('full', undefined, { kind: 'track' })).toEqual(plain)
    const own = getViewport('empty', { length: 30, width: 20 }, { kind: 'stadium' })
    const size = fieldSize('empty', { length: 30, width: 20 })
    expect(own.x + own.width / 2).toBeCloseTo(size.length / 2)
  })

  it('has fewer lanes and no stand on request', () => {
    const l = stadiumLayout(FULL, { lanes: 4, stand: false })
    expect(l.trackWidth).toBeCloseTo(4 * 1.22)
    expect(l.standDepth).toBe(0)
    expect(stadiumLayout(FULL, { track: false }).trackWidth).toBe(0)
  })

  it('walks around a closed ring with outward normals', () => {
    const l = stadiumLayout(FULL)
    const ring = ringPoints(l, 5, 8)
    expect(ring).toHaveLength(18)
    ring.forEach((p, i) => {
      expect(Math.hypot(p.nx, p.ny)).toBeCloseTo(1)
      // The point lies `radius + 5` from the center of its half circle
      const center = i <= 8 ? l.cx + l.c : l.cx - l.c
      expect(Math.hypot(p.x - center, p.y - l.cy)).toBeCloseTo(l.radius + 5)
    })
    expect(finishLineX(l)).toBeGreaterThan(l.cx)
  })

  it('reads and checks the stadium from a file', () => {
    expect(parseSurround({ kind: 'stadium' })).toEqual({ kind: 'stadium' })
    expect(parseSurround({ kind: 'stadium', lanes: 6, track: false, stand: false, text: 'Heim', colors: ['#112233', '#ffeedd'] })).toEqual({
      kind: 'stadium',
      lanes: 6,
      track: false,
      stand: false,
      text: 'Heim',
      colors: ['#112233', '#ffeedd'],
    })
    // Wrong values fall away
    expect(parseSurround({ kind: 'stadium', lanes: 5, track: true, colors: ['red', '#fff'] })).toEqual({ kind: 'stadium' })
    // Stadium values do not belong to other kinds
    expect(parseSurround({ kind: 'track', lanes: 6, stand: false })).toEqual({ kind: 'track' })
  })

  it('knows the board switch', () => {
    expect(stadiumLayout(FULL).board).toBe(true)
    expect(stadiumLayout(FULL, { board: false }).board).toBe(false)
    expect(parseSurround({ kind: 'stadium', board: false })).toEqual({ kind: 'stadium', board: false })
    expect(parseSurround({ kind: 'stadium', board: true })).toEqual({ kind: 'stadium' })
  })

  it('shades colors', () => {
    expect(shade('#808080', 0.5)).toBe('#404040')
    expect(shade('#000000', 2)).toBe('#ffffff')
  })
})
