import { describe, expect, it } from 'vitest'
import type { Attendance } from './attendance'
import { cellText, columnTitle, markGrid, markGridCsv, sortGridRows } from './markGrid'
import type { Match } from './match'
import type { Ratings } from './performance'
import type { Team, TeamPlayer } from './team'

const pl = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = { id: 't', name: 'U15', color: '#000', players: [pl('c', '9', 'Cem'), pl('a', '1', 'Anna'), pl('b', '7', 'Ben')], createdAt: 1, updatedAt: 1 }
const ratings = (players: Record<string, number>, motm?: string): Ratings => ({
  scale: 5,
  players: Object.fromEntries(Object.entries(players).map(([id, score]) => [id, { score }])),
  ...(motm ? { motm } : {}),
})
const match = (id: string, date: string, r?: Ratings, opponent = 'FC ' + id): Match => ({
  id,
  teamId: 't',
  date,
  time: '',
  competition: '',
  opponent,
  venue: 'home',
  goalsFor: null,
  goalsAgainst: null,
  halfFor: null,
  halfAgainst: null,
  players: [],
  events: [],
  notes: '',
  createdAt: 1,
  updatedAt: 1,
  ...(r ? { ratings: r } : {}),
})
const att = (id: string, date: string, r?: Ratings): Attendance => ({ id, teamId: 't', date, statuses: {}, updatedAt: 1, ...(r ? { ratings: r } : {}) })

describe('mark grid', () => {
  const matches = [
    match('m2', '2026-10-10', ratings({ a: 2, b: 5 }, 'b')),
    match('m1', '2026-10-03', ratings({ a: 4, b: 0 })),
    match('m0', '2026-09-26'), // not rated: no column
    match('m3', '2026-10-17', ratings({ a: 2, b: 4 }), '  '),
    match('m4', '2026-10-24', ratings({ a: 1, b: 5 })),
    { ...match('other', '2026-10-01', ratings({ a: 5 })), teamId: 'x' },
  ]
  const attendance = [att('s1', '2026-10-03', ratings({ a: 3 }, 'a')), att('s0', '2026-10-01')]

  it('has one column per rated match, oldest first, and rows by number', () => {
    const g = markGrid(team, matches, attendance, 'matches')
    expect(g.columns.map((c) => c.id)).toEqual(['m1', 'm2', 'm3', 'm4'])
    expect(g.columns[2].label).toBe('Spiel')
    expect(g.rows.map((r) => r.playerId)).toEqual(['a', 'b', 'c'])
    const ben = g.rows[1]
    expect(ben.cells).toEqual([
      { mark: 0, motm: false },
      { mark: 5, motm: true },
      { mark: 4, motm: false },
      { mark: 5, motm: false },
    ])
    // 0 counts in no average
    expect(ben).toMatchObject({ average: 4.7, marks: 3, motm: 1, form: 4.7, trend: null })
    expect(g.rows[2]).toMatchObject({ average: null, marks: 0, form: null, trend: null })
    expect(g.rows[2].cells.every((c) => c.mark === null)).toBe(true)
  })

  it('shows the form of the latest marks with a trend', () => {
    const anna = markGrid(team, matches, attendance, 'matches').rows[0]
    // 4, 2, 2, 1 → average 2.3, latest three 1.7
    expect(anna).toMatchObject({ average: 2.3, form: 1.7, trend: 'down' })
  })

  it('takes trainings with their session titles, or both', () => {
    const t = markGrid(team, matches, attendance, 'trainings', { s1: 'Torschuss' })
    expect(t.columns).toEqual([{ kind: 'training', id: 's1', date: '2026-10-03', label: 'Torschuss' }])
    expect(t.rows[0].cells).toEqual([{ mark: 3, motm: true }])
    const both = markGrid(team, matches, attendance, 'both')
    // Training before the match on the same day
    expect(both.columns.map((c) => c.id)).toEqual(['s1', 'm1', 'm2', 'm3', 'm4'])
    expect(both.columns[0].label).toBe('Training')
  })

  it('sorts by average or form, players without marks last', () => {
    const rows = markGrid(team, matches, attendance, 'matches').rows
    expect(sortGridRows(rows, 'average').map((r) => r.playerId)).toEqual(['b', 'a', 'c'])
    expect(sortGridRows(rows, 'form').map((r) => r.playerId)).toEqual(['b', 'a', 'c'])
    expect(sortGridRows(rows, 'number')).toBe(rows)
  })

  it('writes texts and a CSV', () => {
    expect(columnTitle({ kind: 'match', id: 'm', date: '2026-10-03', label: 'FC X' })).toBe('03.10. FC X')
    expect(cellText({ mark: 3.5, motm: true })).toBe('3,5 🏆')
    expect(cellText({ mark: null, motm: false })).toBe('')
    const csv = markGridCsv(markGrid(team, matches, attendance, 'matches')).split('\r\n')
    expect(csv[0]).toBe('﻿Nr.;Name;Spiel 03.10. FC m1;Spiel 10.10. FC m2;Spiel 17.10. Spiel;Spiel 24.10. FC m4;Schnitt;Noten;Form (letzte 3);Man of the Match')
    expect(csv[2]).toBe('7;Ben;0;5 MotM;4;5;4,7;3;4,7;1')
    expect(csv[3]).toBe('9;Cem;;;;;;0;;0')
  })
})
