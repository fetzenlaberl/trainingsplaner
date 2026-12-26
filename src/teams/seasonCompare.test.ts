import { describe, expect, it } from 'vitest'
import type { Attendance } from './attendance'
import { isPlayed, type Match } from './match'
import { withScore } from './performance'
import { changeText, compareHighlights, compareRanges, compareSeason, rangeProblem, signedText, sortComparison, valueText } from './seasonCompare'
import type { Team, TeamPlayer } from './team'

const pl = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = { id: 't', name: 'U15', color: '#000', players: [pl('a', '1', 'Anna'), pl('b', '7', 'Ben'), pl('c', '9', 'Cem')], createdAt: 1, updatedAt: 1 }
const match = (date: string, goalsFor: number | null, goalsAgainst: number | null, starters = ['a', 'b'], score = 3): Match => ({
  id: date, teamId: 't', date, time: '', competition: '', opponent: 'X', venue: 'home', goalsFor, goalsAgainst, halfFor: null, halfAgainst: null,
  players: ['a', 'b'].map((id) => ({ playerId: id, name: id, number: '', role: starters.includes(id) ? 'starter' : 'bench' })),
  events: [], notes: '', createdAt: 1, updatedAt: 1, ratings: goalsFor === null ? undefined : (withScore(undefined, 'a', score) ?? undefined),
})
const att = (date: string, statuses: Attendance['statuses']): Attendance => ({ id: date, teamId: 't', date, statuses, updatedAt: 1 })
const today = '2026-12-26'
const ranges = compareRanges('autumn', today)

const matches = [
  match('2026-08-01', 1, 0, ['a'], 2), match('2026-08-08', 0, 2, ['a'], 2), match('2026-08-15', 0, 1, ['a'], 2),
  match('2026-10-01', 2, 0, ['a', 'b'], 4), match('2026-10-08', 3, 1, ['b'], 4), match('2026-10-15', 1, 1, ['b'], 4),
  match('2026-12-30', null, null),
]
const attendance = [
  ...['2026-08-02', '2026-08-04', '2026-08-06'].map((d) => att(d, { a: 'present', b: 'absent', c: 'present' })),
  ...['2026-10-02', '2026-10-04', '2026-10-06'].map((d) => att(d, { a: 'present', b: 'present' })),
]

describe('season comparison', () => {
  it('knows the ranges and warns about wrong ones', () => {
    expect(ranges).toEqual({ before: { from: '2026-07-01', to: '2026-09-30' }, after: { from: '2026-10-01', to: '2026-12-31' } })
    expect(compareRanges('halves', '2027-03-01').after).toEqual({ from: '2027-01-01', to: '2027-06-30' })
    expect(rangeProblem(ranges)).toBeNull()
    expect(rangeProblem({ ...ranges, after: { from: '2026-09-30', to: '' } })).toContain('überschneiden')
    expect(rangeProblem({ ...ranges, before: { from: '2026-09-30', to: '2026-07-01' } })).toContain('Von')
  })

  it('compares the team per game and leaves planned matches out', () => {
    expect(isPlayed(match(today, null, null), today)).toBe(false)
    expect(isPlayed(match(today, 0, 0), today)).toBe(true)
    expect(isPlayed(match('2026-12-01', null, null), today)).toBe(true)
    expect(isPlayed({ ...match('', null, null) }, today)).toBe(false)
    expect(isPlayed(match('', 2, 1), today)).toBe(true)
    const c = compareSeason(team, matches, attendance, ranges, today)
    expect(c.games).toEqual({ before: 3, after: 3 })
    const by = Object.fromEntries(c.team.map((r) => [r.key, r.value]))
    expect(by.points).toMatchObject({ before: 1, change: 1.33 })
    expect(by.against.change).toBe(-0.33)
    expect(by.attendance).toEqual({ before: 67, after: 100, change: 33, thin: false })
  })

  it('compares the players and sorts by the change, without a change last', () => {
    const c = compareSeason(team, matches, attendance, ranges, today)
    const [a, b, cem] = c.players
    expect(a.values.play).toMatchObject({ before: 100, after: 33, change: -67 })
    expect(a.values.matchMark).toMatchObject({ before: 2, after: 4, change: 2 })
    expect(b.values.attendance).toMatchObject({ before: 0, after: 100, change: 100 })
    expect(cem.values.attendance).toEqual({ before: 100, after: null, change: null, thin: false })
    expect(sortComparison(c.players, 'play', true).map((r) => r.playerId)).toEqual(['b', 'a', 'c'])
    expect(sortComparison(c.players, 'play', false).map((r) => r.playerId)).toEqual(['a', 'b', 'c'])
  })

  it('picks the highlights over both ranges', () => {
    const h = compareHighlights(compareSeason(team, matches, attendance, ranges, today))
    expect(h.minutes.map((x) => x.player)).toEqual(['1 Anna', '7 Ben'])
    expect(h.minutes[0].text).toBe('360 Min. (67 %)')
    expect(h.attendance.map((x) => [x.playerId, x.text])).toEqual([['a', '100 % (6 von 6)'], ['c', '100 % (3 von 3)'], ['b', '50 % (3 von 6)']])
    expect(h.up.map((x) => `${x.player} ${x.text} ${x.change}`)).toEqual(['7 Ben Training: 0 % auf 100 % +100', '7 Ben Spielzeit: 0 % auf 100 % +100', '1 Anna Note Spiele: 2 auf 4 +2'])
    expect(h.down.map((x) => x.playerId + x.change)).toEqual(['a-67'])
    expect(compareHighlights(compareSeason(team, matches, attendance, ranges, today), 1).up).toHaveLength(1)
    expect(signedText({ before: 1, after: null, change: null, thin: false })).toBe('')
  })

  it('shows no change from too little data', () => {
    const c = compareSeason(team, matches.slice(1), attendance.slice(1), ranges, today)
    expect(c.team.every((r) => r.value.thin && r.value.change === null)).toBe(true)
    expect(c.players[0].values.play).toMatchObject({ thin: true, change: null })
    expect(changeText(c.players[0].values.play)).toBe('zu wenig Daten')
  })

  it('writes values and changes', () => {
    const v = (change: number | null) => ({ before: 1, after: 1, change, thin: false })
    expect([changeText(v(1.5)), changeText(v(-12)), changeText(v(0)), changeText(v(null))]).toEqual(['▲ 1,5', '▼ 12', '= gleich', ''])
    expect([valueText(1.333, ''), valueText(54, '%'), valueText(null, '%')]).toEqual(['1,33', '54 %', '–'])
  })
})
