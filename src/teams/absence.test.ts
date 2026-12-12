import { describe, expect, it } from 'vitest'
import {
  absenceBadge,
  absenceDays,
  absenceOverview,
  absencesCsv,
  absencePresets,
  absentListText,
  absentPlayers,
  absenceOn,
  absencesFromData,
  createAbsence,
  currentOrNextAbsence,
  endAbsence,
  shiftDay,
  updateAbsence,
  type Absence,
} from './absence'
import { setPlayerAbsences, teamFromData, type Team } from './team'
import { allPresent, emptyAttendance, withPresets } from './attendance'

const a = (id: string, from: string, until: string | null, kind: Absence['kind'] = 'injured'): Absence => ({ id, kind, from, until, note: '' })

describe('absences', () => {
  it('finds the absence covering a day, open ends included', () => {
    const list = [a('1', '2026-12-01', '2026-12-10'), a('2', '2026-12-20', null, 'holiday')]
    expect(absenceOn(list, '2026-12-01')?.id).toBe('1')
    expect(absenceOn(list, '2026-12-10')?.id).toBe('1')
    expect(absenceOn(list, '2026-12-11')).toBeUndefined()
    expect(absenceOn(list, '2027-03-01')?.id).toBe('2')
    expect(absenceOn(undefined, '2026-12-01')).toBeUndefined()
  })

  it('shows the current or the next absence as a badge', () => {
    const list = [a('1', '2026-12-01', '2026-12-20'), a('2', '2026-12-23', '2027-01-06', 'holiday')]
    const now = currentOrNextAbsence(list, '2026-12-12')
    expect(now && absenceBadge(now.absence, now.upcoming)).toBe('✚ verletzt bis 20.12.')
    const next = currentOrNextAbsence(list, '2026-12-21')
    expect(next && absenceBadge(next.absence, next.upcoming)).toBe('🏖 Urlaub ab 23.12. bis 06.01.')
    expect(absenceBadge(a('3', '2026-12-01', null), false)).toBe('✚ verletzt (offen)')
    expect(absenceBadge(a('3', '2026-12-01', '2026-12-20'), false, true)).toBe('✚ bis 20.12.')
    expect(currentOrNextAbsence(list, '2027-02-01')).toBeNull()
  })

  it('"wieder fit" ends yesterday and drops absences that have not started', () => {
    const list = [a('1', '2026-12-01', null), a('2', '2026-12-12', null), a('3', '2026-12-01', '2026-12-05')]
    expect(endAbsence(list, '1', '2026-12-12')[0].until).toBe('2026-12-11')
    expect(endAbsence(list, '2', '2026-12-12').map((x) => x.id)).toEqual(['1', '3'])
    expect(endAbsence(list, '3', '2026-12-12')[2].until).toBe('2026-12-05')
  })

  it('keeps the end on or after the start', () => {
    const list = [a('1', '2026-12-10', '2026-12-12')]
    expect(updateAbsence(list, '1', { from: '2026-12-15' })[0].until).toBe('2026-12-15')
    expect(updateAbsence(list, '1', { until: null })[0].until).toBeNull()
  })

  it('shifts days across months and years', () => {
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
    expect(shiftDay('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('reads stored absences and drops broken ones', () => {
    expect(absencesFromData('x')).toBeNull()
    expect(absencesFromData([])).toBeNull()
    const read = absencesFromData([
      { id: '1', kind: 'sick', from: '2026-12-01', until: '2026-11-01', note: 'Grippe' },
      { id: '2', kind: 'unknown', from: '2026-12-01', until: null },
      { id: '3', kind: 'holiday', from: 'gestern', until: null },
      { id: '4', kind: 'suspended', from: '2026-12-02' },
    ])
    expect(read).toEqual([
      { id: '1', kind: 'sick', from: '2026-12-01', until: null, note: 'Grippe' },
      { id: '4', kind: 'suspended', from: '2026-12-02', until: null, note: '' },
    ])
  })

  it('travels with the player through the team data', () => {
    const team: Team = {
      id: 't',
      name: 'U12',
      color: '#f00',
      players: [{ id: 'p', name: 'Anna', number: '7', position: null, starter: true }],
      createdAt: 1,
      updatedAt: 1,
    }
    const absence = { ...createAbsence('2026-12-01', 'sick'), note: 'Grippe' }
    const withAbsence = { ...team, players: setPlayerAbsences(team.players, 'p', [absence]) }
    expect(teamFromData(JSON.parse(JSON.stringify(withAbsence)))?.players[0].absences).toEqual([absence])
    expect('absences' in setPlayerAbsences(withAbsence.players, 'p', [])[0]).toBe(false)
  })

  it('pre-sets the attendance of players who are out on the day', () => {
    const team: Team = {
      id: 't',
      name: 'U12',
      color: '#f00',
      players: [
        { id: 'a', name: 'Anna', number: '7', position: null, starter: true, absences: [a('1', '2026-12-01', '2026-12-20')] },
        { id: 'b', name: '', number: '9', position: null, starter: true, absences: [a('2', '2026-12-10', null, 'holiday')] },
        { id: 'c', name: 'Cem', number: '4', position: null, starter: true },
      ],
      createdAt: 1,
      updatedAt: 1,
    }
    expect(absencePresets(team.players, '2026-12-12')).toEqual({ a: 'injured', b: 'excused' })
    expect(absencePresets(team.players, '2026-12-21')).toEqual({ b: 'excused' })
    expect(absentListText(absentPlayers(team.players, '2026-12-12'))).toBe('Anna (verletzt bis 20.12.), Nr. 9 (Urlaub)')
    const presets = absencePresets(team.players, '2026-12-12')
    const empty = emptyAttendance('s', 't', '2026-12-12')
    expect(allPresent(empty, team, 5, presets).statuses).toEqual({ a: 'injured', b: 'excused', c: 'present' })
    // A status the coach set wins over the pre-set one.
    expect(withPresets({ ...empty, statuses: { a: 'present' } }, presets).statuses).toEqual({ a: 'present', b: 'excused' })
  })

  it('counts the days out within a range, up to today, overlaps once', () => {
    const list = [a('1', '2026-11-25', '2026-12-05'), a('2', '2026-12-04', null, 'sick'), a('3', '2026-12-20', '2026-12-30', 'holiday')]
    // 25.11.–12.12. = 18 days; the holiday after today does not count yet.
    expect(absenceDays(list, { from: '', to: '' }, '2026-12-12')).toBe(18)
    expect(absenceDays(list, { from: '2026-12-01', to: '' }, '2026-12-12')).toBe(12)
    expect(absenceDays(list, { from: '2026-07-01', to: '2026-11-30' }, '2026-12-12')).toBe(6)
    expect(absenceDays(undefined, { from: '', to: '' }, '2026-12-12')).toBe(0)
  })

  it('splits the absences of the squad into now, later and over', () => {
    const players = [
      { name: 'Anna', number: '7', absences: [a('1', '2026-12-01', null), a('2', '2026-10-01', '2026-10-10')] },
      { name: 'Ben', number: '9', absences: [a('3', '2026-12-10', '2026-12-14'), a('4', '2026-12-23', '2027-01-06', 'holiday')] },
    ]
    const o = absenceOverview(players, '2026-12-12')
    expect(o.current.map((x) => x.absence.id)).toEqual(['3', '1'])
    expect(o.upcoming.map((x) => x.absence.id)).toEqual(['4'])
    expect(o.past.map((x) => x.absence.id)).toEqual(['2'])
    const csv = absencesCsv(players, '2026-12-12').split('\r\n')
    expect(csv[0]).toBe('\uFEFFNr.;Name;Art;von;bis;Tage bis heute;Notiz')
    expect(csv[1]).toBe('9;Ben;Urlaub;23.12.2026;06.01.2027;0;')
    expect(csv[2]).toBe('9;Ben;verletzt;10.12.2026;14.12.2026;3;')
    expect(csv[3]).toBe('7;Anna;verletzt;01.12.2026;offen;12;')
  })
})
