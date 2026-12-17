import { describe, expect, it } from 'vitest'
import { BALL_ERAS, badgeStyleFromData, ballEraOf, maxPickFromData } from './badges'
import { publicGameData } from './online'
import { createTipGame, tipGameFromData } from './tipGame'

describe('badges', () => {
  it('keeps known styles only and leaves out the crest', () => {
    expect(badgeStyleFromData('ball1970')).toBe('ball1970')
    expect(badgeStyleFromData('ballMix')).toBe('ballMix')
    expect(badgeStyleFromData('crest')).toBeUndefined()
    expect(badgeStyleFromData('logo')).toBeUndefined()
  })

  it('gives every team the same ball in the mix', () => {
    expect(ballEraOf('crest', 'Rapid')).toBeNull()
    expect(ballEraOf('ballModern', 'Rapid')).toBe('ballModern')
    const era = ballEraOf('ballMix', 'Rapid')
    expect(BALL_ERAS.some((e) => e.key === era)).toBe(true)
    expect(ballEraOf('ballMix', 'Rapid')).toBe(era)
    const eras = new Set(['Rapid', 'Austria', 'Sturm', 'LASK', 'Salzburg', 'WAC', 'Hartberg', 'Altach'].map((t) => ballEraOf('ballMix', t)))
    expect(eras.size).toBeGreaterThan(2)
  })

  it('allows 12 or 15 matches per round, 10 is the default', () => {
    expect(maxPickFromData(12)).toBe(12)
    expect(maxPickFromData(15)).toBe(15)
    expect(maxPickFromData(10)).toBeUndefined()
    expect(maxPickFromData(99)).toBeUndefined()
  })

  it('saves and loads both settings, the ball goes online too', () => {
    const game = { ...createTipGame('g1', 1, '2026/27'), badges: 'ball1950' as const, maxPick: 15 as const }
    const back = tipGameFromData(JSON.parse(JSON.stringify(game)))
    expect(back?.badges).toBe('ball1950')
    expect(back?.maxPick).toBe(15)
    expect(publicGameData(game).badges).toBe('ball1950')
    const bad = tipGameFromData({ ...game, badges: 'x', maxPick: 11 })
    expect(bad?.badges).toBeUndefined()
    expect(bad?.maxPick).toBeUndefined()
  })
})
