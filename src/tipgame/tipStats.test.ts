import { describe, expect, it } from 'vitest'
import { createTipGame, parseHonorLines, tipGameFromData, type TipGame } from './tipGame'
import { bestDays, hallOfFame, headToHead, pointsCurve, scoreFrequencies, surpriseMatches, tableHistory } from './tipStats'

function sample(): TipGame {
  const g = createTipGame('g', 1, '2026/27')
  return {
    ...g,
    name: 'Stammtisch',
    teams: [
      { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
      { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
      { id: 'c', name: 'Union Gamma', short: 'UG', color: '#16a34a' },
    ],
    days: [
      { id: 'd1', name: '1. Spieltag', matches: [{ id: 'm1', home: 'a', away: 'b', date: '2026-08-01', time: '15:30', result: { home: 2, away: 1 } }] },
      { id: 'd2', name: '2. Spieltag', matches: [{ id: 'm2', home: 'b', away: 'c', date: '2026-08-08', time: '', result: { home: 0, away: 3 } }] },
      { id: 'd3', name: '3. Spieltag', matches: [{ id: 'm3', home: 'c', away: 'a', date: '2026-08-15', time: '', result: null }] },
    ],
    players: [
      { id: 'p', name: 'Pia' },
      { id: 'q', name: 'Quentin' },
      { id: 'r', name: 'Rudi' },
    ],
    tips: {
      m1: { p: { home: 2, away: 1 }, q: { home: 1, away: 0 }, r: { home: 2, away: 1 } },
      m2: { p: { home: 2, away: 1 }, q: { home: 0, away: 2 }, r: { home: 1, away: 1 } },
      m3: { p: { home: 1, away: 0 } },
    },
  }
}

describe('tip game statistics', () => {
  it('builds the points curve and the ranks after each played day', () => {
    const c = pointsCurve(sample())
    expect(c.days.map((d) => d.name)).toEqual(['1. Spieltag', '2. Spieltag'])
    expect(c.series.map((s) => [s.name, s.points, s.ranks])).toEqual([
      ['Pia', [5, 5], [1, 2]],
      ['Quentin', [3, 7], [3, 1]],
      ['Rudi', [5, 5], [1, 2]],
    ])
  })

  it('compares two players day by day', () => {
    expect(headToHead(sample(), 'p', 'q')).toEqual({
      days: [
        { name: '1. Spieltag', a: 5, b: 3 },
        { name: '2. Spieltag', a: 0, b: 4 },
      ],
      winsA: 1,
      winsB: 1,
      draws: 0,
      totalA: 5,
      totalB: 7,
      sameTips: 0,
    })
    expect(headToHead(sample(), 'p', 'r').sameTips).toBe(1)
  })

  it('counts tips and results, best days and surprises', () => {
    const f = scoreFrequencies(sample())
    expect(f.tips[0]).toEqual({ score: '2:1', count: 3 })
    expect(f.tipCount).toBe(7)
    expect(f.results).toEqual([
      { score: '0:3', count: 1 },
      { score: '2:1', count: 1 },
    ])
    expect(bestDays(sample(), 2)).toEqual([
      { name: 'Pia', day: '1. Spieltag', points: 5 },
      { name: 'Rudi', day: '1. Spieltag', points: 5 },
    ])
    expect(surpriseMatches(sample())[0]).toEqual({ label: 'FCB–UG', result: '0:3', tips: 3, hits: 1 })
  })

  it('follows the league table day by day', () => {
    const h = tableHistory(sample())
    expect(h.days).toEqual(['1. Spieltag', '2. Spieltag'])
    expect(h.teams.find((t) => t.teamId === 'c')!.ranks).toEqual([undefined, 1])
    expect(h.teams[0].teamId).toBe('c')
  })
})

describe('hall of fame', () => {
  it('lists the top 3 of finished games and entries by hand, newest season first', () => {
    const open = sample()
    const closed: TipGame = { ...sample(), id: 'g2', closed: true, honors: [{ id: 'h1', season: '2004/05', places: parseHonorLines('1. Gekko 357\n2) Herta-Pate [345]\n3 Freak') }] }
    const fame = hallOfFame([open, closed])
    expect(fame.map((e) => [e.season, e.places.map((p) => `${p.rank} ${p.name} ${p.points}`), e.honorId ?? null])).toEqual([
      ['2026/27', ['1 Quentin 7', '2 Pia 5', '2 Rudi 5'], null],
      ['2004/05', ['1 Gekko 357', '2 Herta-Pate 345', '3 Freak 0'], 'h1'],
    ])
  })

  it('keeps closed, prizes and honors when loading', () => {
    const g = { ...sample(), closed: true as const, prizes: '1. Platz: Trikot', honors: [{ id: 'h1', season: '2004/05', places: [{ rank: 1, name: 'Gekko', points: 357 }, { rank: 0, name: 'x', points: 1 }] }] }
    const back = tipGameFromData(JSON.parse(JSON.stringify(g)))!
    expect([back.closed, back.prizes, back.honors]).toEqual([true, '1. Platz: Trikot', [{ id: 'h1', season: '2004/05', places: [{ rank: 1, name: 'Gekko', points: 357 }] }]])
    expect('closed' in tipGameFromData(JSON.parse(JSON.stringify(sample())))!).toBe(false)
  })
})
