import { describe, expect, it } from 'vitest'
import { DEFAULT_PITCH_STYLE, NEW_DRILL_PITCH_STYLE, type PitchStyle } from '../field/pitchStyle'
import { resolveTurf, type TurfPattern } from './turf'

const big = { length: 105, width: 68 }
const turf = (style: Partial<PitchStyle>, size = big, choice: 'drill' | 'classic' | 'stadium' = 'drill', pattern: TurfPattern = 'drill') =>
  resolveTurf({ ...DEFAULT_PITCH_STYLE, ...style }, size, choice, pattern)

describe('turf of the 3D figure view', () => {
  it('leaves drills with the usual turf as they were', () => {
    expect(resolveTurf(undefined, big, 'drill', 'drill')).toMatchObject({ stadium: false, kind: 4, light: '#5c8a3c', dark: '#4d7a33' })
    expect(resolveTurf(NEW_DRILL_PITCH_STYLE, big, 'drill', 'drill')).toMatchObject({ stadium: false, kind: 4, light: '#3f7034', dark: '#35622c' })
  })

  it('shows the stadium designs with their pattern and tint', () => {
    expect(turf({ color: 'grassPro' })).toMatchObject({ stadium: true, kind: 0 })
    expect(turf({ color: 'grassProAlong' })).toMatchObject({ stadium: true, kind: 1 })
    expect(turf({ color: 'grassProCheck' })).toMatchObject({ stadium: true, kind: 2 })
    expect(turf({ color: 'grassProPlain' })).toMatchObject({ stadium: true, kind: 3 })
    expect(turf({ color: 'grassStadium' }).stadium).toBe(true)
    const tones = (['grassPro', 'grassProLight', 'grassProDark', 'grassProEmerald', 'grassProOlive'] as const).map((color) => turf({ color }).light)
    expect(new Set(tones).size).toBe(5)
  })

  it('follows the mowing pattern of the drill on every turf, also narrow and wide stripes', () => {
    for (const color of ['grass', 'grassPro'] as const) {
      expect(turf({ color, mowing: 'acrossNarrow' })).toMatchObject({ kind: 0, cell: [105 / 28, 68 / 18] })
      expect(turf({ color, mowing: 'acrossWide' }).cell[0]).toBeCloseTo(105 / 8)
      expect(turf({ color, mowing: 'alongNarrow' })).toMatchObject({ kind: 1 })
      expect(turf({ color, mowing: 'alongWide' }).cell[1]).toBeCloseTo(68 / 5)
      expect(turf({ color, mowing: 'none' }).kind).toBe(3)
    }
  })

  it('shows the special patterns of the drill, unless the view has its own', () => {
    const kinds = (['diagonal', 'diamond', 'circles', 'checkCircle', 'boxCheck'] as const).map((mowPattern) => turf({ color: 'grassPro', mowPattern }).kind)
    expect(kinds).toEqual([5, 6, 7, 8, 9])
    expect(turf({ color: 'darkGreenPlain', mowPattern: 'circles' })).toMatchObject({ stadium: false, kind: 7 })
    expect(turf({ color: 'grassPro', mowPattern: 'circles' }, big, 'drill', 'along').kind).toBe(1)
    // Fine check only as in the drill; "Großes Karo" of the view stays big
    expect(turf({ color: 'grassPro', mowPattern: 'checkFine' }).cell[0]).toBeCloseTo(105 / 17)
    expect(turf({ color: 'grassPro', mowPattern: 'checkFine' }, big, 'drill', 'check').cell[0]).toBeCloseTo(105 / 9)
    expect(turf({ color: 'grassPro', mowPattern: 'boxCheck' }).cell[0]).toBeCloseTo(105 / 18)
  })

  it('shows the colors and pattern of an own turf', () => {
    const own = { pattern: 'diagonal' as const, light: '#806040', dark: '#402000', band: 5, angle: 30, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0 }
    expect(turf({ turf: own })).toMatchObject({ stadium: true, kind: 5, light: '#806040', dark: '#402000' })
    expect(turf({ turf: own }).geometry).toMatchObject({ band: 5, angles: { diagonal: 30 } })
    expect(turf({ turf: { ...own, contrast: 0.5 } })).toMatchObject({ light: '#705030', dark: '#503010' })
    expect(turf({ turf: { ...own, blades: 0 } }).stadium).toBe(false)
    expect(turf({ turf: { ...own, pattern: 'across' } }).cell[0]).toBeCloseTo(5)
    // Painted patterns are not shown here
    expect(turf({ turf: { ...own, pattern: 'painted', paint: { columns: 2, rows: 2, cells: '0110' } } }).kind).toBe(3)
    // The own choice of the view wins
    expect(turf({ color: 'grassPro', turf: own }, big, 'stadium').light).toBe('#5b9236')
  })

  it('takes the own choice of the view', () => {
    expect(turf({}, big, 'stadium')).toMatchObject({ stadium: true, kind: 0 })
    expect(turf({ color: 'darkGreenPlain' }, big, 'stadium')).toMatchObject({ stadium: true, kind: 0 })
    expect(turf({ color: 'darkGreenPlain', mowing: 'none' }, big, 'stadium').kind).toBe(3)
    expect(turf({ color: 'grassPro' }, big, 'classic').stadium).toBe(false)
    const kinds = (['across', 'along', 'check', 'none'] as const).map((p) => turf({}, big, 'classic', p).kind)
    expect(kinds).toEqual([0, 1, 2, 3])
  })

  it('fits whole stripes on small and own fields', () => {
    for (const size of [{ length: 40, width: 20 }, { length: 12, width: 8 }, { length: 3, width: 2 }]) {
      for (const pattern of ['across', 'along', 'check', 'none'] as const) {
        const { cell } = turf({}, size, 'stadium', pattern)
        const n = [size.length / cell[0], size.width / cell[1]]
        for (const v of n) {
          expect(v).toBeGreaterThanOrEqual(2 - 1e-9)
          expect(Math.abs(v - Math.round(v))).toBeLessThan(1e-9)
        }
      }
    }
  })
})
