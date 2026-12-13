import { describe, expect, it } from 'vitest'
import { hazeStops, liftShadow, shadowShape } from './shadows'
import { canLieOnGrass, isLyingDisc, isStanding } from './upright'

describe('ground shadows in 3D', () => {
  it('gives players, balls and goals a shadow, but not signs or items with their own', () => {
    expect(shadowShape({ type: 'player' })).not.toBeNull()
    expect(shadowShape({ type: 'ball' })).not.toBeNull()
    expect(shadowShape({ type: 'text' })).toBeNull()
    expect(shadowShape({ type: 'figure' })).toBeNull()
    const front = shadowShape({ type: 'goalFront', view: 'front' })!
    const side = shadowShape({ type: 'goalFront', view: 'right' })!
    expect(front.rx).toBeGreaterThan(side.rx)
  })

  it('makes the shadow of a ball in the air smaller and lighter', () => {
    expect(liftShadow(0)).toEqual({ size: 1, alpha: 1 })
    const high = liftShadow(5)
    expect(high.size).toBeLessThan(1)
    expect(high.alpha).toBeLessThan(high.size)
  })

  it('lets the haze grow towards the back', () => {
    const stops = hazeStops(0.2, 4)
    expect(stops[0]).toBe(0)
    expect(stops[1]).toBe('rgba(199,214,219,0)')
    expect(stops.at(-1)).toBe('rgba(199,214,219,0.2)')
  })
})

describe('player discs on the grass', () => {
  it('lies flat in 3D only for discs that were put on the grass', () => {
    expect(isStanding({ type: 'player' })).toBe(true)
    expect(isStanding({ type: 'player', flat: true })).toBe(false)
    expect(isLyingDisc({ type: 'marker', flat: true })).toBe(true)
    expect(isLyingDisc({ type: 'cone', flat: true })).toBe(false)
    expect(canLieOnGrass('coach')).toBe(true)
    expect(canLieOnGrass('figure')).toBe(false)
  })
})
