import { describe, expect, it } from 'vitest'
import { allTimeCsv, allTimeMessage, allTimeTable } from './tipAllTime'
import { createTipGame, type TipGame } from './tipGame'

function season(id: string, label: string, names: [string, string, string]): TipGame {
  const g = createTipGame(id, 1, label)
  return {
    ...g,
    name: 'Stammtisch',
    teams: [
      { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
      { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
      { id: 'c', name: 'Union Gamma', short: 'UG', color: '#16a34a' },
    ],
    days: [
      { id: 'd1', name: '1. Spieltag', matches: [{ id: 'm1', home: 'a', away: 'b', date: '', time: '', result: { home: 2, away: 1 } }] },
      { id: 'd2', name: '2. Spieltag', matches: [{ id: 'm2', home: 'b', away: 'c', date: '', time: '', result: { home: 0, away: 3 } }] },
    ],
    players: [
      { id: 'p', name: names[0] },
      { id: 'q', name: names[1] },
      { id: 'r', name: names[2] },
      { id: 'x', name: 'Nie getippt' },
    ],
    tips: {
      m1: { p: { home: 2, away: 1 }, q: { home: 1, away: 0 }, r: { home: 2, away: 1 } },
      m2: { p: { home: 2, away: 1 }, q: { home: 0, away: 2 }, r: { home: 1, away: 1 } },
    },
  }
}

const games = (): TipGame[] => [
  { ...season('g1', '2026/27', ['Pia', 'Quentin', 'Rudi']), honors: [{ id: 'h', season: '2005/06', places: [{ rank: 1, name: 'Pia', points: 300 }, { rank: 2, name: 'Max', points: 280 }] }] },
  { ...season('g2', '2027/28', ['Pia', 'quentin', 'Rüdi']), closed: true },
]

describe('all-time table of the tip game', () => {
  it('adds up seasons, matches names and counts titles', () => {
    const rows = allTimeTable(games())
    expect(rows.map((r) => [r.name, r.seasons, r.titles, r.podiums, r.points, r.perMatch])).toEqual([
      ['Pia', 3, 1, 3, 310, 2.5],
      ['Max', 1, 0, 1, 280, null],
      ['Quentin', 2, 2, 2, 14, 3.5],
      ['Rüdi', 2, 0, 2, 10, 2.5],
    ])
    expect(rows[0].best).toEqual({ rank: 1, season: 'Stammtisch 2005/06' })
    expect(rows[3].best).toEqual({ rank: 2, season: 'Stammtisch 2026/27' })
  })

  it('sorts and filters', () => {
    expect(allTimeTable(games(), {}, 'titles').map((r) => r.name)).toEqual(['Quentin', 'Pia', 'Rüdi', 'Max'])
    expect(allTimeTable(games(), {}, 'perMatch').map((r) => r.name)).toEqual(['Quentin', 'Pia', 'Rüdi', 'Max'])
    expect(allTimeTable(games(), { onlyClosed: true, honors: false }).map((r) => [r.name, r.points])).toEqual([
      ['quentin', 7],
      ['Pia', 5],
      ['Rüdi', 5],
    ])
    expect(allTimeTable(games(), { gameIds: ['g2'] }).map((r) => r.seasons)).toEqual([1, 1, 1])
  })

  it('writes CSV and a message', () => {
    const rows = allTimeTable(games())
    expect(allTimeCsv(rows).split('\r\n')[1]).toBe('1;Pia;3;1;3;310;2,5;4;2;2;2;1. (Stammtisch 2005/06)')
    const msg = allTimeMessage(rows, 3, 2)
    expect(msg.split('\n')).toEqual(['📜 Ewige Tabelle – 3 Saisons', '', '🥇 Pia – 310 P. · 🏆 (3 Saisons)', '🥈 Max – 280 P. (1 Saison)', '… und 2 weitere'])
  })
})
