import { describe, expect, it } from 'vitest'
import type { Attendance } from './attendance'
import { createMatch } from './match'
import { withDetailed, withNote, withPart, withScore } from './performance'
import { matchQuickInfo, playerForm, playerRatingPoints, ratingSummary } from './performanceStats'
import { ratingsCsv } from './ratingsExport'
import { markPairText, playerSeasonRows } from './seasonStats'
import type { Team, TeamPlayer } from './team'

const player = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = { id: 't', name: 'KM', color: '#000', players: [player('a', '7', 'Max'), player('b', '9', 'Ben')], createdAt: 0, updatedAt: 0 }

describe('performance marks over the season', () => {
  const m1 = { ...createMatch(team, 1), date: '2026-12-05', opponent: 'FC A', ratings: withScore(withScore(undefined, 'a', 4)!, 'b', 2)! }
  const m2 = { ...createMatch(team, 1), date: '2026-12-12', opponent: 'FC B', ratings: withScore(undefined, 'a', 3)! }
  const training: Attendance = { id: 's1', teamId: 't', date: '2026-12-08', statuses: { a: 'present' }, ratings: withScore(undefined, 'a', 5)!, updatedAt: 1 }

  it('averages matches and trainings per player', () => {
    const rows = playerSeasonRows(team, [m1, m2], [training])
    const a = rows.find((r) => r.playerId === 'a')!
    expect([a.matchMark, a.matchMarks, a.trainingMark, a.trainingMarks]).toEqual([3.5, 2, 5, 1])
    expect(markPairText(a)).toBe('3,5 / 5')
    expect(markPairText(rows.find((r) => r.playerId === 'b')!)).toBe('2 / –')
    const points = playerRatingPoints('a', [m2, m1], [training], new Map([['s1', 'Rondo']]))
    expect(points.map((p) => [p.date, p.kind, p.label, p.total])).toEqual([
      ['2026-12-05', 'match', 'FC A', 4],
      ['2026-12-08', 'training', 'Rondo', 5],
      ['2026-12-12', 'match', 'FC B', 3],
    ])
    expect(ratingSummary(points)).toEqual({ matchAvg: 3.5, matchCount: 2, trainingAvg: 5, trainingCount: 1 })
  })

  it('writes the sheet as CSV', () => {
    const criteria = [
      { id: 'x', name: 'Technik', weight: 60 },
      { id: 'y', name: 'Taktik', weight: 40 },
    ]
    let r = withDetailed(undefined, true, criteria)!
    r = withPart(withPart(r, 'a', 'x', 4)!, 'a', 'y', 3)!
    r = withNote(r, 'a', 'gut')!
    expect(ratingsCsv(r, team.players).split('\r\n')).toEqual(['﻿Nr.;Name;Technik (60 %);Taktik (40 %);Gesamt;Man of the Match;Notiz', '7;Max;4;3;3,6;;gut', ''])
    expect(ratingsCsv(withScore(undefined, 'b', 5)!, team.players).split('\r\n')[1]).toBe('9;Ben;5;;')
  })

  it('suggests "not played" for the bench without minutes', () => {
    const match = {
      ...createMatch(team, 1),
      durationMin: 60,
      players: [
        { playerId: 'a', name: 'Max', number: '7', role: 'starter' as const },
        { playerId: 'b', name: 'Ben', number: '9', role: 'bench' as const },
        { playerId: 'c', name: 'Cem', number: '3', role: 'bench' as const },
      ],
      events: [{ id: 'e', kind: 'sub' as const, minute: '40', playerId: 'a', otherId: 'c' }],
    }
    expect(matchQuickInfo(match as never)).toEqual({ zero: ['b'], hints: { a: '40 Min.', b: 'nicht eingewechselt', c: '20 Min.' } })
  })
})

describe('playerForm', () => {
  const pts = (...totals: number[]) => totals.map((total, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, kind: 'training' as const, label: 'T', total }))
  it('has no form without marks', () => {
    expect(playerForm([])).toBeNull()
  })
  it('averages the latest five and has no trend without earlier marks', () => {
    expect(playerForm(pts(3, 4, 5))).toEqual({ average: 4, count: 3, trend: null })
  })
  it('shows a trend against the earlier marks', () => {
    expect(playerForm(pts(2, 2, 4, 4, 4, 4, 4))?.trend).toBe('up')
    expect(playerForm(pts(5, 5, 3, 3, 3, 3, 3))?.trend).toBe('down')
    expect(playerForm(pts(4, 4, 4, 4, 4, 4, 4))?.trend).toBeNull()
  })
})
