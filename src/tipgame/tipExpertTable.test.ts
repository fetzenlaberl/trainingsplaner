import { describe, expect, it } from 'vitest'
import { createTipGame, type TipGame } from './tipGame'
import { duelQuote, expertCsv, expertMessage, expertTable } from './tipExpertTable'

// Default points: tendency 3 + home goals 1 + away goals 1 (exact = 5)
function game(id: string, season: string, expert: TipGame['expert']): TipGame {
  const g = createTipGame(id, 1, season)
  return {
    ...g,
    name: 'Stammtisch',
    teams: [
      { id: 'a', name: 'Alpha', short: 'A', color: '#dc2626' },
      { id: 'b', name: 'Beta', short: 'B', color: '#2563eb' },
    ],
    days: [
      { id: 'd1', name: '1', matches: [{ id: 'm1', home: 'a', away: 'b', date: '2026-08-01', time: '15:00', result: { home: 2, away: 0 } }] },
      { id: 'd2', name: '2', matches: [{ id: 'm2', home: 'b', away: 'a', date: '2026-08-08', time: '15:00', result: { home: 1, away: 1 } }] },
      { id: 'd3', name: '3', matches: [{ id: 'm3', home: 'a', away: 'b', date: '2026-08-15', time: '15:00', result: null }] },
    ],
    players: [
      { id: 'p', name: 'Pia' },
      { id: 'q', name: 'Quentin' },
    ],
    tips: {
      m1: { p: { home: 2, away: 0 }, q: { home: 0, away: 1 } },
      m2: { p: { home: 0, away: 2 }, q: { home: 1, away: 1 } },
    },
    ...(expert ? { expert } : {}),
  }
}

describe('expert table over all tip games', () => {
  it('adds up the same expert across tip games and counts the duels', () => {
    const one = game('g1', '2025/26', { name: 'Pistor', tips: { m1: { home: 1, away: 0 }, m2: { home: 1, away: 1 }, m3: { home: 3, away: 3 } } })
    const two = game('g2', '2026/27', { name: 'pistor ', tips: { m1: { home: 2, away: 0 } } })
    const other = game('g3', '2026/27', { name: 'Herbert', tips: {} })
    const none = game('g4', '2026/27', undefined)
    const rows = expertTable([two, one, other, none])
    expect(rows).toHaveLength(1)
    const r = rows[0]
    expect(r.name).toBe('pistor ')
    expect(r.seasons).toEqual(['Stammtisch 2025/26', 'Stammtisch 2026/27'])
    // g1: m1 tendency + away goals = 4, m2 exact = 5; g2: m1 exact = 5 → 14 points from 3 tipped matches
    expect([r.points, r.tipped, r.exact, r.tendencies, r.perMatch]).toEqual([14, 3, 2, 3, 4.67])
    // g1 day 1: expert 4, Pia 5 (lost), Quentin 0 (won); day 2: expert 5, Pia 0 (won), Quentin 5 (draw)
    // g2 day 1: expert 5, Pia 5 (draw), Quentin 0 (won); g2 day 2: expert did not tip → no duel
    expect([r.won, r.draw, r.lost, r.days, r.daysTop]).toEqual([3, 2, 1, 3, 2])
    expect(duelQuote(r)).toBe(67)
  })

  it('sorts by points per match and writes CSV and message', () => {
    const a = game('g1', '2025/26', { name: 'Anna', tips: { m1: { home: 2, away: 0 } } })
    const b = game('g2', '2025/26', { name: 'Bert', tips: { m1: { home: 1, away: 0 }, m2: { home: 1, away: 1 } } })
    const rows = expertTable([b, a])
    expect(rows.map((r) => [r.name, r.perMatch])).toEqual([
      ['Anna', 5],
      ['Bert', 4.5],
    ])
    const csv = expertCsv(rows)
    expect(csv.startsWith('﻿Platz;Experte;')).toBe(true)
    expect(csv).toContain('1;Anna;Stammtisch 2025/26;5;1;5;1;1;1;1;0;75;1/1')
    expect(expertMessage(rows)).toContain('2. Bert: 9 Pkt., Ø 4,5 je Spiel, Duelle')
    expect(duelQuote({ won: 0, draw: 0, lost: 0 })).toBeNull()
  })
})

describe('a different expert each week', () => {
  it('lists every week as its own expert: pundit by name, calculator as Experte_date', () => {
    const g = game('g1', '2026/27', {
      name: 'Experte',
      tips: { m1: { home: 2, away: 0 }, m2: { home: 1, away: 1 } },
      days: { d1: 'Toni' },
    })
    const rows = expertTable([g])
    expect(rows.map((r) => r.name).sort()).toEqual(['Experte_080826', 'Toni'])
    expect(rows.find((r) => r.name === 'Toni')?.points).toBe(5)
    expect(rows.find((r) => r.name === 'Experte_080826')?.points).toBe(5)
  })

  it('keeps a season-long expert with a name of his own as one row', () => {
    const g = game('g1', '2026/27', { name: 'Bert', tips: { m1: { home: 2, away: 0 }, m2: { home: 1, away: 1 } } })
    expect(expertTable([g]).map((r) => r.name)).toEqual(['Bert'])
  })

  it('names the title of the message', () => {
    const g = game('g1', '2026/27', { name: 'Bert', tips: { m1: { home: 2, away: 0 } } })
    expect(expertMessage(expertTable([g]), 'Experten der Saison 2026/27').startsWith('🎓 Experten der Saison 2026/27')).toBe(true)
  })
})
