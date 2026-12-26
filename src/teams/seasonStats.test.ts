import { describe, expect, it } from 'vitest'
import { inRange, playerSeasonRows, presetRange, seasonCsv, sortRows, teamRecord } from './seasonStats'
import type { Match, MatchEvent } from './match'
import type { Team, TeamPlayer } from './team'
import type { Attendance } from './attendance'

const pl = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = { id: 't', name: 'U15', color: '#000', players: [pl('a', '1', 'Anna'), pl('b', '7', 'Ben'), pl('c', '9', 'Cem')], createdAt: 1, updatedAt: 1 }
const ev = (kind: MatchEvent['kind'], minute: string, playerId: string | null, otherId: string | null = null): MatchEvent => ({ id: kind + minute, kind, minute, playerId, otherId })
const match = (date: string, events: MatchEvent[], goalsFor: number | null = null): Match => ({
  id: date,
  teamId: 't',
  date,
  time: '',
  competition: '',
  opponent: 'X',
  venue: 'home',
  goalsFor,
  goalsAgainst: null,
  halfFor: null,
  halfAgainst: null,
  players: [
    { playerId: 'a', name: 'Anna', number: '1', role: 'starter' },
    { playerId: 'b', name: 'Ben', number: '7', role: 'starter' },
    { playerId: 'c', name: 'Cem', number: '9', role: 'bench' },
    { playerId: 'old', name: 'Olga', number: '4', role: 'bench' },
  ],
  events,
  notes: '',
  createdAt: 1,
  updatedAt: 1,
})
const att = (id: string, statuses: Attendance['statuses']): Attendance => ({ id, teamId: 't', date: '2026-09-01', statuses, updatedAt: 1 })

describe('season statistics', () => {
  it('finds the season and its halves', () => {
    expect(presetRange('season', '2026-12-09')).toEqual({ from: '2026-07-01', to: '2027-06-30' })
    expect(presetRange('season', '2027-03-01')).toEqual({ from: '2026-07-01', to: '2027-06-30' })
    expect(presetRange('first', '2027-03-01')).toEqual({ from: '2026-07-01', to: '2026-12-31' })
    expect(presetRange('second', '2026-08-01')).toEqual({ from: '2027-01-01', to: '2027-06-30' })
    expect(inRange('2026-10-01', { from: '2026-07-01', to: '' })).toBe(true)
    expect(inRange('', { from: '2026-07-01', to: '' })).toBe(false)
    expect(inRange('', { from: '', to: '' })).toBe(true)
  })

  it('counts the team record', () => {
    const m1 = match('2026-09-01', [ev('goal', '10', 'b'), ev('opponentGoal', '20', null)], 3)
    const m2 = match('2026-09-08', [ev('ownGoal', '5', 'a')])
    expect(teamRecord([m1, m2])).toEqual({ games: 2, wins: 1, draws: 0, losses: 1, goalsFor: 3, goalsAgainst: 2 })
  })

  it('builds player rows from matches and attendance', () => {
    const m1 = match('2026-09-01', [ev('sub', '60', 'b', 'old'), ev('goal', '70', 'old', 'a'), ev('yellow', '80', 'a')])
    const m2 = match('2026-09-08', [ev('sub', '', 'b', 'c')])
    const rows = playerSeasonRows(team, [m1, m2], [att('s1', { a: 'present', b: 'injured' }), att('s2', { a: 'present', b: 'present', gone: 'present' })])
    const by = Object.fromEntries(rows.map((r) => [r.playerId, r]))
    expect(by.a).toMatchObject({ appearances: 2, starts: 2, minutes: 180, assists: 1, yellow: 1, trainings: 2, attendancePct: 100, possibleMinutes: 180, playPct: 100 })
    expect(by.b).toMatchObject({ appearances: 2, minutes: 60, unknownMinutes: 1, injured: 1, attendancePct: 50, possibleMinutes: 180, playPct: 33 })
    expect(by.c).toMatchObject({ appearances: 1, starts: 0, unknownMinutes: 1, attendancePct: null })
    expect(by.old).toMatchObject({ inSquad: false, goals: 1, minutes: 30 })
    expect(by.gone).toBeUndefined()
    expect(sortRows(rows, 'minutes', true).map((r) => r.playerId)).toEqual(['a', 'b', 'old', 'c'])
    expect(sortRows(rows, 'number', false).map((r) => r.playerId)).toEqual(['a', 'old', 'b', 'c'])
    const csv = seasonCsv([{ ...by.a, name: 'Anna "A"; B' }])
    expect(csv.startsWith('﻿Nr.;Name;')).toBe(true)
    expect(csv).toContain('1;"Anna ""A""; B";2;2;0;0;0;100;0;0;;0;0;0;0;;0;2;2;180;100;0;1;1;0;0')
  })
})

describe('Heimprogramm-Einheiten (HP) getrennt', () => {
  it('zählt Einzel-Einheiten nicht als Mannschaftstraining', () => {
    const team = { id: 't', name: 'T', players: [{ id: 'p', name: 'A', number: '1' }] } as never
    const mk = (id: string, solo: boolean, status: 'present' | 'absent') =>
      ({ id, teamId: 't', date: '2027-01-10', statuses: { p: status }, updatedAt: 0, ...(solo ? { solo: true as const } : {}) }) as never
    const [row] = playerSeasonRows(team, [], [mk('a', false, 'present'), mk('b', true, 'present'), mk('c', true, 'absent')])
    expect(row.trainings).toBe(1)
    expect(row.attendancePct).toBe(100)
    expect(row.soloTrainings).toBe(2)
    expect(row.soloPresent).toBe(1)
    expect(row.soloPct).toBe(50)
  })
})
