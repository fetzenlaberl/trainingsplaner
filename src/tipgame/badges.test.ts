import { describe, expect, it } from 'vitest'
import { BALL_ERAS, badgeStyleFromData, ballEraOf, maxPickFromData, tintFromData } from './badges'
import { abbreviate, emblemOf } from './competitionEmblem'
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

describe('logos, tint and competition emblems', () => {
  it('keeps logo styles and a valid tint', () => {
    expect(badgeStyleFromData('logo08')).toBe('logo08')
    expect(ballEraOf('logo08', 'Rapid')).toBeNull()
    expect(tintFromData('#ABCDEF')).toBe('#abcdef')
    expect(tintFromData('red')).toBeUndefined()
    const game = { ...createTipGame('g1', 1, ''), badges: 'logo01' as const, badgeTint: '#112233' }
    const back = tipGameFromData(JSON.parse(JSON.stringify(game)))
    expect([back?.badges, back?.badgeTint]).toEqual(['logo01', '#112233'])
    expect(publicGameData(game).badgeTint).toBe('#112233')
  })

  it('gives known competitions their abbreviation and the others initials', () => {
    expect(emblemOf('Champions League')).toMatchObject({ abbr: 'CL', kind: 'cup' })
    expect(emblemOf('Premier League', '#ff0000')).toMatchObject({ abbr: 'PL', kind: 'league', color: '#ff0000' })
    expect(emblemOf('1. Klasse Nordwest')).toMatchObject({ abbr: '1KN', kind: 'regional' })
    expect(emblemOf('WM-Qualifikation').kind).toBe('nation')
    expect(abbreviate('Gebietsliga West')).toBe('GW')
    expect(emblemOf('Irgendwas').color).toBe(emblemOf('Irgendwas').color)
  })
})
