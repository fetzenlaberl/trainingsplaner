import { describe, expect, it } from 'vitest'
import { DEFAULT_PITCH_STYLE, nearestDesign, paintCellAt, paintCells, paintFrom, paintStroke, parseTurf, PITCH_COLORS, resizePaint, resolveLighting, resolveMowing, TURF_KINDS, TURF_LIMITS, TURF_PRESETS, turfFromPitch, withTurf, type OwnTurf, type PitchStyle } from './pitchStyle'

const pitch = (style: Partial<PitchStyle> = {}): PitchStyle => ({ ...DEFAULT_PITCH_STYLE, ...style })
const turf: OwnTurf = { pattern: 'diagonal', light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 40, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0.2 }

describe('own turf', () => {
  it('starts with the look of the current design', () => {
    expect(turfFromPitch(pitch({ color: 'grassPro' }))).toMatchObject({ pattern: 'across', light: '#35873b', dark: '#2a7430', uefa: true, contrast: 1.5, blades: 0.5 })
    expect(turfFromPitch(pitch({ color: 'grassDarkStripes' }))).toMatchObject({ pattern: 'across', band: 8.8, blades: 0, contrast: 1 })
    expect(turfFromPitch(pitch({ color: 'navy', mowPattern: 'checkFine' }))).toMatchObject({ pattern: 'check', band: 6.2 })
    expect(turfFromPitch(pitch({ mowing: 'alongWide' }))).toMatchObject({ pattern: 'along', band: 13.6 })
    // Designs without stripes have a usable light color too
    for (const color of Object.keys(PITCH_COLORS) as PitchStyle['color'][]) expect(parseTurf(turfFromPitch(pitch({ color }))), color).toEqual(turfFromPitch(pitch({ color })))
    expect(turfFromPitch(pitch({ turf }))).toBe(turf)
  })

  it('saves the closest usual design next to it and keeps the light', () => {
    const own = withTurf(pitch({ color: 'grassPro', gradient: { from: '#000000', to: '#ffffff', direction: 'radial' } }), turf)
    expect(own).toMatchObject({ turf, mowing: 'across', mowPattern: 'diagonal', lighting: 'soft' })
    expect('gradient' in own).toBe(false)
    expect(own.color.startsWith('grass')).toBe(true)
    // Other colors, another stand-in, but the light does not jump
    const blue = withTurf(own, { ...turf, pattern: 'along', light: '#21406f', dark: '#152a4d' })
    expect(blue).toMatchObject({ color: 'navy', mowing: 'along', lighting: 'soft' })
    expect('mowPattern' in blue).toBe(false)
    expect(resolveLighting(blue)).toBe('soft')
    expect(resolveMowing(blue).kind).toBe('along')
    // Without the turf the usual design stays
    expect(withTurf(blue, undefined)).toMatchObject({ color: 'navy', mowing: 'along' })
    expect('turf' in withTurf(blue, undefined)).toBe(false)
  })

  it('finds a stand-in with readable lines', () => {
    expect(nearestDesign({ light: '#ffffff', dark: '#eeeeee' })).toBe('white')
    expect(nearestDesign({ light: '#424955', dark: '#282d36' })).toBe('anthracite')
    expect(nearestDesign({ light: '#35873b', dark: '#2a7430' })).toBe('grassPro')
  })

  it('has valid presets and every pattern can be saved', () => {
    for (const p of TURF_PRESETS) expect(parseTurf(p.turf)).toEqual(p.turf)
    for (const { value: pattern } of TURF_KINDS) {
      const own: OwnTurf = { ...turf, pattern, ...(pattern === 'painted' ? { paint: { columns: 2, rows: 2, cells: '0110' } } : {}) }
      expect(parseTurf(JSON.parse(JSON.stringify(own)))).toEqual(own)
      expect(withTurf(pitch(), own).mowing).toBeDefined()
    }
  })

  it('keeps a picture on the turf and leaves out a broken one', () => {
    const picture = { image: 'img-1', mode: 'mow', x: 50, y: 30, size: 25, strength: 0.8, turn: 90, invert: true }
    expect(parseTurf({ ...turf, picture })).toEqual({ ...turf, picture })
    expect(parseTurf({ ...turf, picture: { ...picture, mode: 'paint', invert: undefined, turn: 45, cut: true, size: 9999, x: -500 } })?.picture).toEqual({ image: 'img-1', mode: 'paint', x: -20, y: 30, size: 105, strength: 0.8, cut: true })
    // The turf itself stays
    for (const bad of [{}, { ...picture, image: '' }, { ...picture, mode: 'burn' }, { ...picture, x: null }, 'img-1']) expect(parseTurf({ ...turf, picture: bad })).toEqual(turf)
  })

  it('leaves out broken turfs and limits the numbers', () => {
    for (const bad of [null, 'x', {}, { ...turf, pattern: 'spiral' }, { ...turf, light: 'red' }, { ...turf, band: '6' }, { ...turf, soft: Number.NaN }, { ...turf, pattern: 'painted' }]) expect(parseTurf(bad)).toBeUndefined()
    for (const paint of [{ columns: 2, rows: 2, cells: '011' }, { columns: 2, rows: 2, cells: '01x0' }, { columns: 1000, rows: 1000, cells: '0'.repeat(1000000) }, { columns: 2.5, rows: 2, cells: '01100' }]) expect(parseTurf({ ...turf, pattern: 'painted', paint })).toBeUndefined()
    expect(parseTurf({ ...turf, band: 500, soft: -3 })).toMatchObject({ band: TURF_LIMITS.band.max, soft: 0 })
  })
})

describe('painting a pattern', () => {
  const field = { length: 105, width: 68 }
  const empty = paintFrom(18, 12, () => false)

  it('finds the cell under the finger', () => {
    expect(paintCellAt(empty, field, 0.1, 0.1)).toBe(0)
    expect(paintCellAt(empty, field, 104.9, 0.1)).toBe(17)
    expect(paintCellAt(empty, field, 104.9, 67.9)).toBe(18 * 12 - 1)
    for (const [x, y] of [[-1, 5], [106, 5], [5, -1], [5, 69]]) expect(paintCellAt(empty, field, x, y)).toBe(-1)
  })

  it('paints a fast stroke without gaps, also mirrored', () => {
    const cells = paintStroke(empty, field, { x: 1, y: 3 }, { x: 50, y: 3 })
    expect(cells).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    const one = paintCells(empty, cells, true, false)
    expect(one.cells.slice(0, 18)).toBe('111111111000000000')
    expect(paintCells(empty, [0, 1], true, true).cells.slice(0, 18)).toBe('110000000000000011')
    expect(paintCells(one, cells, false, false).cells).toBe(empty.cells)
    // Nothing new: the same object, so nothing is drawn again
    expect(paintCells(one, cells, true, false)).toBe(one)
    // A stroke beside the field paints nothing
    expect(paintStroke(empty, field, { x: -5, y: -5 }, { x: -1, y: 60 })).toEqual([])
  })

  it('keeps the picture in another grid', () => {
    const half = paintFrom(12, 8, (u) => u < 0.5)
    const fine = resizePaint(half, 30, 20)
    expect(fine).toMatchObject({ columns: 30, rows: 20 })
    expect(fine.cells.slice(0, 30)).toBe('1'.repeat(15) + '0'.repeat(15))
    expect(resizePaint(fine, 12, 8)).toEqual(half)
  })
})
