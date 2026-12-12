import { describe, expect, it } from 'vitest'
import type { Attendance } from './attendance'
import { createMatch } from './match'
import { withDetailed, withNote, withPart, withScore } from './performance'
import { playerRatingPoints, ratingSummary } from './performanceStats'
import { ratingsCsv } from './ratingsExport'
import { markPairText, playerSeasonRows } from './seasonStats'
import type { Team, TeamPlayer } from './team'

const player = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = { id: 't', name: 'KM', color: '#000', players: [player('a', '7', 'Max'), player('b', '9', 'Ben')], createdAt: 0, updatedAt: 0 }

describe('performance marks over the season', () => {
  const m1 = { ...createMatch(team, 1), date: '2026-12-05', opponent: 'FC A', ratings: withScore(withScore(undefined, 'a', 8)!, 'b', 5)! }
  const m2 = { ...createMatch(team, 1), date: '2026-12-12', opponent: 'FC B', ratings: withScore(undefined, 'a', 7)! }
  const training: Attendance = { id: 's1', teamId: 't', date: '2026-12-08', statuses: { a: 'present' }, ratings: withScore(undefined, 'a', 6)!, updatedAt: 1 }

  it('averages matches and trainings per player', () => {
    const rows = playerSeasonRows(team, [m1, m2], [training])
    const a = rows.find((r) => r.playerId === 'a')!
    expect([a.matchMark, a.matchMarks, a.trainingMark, a.trainingMarks]).toEqual([7.5, 2, 6, 1])
    expect(markPairText(a)).toBe('7,5 / 6')
    expect(markPairText(rows.find((r) => r.playerId === 'b')!)).toBe('5 / –')
    const points = playerRatingPoints('a', [m2, m1], [training], new Map([['s1', 'Rondo']]))
    expect(points.map((p) => [p.date, p.kind, p.label, p.total])).toEqual([
      ['2026-12-05', 'match', 'FC A', 8],
      ['2026-12-08', 'training', 'Rondo', 6],
      ['2026-12-12', 'match', 'FC B', 7],
    ])
    expect(ratingSummary(points)).toEqual({ matchAvg: 7.5, matchCount: 2, trainingAvg: 6, trainingCount: 1 })
  })

  it('writes the sheet as CSV', () => {
    const criteria = [
      { id: 'x', name: 'Technik', weight: 60 },
      { id: 'y', name: 'Taktik', weight: 40 },
    ]
    let r = withDetailed(undefined, true, criteria)!
    r = withPart(withPart(r, 'a', 'x', 8)!, 'a', 'y', 6)!
    r = withNote(r, 'a', 'gut')!
    expect(ratingsCsv(r, team.players).split('\r\n')).toEqual(['﻿Nr.;Name;Technik (60 %);Taktik (40 %);Gesamt;Notiz', '7;Max;8;6;7,2;gut', ''])
    expect(ratingsCsv(withScore(undefined, 'b', 9)!, team.players).split('\r\n')[1]).toBe('9;Ben;9;')
  })
})
