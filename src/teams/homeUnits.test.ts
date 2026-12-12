import { describe, expect, it } from 'vitest'
import {
  createHomeProgram,
  currentPeriod,
  homeEntries,
  homeProgramFromData,
  homeShare,
  looksLikeHomeUnit,
  periodLabel,
  programPeriods,
  unitFromSession,
  unitKey,
  withHomeScore,
  withHomeStatus,
  withUnits,
} from './homeProgram'
import { participantCsv, participantTable } from './homeParticipants'
import { homeProgramToFile, matchPlayers, parseHomeProgramFile, programFromFile } from './homeProgramFile'
import type { Team } from './team'

const team: Team = { id: 't', name: 'KM', color: '#000', players: [{ id: 'x', name: 'Max', number: '7', position: null, starter: true }], createdAt: 0, updatedAt: 0 }

describe('home programme units and marks', () => {
  const base = () =>
    withUnits(
      createHomeProgram('h', 't', '2026-12-28', 1),
      [
        { id: 'b', date: '2026-12-30', title: 'B + Kraft · W1', content: '' },
        { id: 'a', date: '2026-12-28', title: 'A + Kraft · W1', content: '25 Min. locker' },
      ],
      2,
    )

  it('records per unit, sorted by day, with a mark 1–10', () => {
    let p = base()
    expect(programPeriods(p)).toEqual([unitKey('a'), unitKey('b')])
    expect(periodLabel(unitKey('a'), p)).toBe('Mo 28.12. · A + Kraft · W1')
    expect(currentPeriod(p, '2026-12-31')).toBe(unitKey('b'))
    expect(currentPeriod(p, '2026-12-01')).toBe(unitKey('a'))
    p = withHomeStatus(p, unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 8, 3)
    p = withHomeStatus(p, unitKey('b'), 'x', 'partial', 3)
    p = withHomeScore(p, unitKey('b'), 'x', 12, 3)
    expect(p.scores?.[unitKey('b')]?.x).toBe(10)
    const entries = homeEntries([p])
    expect(entries).toEqual([
      { playerId: 'x', date: '2026-12-28', status: 'done', score: 8 },
      { playerId: 'x', date: '2026-12-30', status: 'partial', score: 10 },
    ])
    expect(homeShare(entries, 'x')).toMatchObject({ pct: 75, avgScore: 9 })
    // Stored and read back; removing a unit drops its marks.
    expect(homeProgramFromData(JSON.parse(JSON.stringify(p)))).toEqual(p)
    const less = withUnits(p, p.units!.filter((u) => u.id === 'a'), 4)
    expect(Object.keys(less.results)).toEqual([unitKey('a')])
    expect(Object.keys(less.scores ?? {})).toEqual([unitKey('a')])
    expect(withHomeScore(less, unitKey('a'), 'x', null, 5).scores).toBeUndefined()
  })

  it('shows marks in the participant list', () => {
    let p = withHomeStatus(base(), unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 7, 3)
    const csv = participantCsv(participantTable(p, team))
    expect(csv.split('\r\n')[0]).toContain('Mo 28.12. · A + Kraft · W1;Note;Mi 30.12. · B + Kraft · W1;Note')
    expect(csv.split('\r\n')[1]).toBe('7;Max;gemacht;7;;;1;0;0;1;100;7')
  })

  it('takes sessions of the planner as units', () => {
    expect(unitFromSession({ id: 's1', title: ' DP1 empfohlen ', date: '2027-01-03', goal: '', notes: 'Dehnen' }, 'u1')).toEqual({
      id: 'u1',
      date: '2027-01-03',
      title: 'DP1 empfohlen',
      content: 'Dehnen',
      sessionId: 's1',
    })
    expect(looksLikeHomeUnit({ title: 'Heimprogramm A + Kraft · W1', kind: 'training' })).toBe(true)
    expect(looksLikeHomeUnit({ title: 'DP1 empfohlen' })).toBe(true)
    expect(looksLikeHomeUnit({ title: 'Mannschaftstraining', kind: 'training' })).toBe(false)
  })

  it('travels in the file with units and marks', () => {
    let p = withHomeStatus(base(), unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 9, 3)
    const file = parseHomeProgramFile(homeProgramToFile(p, [], team, true))
    expect(file.program.units).toEqual(p.units)
    expect(file.players[0].scores).toEqual({ [unitKey('a')]: 9 })
    const back = programFromFile(file, 't', [], matchPlayers(file.players, team).matched, 'h2', 5)
    expect(back.units).toEqual(p.units)
    expect(back.results).toEqual(p.results)
    expect(back.scores).toEqual(p.scores)
  })
})
