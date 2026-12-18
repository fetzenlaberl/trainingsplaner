import { describe, expect, it } from 'vitest'
import { calculatedTip, dayDuel, expertBonusPoints, expertFromData, expertSeason, withCalculatedTips, withExpertOn, withExpertSettings, withExpertTip } from './tipExpert'
import { createTipGame, ranking, tipGameFromData, type TipGame } from './tipGame'
import { publicGameData } from './online'

function sample(): TipGame {
  const g = createTipGame('g', 1, '2026/27')
  return {
    ...g,
    teams: [
      { id: 'a', name: 'Alpha', short: 'A', color: '#dc2626' },
      { id: 'b', name: 'Beta', short: 'B', color: '#2563eb' },
      { id: 'c', name: 'Gamma', short: 'C', color: '#16a34a' },
    ],
    days: [
      { id: 'd1', name: '1', matches: [{ id: 'm1', home: 'a', away: 'b', date: '2026-08-01', time: '15:00', result: { home: 3, away: 0 } }, { id: 'm2', home: 'c', away: 'a', date: '2026-08-01', time: '18:00', result: { home: 0, away: 2 } }] },
      { id: 'd2', name: '2', matches: [{ id: 'm3', home: 'a', away: 'c', date: '2026-08-08', time: '15:00', result: null }, { id: 'm4', home: 'b', away: 'c', date: '2026-08-08', time: '15:00', result: null }] },
    ],
    players: [
      { id: 'p', name: 'Pia' },
      { id: 'q', name: 'Quentin' },
      { id: 'r', name: 'Rudi' },
    ],
    tips: {
      m1: { p: { home: 3, away: 0 }, q: { home: 1, away: 0 }, r: { home: 0, away: 1 } },
      m2: { p: { home: 0, away: 1 }, q: { home: 1, away: 1 } },
    },
  }
}

describe('expert tip', () => {
  it('keeps the bonus of an expert that is already there when switched on again', () => {
    const g = withExpertSettings(withExpertOn(sample(), true, 1), { bonus: 0 }, 2)
    expect(withExpertOn(g, true, 3).expert?.bonus).toBeUndefined()
  })

  it('stores, reads and clears the expert', () => {
    let g = withExpertOn(sample(), true, 2)
    expect(g.expert).toEqual({ name: 'Experte', tips: {}, bonus: 3 })
    g = withExpertSettings(withExpertTip(g, 'm1', { home: 2, away: 0 }, 3), { name: 'Pistor', bonus: 2 }, 4)
    expect(tipGameFromData(JSON.parse(JSON.stringify(g)))!.expert).toEqual({ name: 'Pistor', tips: { m1: { home: 2, away: 0 } }, bonus: 2 })
    expect(expertFromData({ name: ' ', tips: { m1: { home: 1, away: 0 }, ghost: { home: 1, away: 1 }, m2: { home: -1, away: 0 } }, bonus: 99 }, new Set(['m1', 'm2']))).toEqual({ name: 'Experte', tips: { m1: { home: 1, away: 0 } }, bonus: 10 })
    expect(withExpertSettings(g, { bonus: 0 }, 5).expert!.bonus).toBeUndefined()
    expect(withExpertTip(g, 'm1', null, 6).expert!.tips).toEqual({})
    expect(withExpertOn(g, false, 7).expert).toBeUndefined()
  })

  it('compares every player with the expert per day and over the season', () => {
    let g = withExpertOn(sample(), true, 2)
    g = withExpertTip(withExpertTip(g, 'm1', { home: 2, away: 0 }, 3), 'm2', { home: 1, away: 1 }, 3)
    // rules 3/1/1/0: expert 2:0 vs 3:0 → 3 + 1 (away) = 4; 1:1 vs 0:2 → 0
    const duel = dayDuel(g, g.days[0])!
    expect(duel.expertPoints).toBe(4)
    expect(duel.finished).toBe(true)
    // Pia 3:0 exact = 5, 0:1 vs 0:2 = 3+1 = 4 → 9; Quentin 1:0 = 3+1 = 4, 1:1 = 0 → 4; Rudi 0 → lost
    expect(duel.players).toEqual({ p: { points: 9, outcome: 'won' }, q: { points: 4, outcome: 'draw' }, r: { points: 0, outcome: 'lost' } })
    expect(dayDuel(g, g.days[1])).toBeNull()
    expect(expertSeason(g).map((r) => [r.name, r.won, r.draw, r.lost])).toEqual([['Pia', 1, 0, 0], ['Quentin', 0, 1, 0], ['Rudi', 0, 0, 1]])
    // a new expert gives 3 bonus points per beaten match day; switched off with 0
    expect(expertBonusPoints(g)).toEqual({ p: 3 })
    expect(expertBonusPoints(withExpertSettings(g, { bonus: 0 }, 3))).toEqual({})
    g = withExpertSettings(g, { bonus: 2 }, 4)
    expect(expertBonusPoints(g)).toEqual({ p: 2 })
    const pia = ranking(g).find((r) => r.playerId === 'p')!
    expect([pia.points, pia.duel]).toEqual([11, 2])
  })

  it('works out tips from the results so far', () => {
    const g = withExpertOn(sample(), true, 2)
    // nothing known: home side 2:1
    expect(calculatedTip({ ...g, days: [] }, g.days[1].matches[0])).toEqual({ home: 2, away: 1 })
    // Alpha scored 5 and conceded none, Gamma lost: Alpha at home wins
    const tip = calculatedTip(g, g.days[1].matches[0])
    expect(tip.home).toBeGreaterThan(tip.away)
    const { game, count } = withCalculatedTips(g, g.days[1], (m) => m.id !== 'm4', 5)
    expect(count).toBe(1)
    expect(Object.keys(game.expert!.tips)).toEqual(['m3'])
    expect(withCalculatedTips(game, game.days[1], () => true, 6).count).toBe(1)
  })

  it('sends the expert online only when the server can hide his tips', () => {
    const g = withExpertTip(withExpertOn(sample(), true, 2), 'm3', { home: 1, away: 0 }, 3)
    expect(publicGameData(g)).not.toHaveProperty('expert')
    expect(publicGameData(g, true).expert).toEqual({ name: 'Experte', tips: { m3: { home: 1, away: 0 } }, bonus: 3 })
  })
})
