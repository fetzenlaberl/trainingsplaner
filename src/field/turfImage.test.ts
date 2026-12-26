import { describe, expect, it } from 'vitest'
import { PITCH } from './dimensions'
import { DEFAULT_PITCH_STYLE, MOW_PATTERNS, paintFrom, patternGeometry, PITCH_COLOR_ORDER, resolveMowing, turfFromPitch, type OwnTurf, type PitchStyle } from './pitchStyle'
import { isLightAt, renderTurf, turfLook, turfPicture, turfResolution, type TurfLook } from './turfImage'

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

  it('draws the special patterns on every design, with only its own colors', () => {
    for (const { value: mowPattern, mowing } of MOW_PATTERNS) {
      for (const color of ['grass', 'grassPro', 'grassKaro', 'white'] as const) expect(look({ color, mowing, mowPattern })).not.toBeNull()
      // The older pattern saved next to it never wins
      expect(look({ color: 'navy', mowing, mowPattern })).toEqual(look({ color: 'navy', mowPattern }))
      expect(resolveMowing({ color: 'grass', mowPattern }).kind).toBe(mowPattern === 'checkFine' ? 'check' : mowPattern)
    }
    expect(look({ mowPattern: 'checkFine' })!.columns).toHaveLength(18)
    expect(look({ mowPattern: 'checkFine' })!.rows).toHaveLength(12)
  })

  it('puts the circles on the centre circle and the fine check into the penalty areas', () => {
    const big = patternGeometry({ length: PITCH.length, width: PITCH.width })
    expect(big.center).toEqual([52.5, 34])
    expect(big.rings[1]).toBe(PITCH.centerCircleRadius)
    expect(big.box.depth).toBe(PITCH.penaltyAreaDepth)
    expect(big.box.half * 2).toBeCloseTo(PITCH.penaltyAreaWidth)
    // Indoor pitch: second ring = centre circle of 3 m
    expect(patternGeometry({ length: 40, width: 20 }).rings[1]).toBeCloseTo(3)

    const circles = look({ color: 'grass', mowPattern: 'circles' })!
    // Same distance from the centre spot, same shade; the color changes at the centre circle
    const [right, up, inner, outer] = greenAt(circles, [[52.5 + 11.4, 34], [52.5, 34 - 11.4], [52.5 + 7, 34], [52.5 + 11.4, 34]])
    expect(right).toBe(up)
    expect(inner).not.toBe(outer)

    const boxes = look({ color: 'grass', mowPattern: 'boxCheck' })!
    const cell = boxes.geometry.box.cell[1]
    const top = 34 - big.box.half
    // Along the length of a stripe the shade stays the same outside the box and changes inside it
    const outside = greenAt(boxes, [[30, top + cell / 2], [30, top + cell * 1.5]])
    const inside = greenAt(boxes, [[1.4, top + cell / 2], [1.4, top + cell * 1.5]])
    expect(outside[0]).toBe(outside[1])
    expect(inside[0]).not.toBe(inside[1])
    // Both ends of the pitch look the same
    expect(greenAt(boxes, [[105 - 1.4, top + cell / 2]])[0]).toBe(inside[0])
  })

  it('runs diagonal bands and diamonds through the centre spot, on small fields too', () => {
    const diagonal = look({ color: 'grass', mowPattern: 'diagonal' })!
    const [a, b, c] = greenAt(diagonal, [[52.5, 34], [52.5 + 10, 34 - 10], [52.5 + 10, 34 + 10]])
    // Constant along the band; three band widths further it is another band
    expect(a).toBe(b)
    expect(greenAt(diagonal, [[52.5 + 4.25, 34 + 4.25]])[0]).not.toBe(a)
    expect(typeof c).toBe('number')
    for (const { value: mowPattern } of MOW_PATTERNS) {
      const small = look({ color: 'grassPro', mowPattern }, { length: 6, width: 5 })!
      const pixels = renderTurf(small, { x: -2, y: -2, width: 10, height: 9 }, 100, 90)
      expect(pixels.every((v, i) => (i % 4 === 3 ? v === 255 : true))).toBe(true)
      let dark = 255
      let light = 0
      for (let i = 1; i < pixels.length; i += 4) {
        dark = Math.min(dark, pixels[i])
        light = Math.max(light, pixels[i])
      }
      expect(light - dark).toBeGreaterThan(8)
    }
  })

  it('draws the own turf like the design it was started from', () => {
    for (const style of [{ color: 'grassPro' }, { color: 'grassProAlong' }, { color: 'grassProCheck' }, { color: 'grassPro', mowPattern: 'boxCheck' }] as Partial<PitchStyle>[]) {
      const design = look(style)!
      const own = look({ ...style, turf: turfFromPitch({ ...DEFAULT_PITCH_STYLE, ...style }) })!
      expect(own.kind).toBe(design.kind)
      if (design.kind !== 'along') expect(own.columns).toEqual(design.columns)
      if (design.kind === 'along' || design.kind === 'check') expect(own.rows).toEqual(design.rows)
      expect(own.tones.map((t) => t.map(Math.round))).toEqual(design.tones.map((t) => t.map(Math.round)))
      expect(own.grass).toEqual(design.grass)
    }
  })

  const plain: OwnTurf = { pattern: 'painted', light: '#ffffff', dark: '#000000', band: 6, angle: 45, soft: 0.5, contrast: 1, blades: 0, patches: 0, wear: 0, paint: paintFrom(21, 17, (u, v) => u > 0.5 && v > 0.5) }

  it('draws painted cells with soft edges, on beyond the field', () => {
    const l = look({ turf: plain })!
    expect(l.grass).toBeNull()
    const [dark, light, corner] = greenAt(l, [[20, 20], [80, 60], [104.5, 67.5]])
    expect([dark, light, corner]).toEqual([0, 255, 255])
    // Edge between column 10 and 11 of 5 m cells
    const [before, on, after] = greenAt(l, [[54.75, 60], [55, 60], [55.25, 60]])
    expect(before).toBeLessThan(on)
    expect(on).toBeLessThan(after)
    expect(Math.abs(on - 128)).toBeLessThan(40)
  })

  it('mows a picture the other way and paints one over the grass', () => {
    const area = { x: 0, y: 0, width: 40, height: 10 }
    const field = { length: 40, width: 10 }
    const at = (pixels: Uint8ClampedArray, x: number) => pixels[(5 * 40 + x) * 4]
    // Four bands of 10 m, light and dark; the picture covers the right half
    const stripes = look({ turf: { ...plain, pattern: 'across', band: 10, paint: undefined, soft: 0 } }, field)!
    const half = Float32Array.from({ length: 400 }, (_, i) => (i % 40 >= 20 ? 1 : 0))
    const mown = renderTurf(stripes, area, 40, 10, { mown: half })
    expect([5, 15, 25, 35].map((x) => at(mown, x))).toEqual([255, 0, 0, 255])
    // Grass without bands gets darker where it is mown
    const lawn = look({ turf: { ...plain, pattern: 'none', paint: undefined } }, field)!
    const logo = renderTurf(lawn, area, 40, 10, { mown: half })
    expect(at(logo, 5)).toBeGreaterThan(at(logo, 25) + 100)
    const paint = new Uint8ClampedArray(1600)
    for (let i = 0; i < 400; i++) paint.set([200, 10, 20, i % 40 >= 20 ? 255 : 0], i * 4)
    const painted = renderTurf(stripes, area, 40, 10, { painted: paint })
    expect([...painted.slice((5 * 40 + 25) * 4, (5 * 40 + 25) * 4 + 4)]).toEqual([200, 10, 20, 255])
    expect([5, 15].map((x) => at(painted, x))).toEqual([255, 0])
  })

  it('wears the turf at the goals and leaves the wings alone', () => {
    const meadow = look({ turf: { ...plain, pattern: 'none', paint: undefined, light: '#2f6a2b', dark: '#2f6a2b', wear: 1 } })!
    const pixels = renderTurf(meadow, { x: 0, y: 0, width: 105, height: 68 }, 105, 68)
    const red = (x: number, y: number) => {
      let sum = 0
      for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) sum += pixels[((y + dy) * 105 + x + dx) * 4]
      return sum / 9
    }
    expect(red(1, 33)).toBeGreaterThan(red(30, 15) + 25)
    expect(red(101, 33)).toBeGreaterThan(red(75, 50) + 25)
  })

  it('starts painting from the pattern on the pitch', () => {
    const stripes = isLightAt(look({ color: 'grassPro' })!, big)
    expect([stripes(0.02, 0.5), stripes(0.08, 0.5), stripes(0.02, 0.9)]).toEqual([true, false, true])
    const check = isLightAt(look({ color: 'grassPro', mowing: 'check' })!, big)
    const cell = (c: number, r: number) => check((c + 0.5) / 9, (r + 0.5) / 7)
    expect([cell(0, 0), cell(1, 0), cell(0, 1), cell(1, 1)]).toEqual([true, false, false, true])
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
