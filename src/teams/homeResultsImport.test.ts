import { describe, expect, it } from 'vitest'
import { createHomeProgram, unitKey, withHomeScore, withHomeStatus, withUnits } from './homeProgram'
import { participantCsv, participantTable } from './homeParticipants'
import { applyResults, findPlayer, resultsFromChat, resultsFromCsv, statusFromCell, statusFromText } from './homeResultsImport'
import type { Team, TeamPlayer } from './team'

const player = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team: Team = {
  id: 't',
  name: 'KM',
  color: '#000',
  players: [player('a', '7', 'Max Muster'), player('b', '9', 'Ben Berger'), player('c', '10', 'Max Huber')],
  createdAt: 0,
  updatedAt: 0,
}
const program = withUnits(
  createHomeProgram('h', 't', '2026-12-28', 1),
  [
    { id: 'a1', date: '2026-12-28', title: 'A + Kraft · W1', content: '' },
    { id: 'b1', date: '2026-12-30', title: 'B + Kraft · W1', content: '' },
    { id: 'd1', date: '2027-01-03', title: 'DP1 empfohlen', content: '' },
    { id: 'a2', date: '2027-01-04', title: 'A + Kraft · W2', content: '' },
  ],
  2,
)

describe('reading results of the home programme', () => {
  it('finds players and statuses', () => {
    expect(findPlayer(team.players, 'Ben')?.id).toBe('b')
    expect(findPlayer(team.players, 'max muster')?.id).toBe('a')
    expect(findPlayer(team.players, 'Max')).toBeNull()
    expect(findPlayer(team.players, '', '10')?.id).toBe('c')
    expect([statusFromCell('✓'), statusFromCell('ja'), statusFromCell('½'), statusFromCell('nein'), statusFromCell('–')]).toEqual(['done', 'done', 'partial', 'missed', null])
    expect([statusFromText('A erledigt 💪'), statusFromText('nur die Hälfte geschafft'), statusFromText('heute nicht gemacht, krank')]).toEqual(['done', 'partial', 'missed'])
  })

  it('reads its own participant CSV back', () => {
    let p = withHomeStatus(program, unitKey('a1'), 'a', 'done', 3)
    p = withHomeScore(p, unitKey('a1'), 'a', 8, 3)
    p = withHomeStatus(p, unitKey('b1'), 'b', 'partial', 3)
    const read = resultsFromCsv(participantCsv(participantTable(p, team)), program, team)
    expect(read.unknown).toEqual([])
    expect(applyResults(program, read.hits, 9)).toMatchObject({ results: p.results, scores: p.scores })
  })

  it('reads a simple table with titles as headings', () => {
    const csv = 'Name;A + Kraft · W1;Note;DP1\nBen;x;7;nein\nUnbekannt;x;;\n'
    const read = resultsFromCsv(csv, program, team)
    expect(read.hits).toEqual([
      { playerId: 'b', period: unitKey('a1'), status: 'done', score: 4, source: 'Ben: A + Kraft · W1' },
      { playerId: 'b', period: unitKey('d1'), status: 'missed', score: null, source: 'Ben: DP1' },
    ])
    expect(read.unknown).toEqual(['Unbekannt;x;;'])
  })

  it('reads messages from the group chat', () => {
    const chat = [
      '[28.12.26, 19:03:12] Max Muster: A + Kraft erledigt, RPE 4',
      '30.12.26, 20:10 - Ben Berger: B gemacht',
      'war hart',
      '[03.01.27, 10:00] Max Muster: DP1 heute nicht gemacht',
      '[04.01.27, 18:00] Tante Erna: Super Jungs!',
      '[05.01.27, 08:00] Ben Berger: Kraft nur teilweise',
    ].join('\n')
    const read = resultsFromChat(chat, program, team, unitKey('a1'))
    expect(read.hits.map((h) => [h.playerId, h.period, h.status])).toEqual([
      ['a', unitKey('a1'), 'done'],
      ['b', unitKey('b1'), 'done'],
      ['a', unitKey('d1'), 'missed'],
      ['b', unitKey('a2'), 'partial'],
    ])
    expect(read.unknown).toEqual(['[04.01.27, 18:00] Tante Erna: Super Jungs!'])
  })

  it('uses the shown period for lines without a day', () => {
    const read = resultsFromChat('Ben: erledigt, Note 9', program, team, unitKey('b1'))
    expect(read.hits).toEqual([{ playerId: 'b', period: unitKey('b1'), status: 'done', score: 5, source: 'Ben: erledigt, Note 9' }])
  })
})

describe('K und R einlesen', () => {
  it('erkennt krank/verletzt und Reha/eigenes Programm', () => {
    expect([statusFromCell('K'), statusFromCell('krank'), statusFromCell('R'), statusFromCell('Reha')]).toEqual(['sick', 'sick', 'own', 'own'])
    expect([statusFromText('bin verletzt'), statusFromText('mache Reha')]).toEqual(['sick', 'own'])
  })
})
