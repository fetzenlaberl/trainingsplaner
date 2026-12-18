import { describe, expect, it } from 'vitest'
import { dayImageModel, dayImageName, imageHeight } from './dayImage'
import { createTipGame, type TipGame } from './tipGame'

function game(): TipGame {
  const g = createTipGame('g', 1, '2026/27')
  return {
    ...g,
    name: 'Stammtisch',
    colors: { Bundesliga: '#dc2626' },
    league: 'Bundesliga',
    teams: [
      { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
      { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
      { id: 'c', name: 'Union Gamma', short: 'UG', color: '#16a34a' },
    ],
    days: [
      {
        id: 'd1',
        name: '1. Spieltag',
        matches: [
          { id: 'm1', home: 'a', away: 'b', date: '2026-08-01', time: '15:30', result: { home: 2, away: 1 } },
          { id: 'm2', home: 'b', away: 'c', date: '2026-08-02', time: '', result: null },
        ],
      },
      { id: 'd2', name: '2. Spieltag', matches: [{ id: 'm3', home: 'c', away: 'a', date: '', time: '', result: null }] },
    ],
    players: [
      { id: 'p', name: 'Pia' },
      { id: 'q', name: 'Quentin' },
      { id: 'r', name: 'Rudi' },
    ],
    tips: { m1: { p: { home: 2, away: 1 }, q: { home: 1, away: 0 } } },
  }
}

describe('match day as a picture', () => {
  it('shows scores, kick-off of open matches, the day and the ranking', () => {
    const m = dayImageModel(game(), game().days[0])
    expect(m.title).toBe('Stammtisch 2026/27')
    expect(m.dates).toBe('Sa 1.8. – So 2.8.')
    expect(m.state).toBe('running')
    expect(m.matches.map((x) => [x.home, x.away, x.score, x.done, x.stripe])).toEqual([
      ['SV Alpha', 'FC Beta', '2:1', true, '#dc2626'],
      ['FC Beta', 'Union Gamma', 'So 2.8.', false, '#dc2626'],
    ])
    expect(m.dayTop).toEqual([
      { name: 'Pia', points: 5, winner: true },
      { name: 'Quentin', points: 3, winner: false },
    ])
    expect(m.table.map((r) => [r.rank, r.name, r.points])).toEqual([
      [1, 'Pia', 5],
      [2, 'Quentin', 3],
      [3, 'Rudi', 0],
    ])
    expect(dayImageModel(game(), game().days[0], 2).more).toBe(1)
  })

  it('an open day invites to tip without tables', () => {
    const g = { ...game(), tips: {} }
    const m = dayImageModel(g, g.days[1])
    expect(m.state).toBe('open')
    expect(m.matches[0].score).toBe('–:–')
    expect(m.dayTop).toEqual([])
    expect(m.table).toEqual([])
    expect(m.dates).toBe('')
    expect(imageHeight(m)).toBeGreaterThan(300)
  })

  it('names the file', () => {
    expect(dayImageName({ name: 'Stammtisch Größe' }, { name: '1. Spieltag' })).toBe('stammtisch-grosse-1-spieltag.png')
    expect(dayImageName({ name: '' }, { name: '' })).toBe('tippspiel-spieltag.png')
  })
})
