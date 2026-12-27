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
import { scoreFrom } from './homeResultsImport'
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

  it('records per unit, sorted by day, with a mark 0–5', () => {
    let p = base()
    expect(programPeriods(p)).toEqual([unitKey('a'), unitKey('b')])
    expect(periodLabel(unitKey('a'), p)).toBe('Mo 28.12. · A + Kraft · W1')
    expect(currentPeriod(p, '2026-12-31')).toBe(unitKey('b'))
    expect(currentPeriod(p, '2026-12-01')).toBe(unitKey('a'))
    p = withHomeStatus(p, unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 4, 3)
    p = withHomeStatus(p, unitKey('b'), 'x', 'partial', 3)
    p = withHomeScore(p, unitKey('b'), 'x', 12, 3)
    expect(p.scores?.[unitKey('b')]?.x).toBe(5)
    expect(p.scoreScale).toBe(5)
    const entries = homeEntries([p])
    expect(entries).toEqual([
      { playerId: 'x', date: '2026-12-28', status: 'done', score: 4 },
      { playerId: 'x', date: '2026-12-30', status: 'partial', score: 5 },
    ])
    expect(homeShare(entries, 'x')).toMatchObject({ pct: 75, avgScore: 4.5 })
    // 0 = not done counts in no average
    expect(homeShare([...entries, { playerId: 'x', date: '2027-01-01', status: 'missed', score: 0 }], 'x').avgScore).toBe(4.5)
    // Stored and read back; removing a unit drops its marks.
    expect(homeProgramFromData(JSON.parse(JSON.stringify(p)))).toEqual(p)
    const less = withUnits(p, p.units!.filter((u) => u.id === 'a'), 4)
    expect(Object.keys(less.results)).toEqual([unitKey('a')])
    expect(Object.keys(less.scores ?? {})).toEqual([unitKey('a')])
    expect(withHomeScore(less, unitKey('a'), 'x', null, 5).scores).toBeUndefined()
  })

  it('shows marks in the participant list', () => {
    let p = withHomeStatus(base(), unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 3, 3)
    const csv = participantCsv(participantTable(p, team))
    expect(csv.split('\r\n')[0]).toContain('Mo 28.12. · A + Kraft · W1;Note;Mi 30.12. · B + Kraft · W1;Note')
    expect(csv.split('\r\n')[1]).toBe('7;Max;gemacht;3;;;1;0;0;0;0;1;100;3')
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
    p = withHomeScore(p, unitKey('a'), 'x', 0, 3)
    const file = parseHomeProgramFile(homeProgramToFile(p, [], team, true))
    expect(file.program.units).toEqual(p.units)
    expect(file.players[0].scores).toEqual({ [unitKey('a')]: 0 })
    const back = programFromFile(file, 't', [], matchPlayers(file.players, team).matched, 'h2', 5)
    expect(back.units).toEqual(p.units)
    expect(back.results).toEqual(p.results)
    expect(back.scores).toEqual(p.scores)
  })

  it('converts old marks 1–10 to 0–5', () => {
    const old = { ...base(), scores: { [unitKey('a')]: { x: 8, y: 1 }, [unitKey('b')]: { x: 10 } } }
    delete (old as { scoreScale?: 5 }).scoreScale
    const p = homeProgramFromData(JSON.parse(JSON.stringify(old)))!
    expect(p.scores).toEqual({ [unitKey('a')]: { x: 4, y: 1 }, [unitKey('b')]: { x: 5 } })
    expect(p.scoreScale).toBe(5)
    // New data keeps its 0
    expect(homeProgramFromData({ ...p, scores: { [unitKey('a')]: { x: 0 } } })!.scores).toEqual({ [unitKey('a')]: { x: 0 } })
    expect(scoreFrom('3')).toBe(3)
    expect(scoreFrom('0')).toBe(0)
    expect(scoreFrom('7')).toBe(4)
    expect(scoreFrom('11')).toBeNull()
  })

  it('converts marks of an old file', () => {
    let p = withHomeStatus(base(), unitKey('a'), 'x', 'done', 3)
    p = withHomeScore(p, unitKey('a'), 'x', 3, 3)
    const data = JSON.parse(homeProgramToFile(p, [], team, true))
    delete data.scoreScale
    data.players[0].scores = { [unitKey('a')]: 9 }
    expect(parseHomeProgramFile(JSON.stringify(data)).players[0].scores).toEqual({ [unitKey('a')]: 5 })
  })
})
