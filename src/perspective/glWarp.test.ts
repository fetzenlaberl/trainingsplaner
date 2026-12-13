import { describe, expect, it } from 'vitest'
import { clipPosition, groundView, nearMagnification, outputPoint, sharpPixelRatio } from './glWarp'
import { projectPoint } from './perspective'
import { hasDepth, PITCH_COLORS } from '../field/pitchStyle'

describe('glWarp', () => {
  const v = groundView(800, 500, 50, 1000, 700, 20, 1600)

  it('places points exactly like projectPoint with the fit', () => {
    for (const [x, y] of [
      [0, 0],
      [800, 0],
      [400, 250],
      [123, 456],
      [800, 500],
    ]) {
      const p = projectPoint(x, y, 800, 500, 50, 20, 1600)
      const o = outputPoint(x, y, v)
      expect(o.x).toBeCloseTo(500 + v.fit.offsetX + p.x * v.fit.scale, 6)
      expect(o.y).toBeCloseTo(350 + v.fit.offsetY + p.y * v.fit.scale, 6)
    }
  })

  it('keeps w positive (in front of the camera)', () => {
    for (const [x, y] of [
      [0, 0],
      [800, 500],
    ]) {
      expect(clipPosition(x, y, v)[3]).toBeGreaterThan(0)
    }
  })

  it('flat view has magnification equal to the fit scale', () => {
    const flat = groundView(800, 500, 0, 800, 500)
    expect(nearMagnification(flat)).toBeCloseTo(1, 6)
  })

  it('limits the pixel ratio', () => {
    expect(sharpPixelRatio(v, 2, 100000, 4)).toBeLessThanOrEqual(4)
    expect(sharpPixelRatio(v, 2, 1600)).toBeCloseTo(2, 6)
    expect(sharpPixelRatio(v, 1, 100000)).toBeGreaterThanOrEqual(1)
  })
})

describe('stadium grass', () => {
  it('has depth in 3D, plain grass not', () => {
    expect(PITCH_COLORS.grassPro.texture).toBe('grassPro')
    expect(hasDepth({ color: 'grassPro' } as never)).toBe(true)
    expect(hasDepth({ color: 'grass' } as never)).toBe(false)
  })
})
