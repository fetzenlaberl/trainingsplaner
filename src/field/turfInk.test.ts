import { describe, expect, it } from 'vitest'
import { hasWhiteGround, mownMask, paintLayer, photoColors, pictureHeight, structureVeil, withoutWhiteGround } from './turfInk'

const pixels = (...colors: number[][]) => new Uint8ClampedArray(colors.flat())
const BLACK = [0, 0, 0, 255]
const WHITE = [255, 255, 255, 255]
const CLEAR = [0, 0, 0, 0]

describe('picture on the turf', () => {
  it('mows the dark parts of a logo, or the light ones', () => {
    const logo = pixels(BLACK, WHITE, CLEAR, [128, 128, 128, 128])
    const mask = mownMask(logo, 0.8, false)
    expect(mask[0]).toBeCloseTo(0.8)
    expect(mask[1]).toBeCloseTo(0)
    expect(mask[2]).toBe(0)
    expect(mask[3]).toBeCloseTo(0.2, 1)
    const turned = mownMask(logo, 1, true)
    expect([turned[0], turned[1], turned[2]].map((v) => Math.round(v))).toEqual([0, 1, 0])
  })

  it('takes away the white around a logo, but not inside it', () => {
    // A red ring with a pink rim and a blue stripe, white around it and white in the middle
    const n = 15
    const at = (x: number, y: number, stripe = [20, 40, 160, 255]) => {
      if (y === 10 && x > 3 && x < 11) return stripe
      const d = Math.max(Math.abs(x - 7), Math.abs(y - 7))
      return d > 5 || d < 2 ? WHITE : d === 5 ? [230, 140, 140, 255] : [200, 30, 30, 255]
    }
    const logo = pixels(...Array.from({ length: n * n }, (_, i) => at(i % n, Math.floor(i / n))))
    const out = withoutWhiteGround(logo, n, n)
    const pixel = (x: number, y: number) => [...out.slice((y * n + x) * 4, (y * n + x) * 4 + 4)]
    expect(pixel(0, 0)[3]).toBe(0)
    expect(pixel(7, 7)).toEqual(WHITE)
    expect(pixel(7, 4)).toEqual([200, 30, 30, 255])
    // The rim turns into see-through red
    const rim = pixel(7, 2)
    expect(rim[3]).toBeLessThan(160)
    expect(rim[0]).toBeGreaterThan(190)
    expect(rim[1]).toBeLessThan(80)
    // In a single color the middle is ground too, as inside the letter O
    const letter = pixels(...Array.from({ length: n * n }, (_, i) => at(i % n, Math.floor(i / n), [200, 30, 30, 255])))
    expect(withoutWhiteGround(letter, n, n)[(7 * n + 7) * 4 + 3]).toBe(0)
    // The original stays as it was
    expect(logo[3]).toBe(255)
    expect([...paintLayer(pixels([1, 2, 3, 200]), 0.5)]).toEqual([1, 2, 3, 100])
  })

  it('recognizes a logo on a white ground', () => {
    const picture = (border: number[], inside: number[]) => pixels(...Array.from({ length: 25 }, (_, i) => (i > 5 && i < 19 && i % 5 > 0 && i % 5 < 4 ? inside : border)))
    expect(hasWhiteGround(picture(WHITE, BLACK), 5, 5)).toBe(true)
    expect(hasWhiteGround(picture([40, 120, 40, 255], WHITE), 5, 5)).toBe(false)
    expect(hasWhiteGround(picture(CLEAR, BLACK), 5, 5)).toBe(false)
  })

  it('takes a light and a dark color from a photo', () => {
    const photo = pixels(...Array.from({ length: 100 }, (_, i) => (i < 50 ? [40, 90, 40, 255] : [90, 160, 70, 255])))
    expect(photoColors(photo)).toEqual({ dark: '#285a28', light: '#5aa046' })
    expect(photoColors(pixels(CLEAR, BLACK))).toBeNull()
    // An evenly green photo still gives two bands that can be told apart, in the same shade
    const even = photoColors(pixels(...Array.from({ length: 100 }, () => [80, 130, 60, 255])))!
    const parts = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))
    const [light, dark] = [parts(even.light), parts(even.dark)]
    expect(light[1] - dark[1]).toBeGreaterThan(20)
    expect(light[0] / light[1]).toBeCloseTo(80 / 130, 1)
    expect(dark[0] / dark[1]).toBeCloseTo(80 / 130, 1)
  })

  it('keeps only the fine structure of a photo', () => {
    const n = 64
    const photo = (value: (x: number, y: number) => number) => {
      const p = new Uint8ClampedArray(n * n * 4)
      for (let i = 0; i < n * n; i++) p.set([value(i % n, Math.floor(i / n)), value(i % n, Math.floor(i / n)), 60, 255], i * 4)
      return p
    }
    const alpha = (veil: Uint8ClampedArray, x: number, y: number) => veil[(y * n + x) * 4 + 3]
    // Blades, lit from one side: the strength is the same on both sides
    const lit = structureVeil(photo((x, y) => 60 + x * 2 + ((x + y) % 2) * 20), n)
    expect(alpha(lit, 20, 30)).toBeGreaterThan(30)
    expect(Math.abs(alpha(lit, 20, 30) - alpha(lit, 44, 30))).toBeLessThan(20)
    // A plain area gives nothing
    expect(structureVeil(photo(() => 120), n).every((v) => v === 0)).toBe(true)
  })

  it('keeps the proportions of the picture', () => {
    expect(pictureHeight({ size: 30 }, { naturalWidth: 600, naturalHeight: 200 })).toBe(10)
  })
})
