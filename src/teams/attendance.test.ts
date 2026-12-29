import { createSession, type TrainingSession } from '../sessions/session'
import { describe, expect, it } from 'vitest'
import { allPresent, attendanceCounts, attendanceFromData, emptyAttendance, guessTeam, playersByNumber, withStatus, attendanceSessionsOn, withMinutes } from './attendance'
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
    expect(guessTeam([other, team], '', 't')?.id).toBe('t')
    expect(guessTeam([other, team], 'x', 'weg')?.id).toBe('o')
    expect(guessTeam([other, team], ' u15 ', 'o')?.id).toBe('t')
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

describe('sessions of a day', () => {
  it('lists the trainings of the day by start time, without templates and matches', () => {
    const at = (id: string, date: string, startTime: string, extra: Partial<TrainingSession> = {}): TrainingSession => ({
      ...createSession(1, date),
      id,
      startTime,
      ...extra,
    })
    const sessions = [
      at('late', '2026-12-09', '18:00'),
      at('early', '2026-12-09', '09:30'),
      at('notime', '2026-12-09', ''),
      at('match', '2026-12-09', '15:00', { kind: 'match' }),
      at('template', '2026-12-09', '10:00', { template: true }),
      at('other', '2026-12-10', '18:00'),
    ]
    expect(attendanceSessionsOn(sessions, '2026-12-09').map((s) => s.id)).toEqual(['early', 'late', 'notime'])
  })
})

describe('actual length', () => {
  it('is kept within 5 to 300 minutes and cleared with 0', () => {
    const a = emptyAttendance('s', 't', '')
    expect(withMinutes(a, 73.4, 5)).toMatchObject({ minutes: 73, updatedAt: 5 })
    expect(withMinutes(a, 2, 5).minutes).toBe(5)
    expect(withMinutes(a, 999, 5).minutes).toBe(300)
    expect('minutes' in withMinutes({ ...a, minutes: 60 }, 0, 5)).toBe(false)
  })
})
