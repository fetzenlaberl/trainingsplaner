import { describe, expect, it } from 'vitest'
import { createHomeProgram, type HomeProgram } from './homeProgram'
import { applyTransfer, planTransfer, playerMap, teamStem, transferSources } from './homeTransfer'
import type { Team, TeamPlayer } from './team'

const pl = (id: string, name: string, number = ''): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team = (id: string, name: string, players: TeamPlayer[]): Team => ({ id, name, color: '#000', players, createdAt: 0, updatedAt: 0 })

const hp = team('hp', 'SC Mautern HP27', [pl('a1', 'Max Huber', '7'), pl('a2', 'Tim Gruber', '9'), pl('a3', 'Weg Gegangen', '1')])
const big = team('big', 'SC Mautern 2027', [pl('b1', 'max huber', '7'), pl('b2', 'Tim Gruber', '10'), pl('b3', 'Neu Dazu', '3')])

const program = (): HomeProgram => ({
  ...createHomeProgram('p1', 'hp', '2026-12-09', 1),
  results: { '2026-12-07': { a1: 'done', a2: 'missed', a3: 'sick' } },
  scores: { '2026-12-07': { a1: 4 } },
  scoreScale: 5 as const,
})

describe('teamStem', () => {
  it('ignores years and HP', () => {
    expect(teamStem('SC Mautern HP27')).toBe('sc mautern')
    expect(teamStem('SC Mautern 2027')).toBe('sc mautern')
    expect(teamStem('U13 (Kopie)')).toBe('u13')
  })
  it('puts squads with the same stem first', () => {
    const other = team('o', 'ASK Krems', [])
    expect(transferSources([other, hp, big], big).map((s) => [s.team.id, s.sameStem])).toEqual([['hp', true], ['o', false]])
  })
})

describe('home transfer', () => {
  it('matches players by name and number', () => {
    const { map, unmatched } = playerMap(hp, big)
    expect([...map]).toEqual([['a1', 'b1'], ['a2', 'b2']])
    expect(unmatched).toEqual(['Weg Gegangen'])
  })

  it('copies a programme with records of matched players only', () => {
    const { map } = playerMap(hp, big)
    const items = planTransfer([program()], [], map)
    expect(items[0]).toMatchObject({ added: 2, dropped: 1, conflicts: 0 })
    const [copy] = applyTransfer(items, map, 'big', false, 9, () => 'new')
    expect(copy).toMatchObject({ id: 'new', teamId: 'big', results: { '2026-12-07': { b1: 'done', b2: 'missed' } }, scores: { '2026-12-07': { b1: 4 } } })
  })

  it('merges into a twin without overwriting unless asked', () => {
    const { map } = playerMap(hp, big)
    const twin: HomeProgram = { ...program(), id: 'q', teamId: 'big', results: { '2026-12-07': { b1: 'partial', b3: 'done' } }, scores: undefined, scoreScale: undefined }
    const items = planTransfer([program()], [twin], map)
    expect(items[0]).toMatchObject({ added: 1, conflicts: 1 })
    expect(applyTransfer(items, map, 'big', false, 9, () => 'x')[0].results['2026-12-07']).toEqual({ b1: 'partial', b3: 'done', b2: 'missed' })
    const over = applyTransfer(items, map, 'big', true, 9, () => 'x')[0]
    expect(over.id).toBe('q')
    expect(over.results['2026-12-07'].b1).toBe('done')
  })
})
