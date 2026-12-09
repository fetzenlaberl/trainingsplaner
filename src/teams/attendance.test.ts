import { describe, expect, it } from 'vitest'
import { allPresent, attendanceCounts, attendanceFromData, emptyAttendance, guessTeam, playersByNumber, withStatus } from './attendance'
import type { Team, TeamPlayer } from './team'

const player = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: false })
const team: Team = { id: 't', name: 'U15', color: '#2563eb', players: [player('a', '7', 'Alex'), player('b', '1', 'Ben'), player('c', '', 'Chris')], createdAt: 1, updatedAt: 1 }

describe('training attendance', () => {
  it('sets, clears and fills statuses', () => {
    let a = emptyAttendance('s1', 't', '2026-12-08')
    a = withStatus(a, 'a', 'injured', 5)
    expect(a.statuses).toEqual({ a: 'injured' })
    a = allPresent(a, team, 6)
    expect(a.statuses).toEqual({ a: 'injured', b: 'present', c: 'present' })
    a = withStatus(a, 'b', null, 7)
    expect(attendanceCounts(a, team.players)).toEqual({ present: 1, excused: 0, absent: 0, injured: 1, open: 1 })
  })

  it('sorts players by number and guesses the squad', () => {
    expect(playersByNumber(team.players).map((p) => p.id)).toEqual(['b', 'a', 'c'])
    const other = { ...team, id: 'o', name: 'Kampfmannschaft' }
    expect(guessTeam([other, team], ' u15 ')?.id).toBe('t')
    expect(guessTeam([other, team], '')?.id).toBe('o')
    expect(guessTeam([], 'U15')).toBeNull()
  })

  it('validates stored attendance', () => {
    expect(attendanceFromData({ id: 's', teamId: 't', date: '2026-12-08', statuses: { a: 'present', b: 'party' }, updatedAt: 1 })).toEqual({
      id: 's',
      teamId: 't',
      date: '2026-12-08',
      statuses: { a: 'present' },
      updatedAt: 1,
    })
    expect(attendanceFromData({ id: 's', teamId: 't', statuses: [], updatedAt: 1 })).toBeNull()
    expect(attendanceFromData({ id: 's', statuses: {}, updatedAt: 1 })).toBeNull()
  })
})
