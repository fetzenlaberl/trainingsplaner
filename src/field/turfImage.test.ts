import { describe, expect, it } from 'vitest'
import { PITCH } from './dimensions'
import { DEFAULT_PITCH_STYLE, PITCH_COLOR_ORDER, type PitchStyle } from './pitchStyle'
import { renderTurf, turfLook, turfPicture, turfResolution, type TurfLook } from './turfImage'

const big: { length: number; width: number } = { length: PITCH.length, width: PITCH.width }
const look = (style: Partial<PitchStyle>, size = big) => turfLook({ ...DEFAULT_PITCH_STYLE, ...style }, size)

/** Green value of the plain look at a point in meters (10 pixels per meter) */
function greenAt(l: TurfLook, points: [number, number][]): number[] {
  const area = { x: 0, y: 0, width: 105, height: 68 }
  const pixels = renderTurf(l, area, 1050, 680)
  return points.map(([x, y]) => pixels[(Math.floor(y * 10) * 1050 + Math.floor(x * 10)) * 4 + 1])
}

describe('turf picture', () => {
  it('draws stadium turf and every check pattern, but leaves plain stripes alone', () => {
    for (const color of PITCH_COLOR_ORDER) {
      expect(look({ color, mowing: 'check' })?.kind).toBe('check')
      const stadium = color.startsWith('grassPro') || color === 'grassStadium'
      for (const mowing of ['across', 'alongWide', 'none'] as const) expect(look({ color, mowing }) !== null).toBe(stadium)
    }
    expect(look({ color: 'grass' })).toBeNull()
    expect(look({ color: 'grassProAlong' })?.kind).toBe('along')
  })

  it('puts the bands of the stadium turf on the lines of the pitch', () => {
    const { columns } = look({ color: 'grassPro' })!
    expect(columns).toHaveLength(19)
    // Goal area, penalty area and halfway line, on both sides
    for (const x of [0, 5.5, 16.5, 52.5, 88.5, 99.5, 105]) expect(columns.some((c) => Math.abs(c - x) < 1e-9)).toBe(true)
    expect(columns).toEqual([...columns].sort((a, b) => a - b))
    // Along: an odd number, so one band runs through the middle of both goals
    expect(look({ color: 'grassProAlong' })!.rows).toHaveLength(12)
  })

  it('starts the check at the lines, with whole cells on every field size', () => {
    for (const size of [big, { length: 40, width: 20 }, { length: 12, width: 8 }, { length: 5, width: 5 }]) {
      const { columns, rows } = look({ color: 'grassKaro' }, size)!
      expect([columns[0], columns[columns.length - 1]]).toEqual([0, size.length])
      expect([rows[0], rows[rows.length - 1]]).toEqual([0, size.width])
      expect(columns.length).toBeGreaterThanOrEqual(3)
      expect(rows.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('has soft edges between the cells and keeps the design colors inside', () => {
    const l = look({ color: 'grassKaro' })!
    const edge = l.columns[1]
    const y = l.rows[1] / 2
    const [inside, before, on, after, next] = greenAt(l, [[edge - 4, y], [edge - 0.3, y], [edge, y], [edge + 0.3, y], [edge + 4, y]])
    // #8abe6a and #7baf54, the two colors of the light rows
    expect([inside, next].sort()).toEqual([0xaf, 0xbe])
    const low = Math.min(inside, next)
    const high = Math.max(inside, next)
    for (const v of [before, on, after]) {
      expect(v).toBeGreaterThan(low)
      expect(v).toBeLessThan(high)
    }
    expect(Math.abs(on - (low + high) / 2)).toBeLessThanOrEqual(2)
  })

  it('weaves a check of four shades from two mowing passes', () => {
    const l = look({ color: 'navy', mowing: 'check' })!
    const cell = (c: number, r: number): [number, number] => [(l.columns[c] + l.columns[c + 1]) / 2, (l.rows[r] + l.rows[r + 1]) / 2]
    const shades = greenAt(l, [cell(0, 0), cell(1, 0), cell(0, 1), cell(1, 1)])
    expect(new Set(shades).size).toBe(4)
  })

  it('is a transparent white shade over an own color gradient', () => {
    const l = look({ color: 'grassPro', mowing: 'check', gradient: { from: '#112233', to: '#445566', direction: 'leftRight' } })!
    const pixels = renderTurf(l, { x: 0, y: 0, width: 105, height: 68 }, 105, 68)
    let most = 0
    for (let i = 0; i < pixels.length; i += 4) {
      expect(pixels[i]).toBe(255)
      most = Math.max(most, pixels[i + 3])
    }
    expect(most).toBeGreaterThan(10)
    expect(most).toBeLessThan(30)
  })

  it('always gives the same turf, also beyond the lines', () => {
    const l = look({ color: 'grassPro' })!
    const area = { x: -30, y: -30, width: 165, height: 128 }
    const a = renderTurf(l, area, 165, 128)
    expect(renderTurf(l, area, 165, 128)).toEqual(a)
    // The two colors stay in the green range, no holes or overflow
    for (let i = 0; i < a.length; i += 4) {
      expect(a[i + 1]).toBeGreaterThan(a[i])
      expect(a[i + 1]).toBeGreaterThan(60)
      expect(a[i + 3]).toBe(255)
    }
  })

  it('stays small enough for a tablet and needs no browser to be asked', () => {
    for (const area of [{ x: -4, y: -4, width: 113, height: 76 }, { x: -60, y: -60, width: 225, height: 188 }, { x: 0, y: 0, width: 8, height: 8 }]) {
      const r = turfResolution(area, 12)
      expect(area.width * r * area.height * r).toBeLessThanOrEqual(900_001)
      expect(turfResolution(area, 2)).toBeLessThanOrEqual(r)
    }
    expect(turfPicture({ ...DEFAULT_PITCH_STYLE, color: 'grassPro' }, big, { x: 0, y: 0, width: 105, height: 68 }, 10)).toBeNull()
  })
})
