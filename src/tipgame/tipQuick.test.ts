import { describe, expect, it } from 'vitest'
import { createTipGame, type TipGame } from './tipGame'
import { dayNumber, quickAvailable, quickTips, randomScore, withQuickTips } from './tipQuick'

function game(days = 5): TipGame {
  const g = createTipGame('g', 1, '2026/27')
  g.players = [{ id: 'p', name: 'Anna' }]
  g.days = Array.from({ length: days }, (_, i) => ({
    id: `d${i + 1}`,
    name: `${i + 1}. Spieltag`,
    matches: [
      { id: `m${i}a`, home: 'x', away: 'y', date: '2099-01-01', time: '15:00', result: null },
      { id: `m${i}b`, home: 'x', away: 'y', date: '2000-01-01', time: '15:00', result: null },
      { id: `m${i}c`, home: 'x', away: 'y', date: '2099-01-01', time: '18:00', result: null },
    ],
  }))
  return g
}

describe('Quicktipp', () => {
  it('is available from match day 4', () => {
    const g = game()
    expect(dayNumber(g, 'd4')).toBe(4)
    expect(quickAvailable(g, 'd3')).toBe(false)
    expect(quickAvailable(g, 'd4')).toBe(true)
    expect(quickTips(g, g.days[2], 'p', '2026-12-22T10:00')).toEqual({})
  })
  it('skips started matches and keeps given tips', () => {
    const g = game()
    g.tips.m3a = { p: { home: 9, away: 9 } }
    const t = quickTips(g, g.days[3], 'p', '2026-12-22T10:00')
    expect(Object.keys(t)).toEqual(['m3c'])
    const r = withQuickTips(g, g.days[3], 'p', '2026-12-22T10:00', 5)
    expect(r.count).toBe(1)
    expect(r.game.tips.m3a.p).toEqual({ home: 9, away: 9 })
    expect(r.game.tips.m3c.p).toBeDefined()
  })
  it('gives realistic scores', () => {
    let sum = 0
    for (let i = 0; i < 2000; i++) {
      const s = randomScore()
      expect(s.home).toBeLessThanOrEqual(5)
      sum += s.home + s.away
    }
    expect(sum / 2000).toBeGreaterThan(2)
    expect(sum / 2000).toBeLessThan(3.2)
  })
})
