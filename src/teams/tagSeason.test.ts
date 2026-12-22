import { describe, expect, it } from 'vitest'
import { createMatch, type Match } from './match'
import type { MatchTag } from './matchTagData'
import { isTaggedMatch, playerTagHistory, tagHistoryText, tagSeasonComparison, tagSeasonCsvLines, tagSeasonRows } from './tagSeason'
import type { Team } from './team'

const team: Team = {
  id: 't',
  name: 'U13',
  color: '#fff',
  players: [
    { id: 'p10', name: 'Max', number: '10', position: null, starter: true },
    { id: 'p7', name: 'Ali', number: '7', position: null, starter: true },
  ],
  createdAt: 1,
  updatedAt: 1,
} as Team

let n = 0
const tag = (p: Partial<MatchTag>): MatchTag => ({ id: `t${n++}`, side: 'own', playerId: 'p10', action: 'pass', result: 'plus', half: 1, minute: '10', createdAt: n, ...p })

function match(id: string, date: string, tags: MatchTag[], extra: Partial<Match> = {}): Match {
  return {
    ...createMatch(team, 1),
    id,
    date,
    opponent: `Gegner ${id}`,
    durationMin: 60,
    players: [
      { playerId: 'p10', name: 'Max', number: '10', role: 'starter' },
      { playerId: 'p7', name: 'Ali', number: '7', role: 'starter' },
      { playerId: 'gone', name: 'Tim', number: '5', role: 'starter' },
    ],
    tags,
    ...extra,
  }
}

const m1 = match('a', '2026-09-01', [tag({}), tag({ result: 'minus' }), tag({ playerId: 'p7', action: 'duel' }), tag({ playerId: 'gone', action: 'loss', result: 'done' })])
const m2 = match('b', '2026-09-08', [tag({}), tag({ action: 'duel', result: 'minus' }), tag({ side: 'opponent', playerId: null, action: 'shot', result: 'wide' })])
const untagged = match('c', '2026-09-15', [])
const scouting = match('d', '2026-09-20', [tag({ side: 'opponent', playerId: null, action: 'duel' })], { tagMode: 'scouting' })

describe('season figures from tagging', () => {
  it('knows which matches count for own players', () => {
    expect(isTaggedMatch(m1)).toBe(true)
    expect(isTaggedMatch(untagged)).toBe(false)
    expect(isTaggedMatch(scouting)).toBe(false)
  })

  it('adds up tags and minutes only over tagged matches', () => {
    const rows = tagSeasonRows(team, [m1, m2, untagged, scouting])
    expect(rows.map((r) => r.name)).toEqual(['Max', 'Ali', 'Tim'])
    const max = rows[0]
    expect(max).toMatchObject({ matches: 2, minutes: 120, total: 4, per90: 3 })
    expect(max.actions.pass).toMatchObject({ total: 3, rate: 67 })
    expect(max.actions.duel).toMatchObject({ total: 1, rate: 0 })
    expect(rows[2]).toMatchObject({ inSquad: false, total: 1 })
  })

  it('compares own team and opponents over all matches with tags', () => {
    const c = tagSeasonComparison([m1, m2, untagged, scouting])
    expect(c.matches).toBe(3)
    expect(c.rows.find((r) => r.key === 'duel')).toMatchObject({ own: 2, opponent: 1 })
  })

  it('lists a player over time and sums it up', () => {
    const h = playerTagHistory('p10', [m2, untagged, m1])
    expect(h.map((x) => [x.date, x.total, x.pass, x.duel])).toEqual([
      ['2026-09-01', 2, 50, null],
      ['2026-09-08', 2, 100, 0],
    ])
    expect(tagHistoryText(h)).toBe('2 getaggte Spiele · 4 Aktionen · 3 pro 90 · Pass 67 % · Zweikampf 0 %')
    expect(tagHistoryText([])).toBe('')
  })

  it('writes a CSV block', () => {
    const lines = tagSeasonCsvLines(tagSeasonRows(team, [m1]))
    expect(lines[1]).toContain('Spiele getaggt;Minuten;Aktionen;pro 90;Pass')
    expect(lines[2]).toBe('10;Max;1;60;2;3;2 · 50 %;–;–;–;–;–;–;–;–;–;–;–;–;–')
  })
})
