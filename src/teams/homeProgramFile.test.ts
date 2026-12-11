import { describe, expect, it } from 'vitest'
import { createEntry } from '../library/library'
import { emptyDrill } from '../model/serialize'
import { createHomeProgram, withHomeStatus } from './homeProgram'
import { HomeFileError, homeProgramToFile, libraryForDrills, matchPlayers, parseHomeProgramFile, programFromFile } from './homeProgramFile'
import type { Team, TeamPlayer } from './team'

const player = (id: string, number: string, name: string): TeamPlayer => ({ id, name, number, position: null, starter: true })
const team = (players: TeamPlayer[], id = 't1'): Team => ({ id, name: 'U13', color: '#000', players, createdAt: 0, updatedAt: 0 })
let n = 0
const newEntry: typeof createEntry = (drill, thumbnail, now) => ({ ...createEntry(drill, thumbnail, now), id: `new${++n}` })

describe('home programme file', () => {
  const juggling = { ...createEntry({ ...emptyDrill(), title: 'Jonglieren' }, 'thumb', 1), id: 'e1' }
  const passes = { ...createEntry({ ...emptyDrill(), title: 'Wandpässe' }, null, 1), id: 'e2' }
  const mine = team([player('a', '7', 'Anna Berger'), player('b', '9', 'Ben')])
  let program = { ...createHomeProgram('h1', 't1', '2026-12-07', 1), title: 'Ballgefühl', description: 'täglich', drillIds: ['e1', 'e2', 'gone'] }
  program = withHomeStatus(withHomeStatus(program, '2026-12-07', 'a', 'done', 2), '2026-12-14', 'b', 'partial', 2)

  it('writes programme and drills, the participant list only when asked', () => {
    const plain = JSON.parse(homeProgramToFile(program, [juggling, passes], mine, false))
    expect(plain).toMatchObject({ format: 'trainingsplaner-heimprogramm', version: 1, program: { title: 'Ballgefühl', from: '2026-12-07', to: '2026-12-20', weekly: true } })
    expect(plain.drills.map((d: { id: string }) => d.id)).toEqual(['e1', 'e2'])
    expect(plain.players).toBeUndefined()
    expect(JSON.stringify(plain)).not.toContain('Anna')
    const full = JSON.parse(homeProgramToFile(program, [juggling, passes], mine, true))
    expect(full.players).toEqual([
      { number: '7', name: 'Anna Berger', statuses: { '2026-12-07': 'done' } },
      { number: '9', name: 'Ben', statuses: { '2026-12-14': 'partial' } },
    ])
  })

  it('reads a file back and rejects others', () => {
    const file = parseHomeProgramFile(homeProgramToFile(program, [juggling, passes], mine, true))
    expect(file.program).toEqual({ title: 'Ballgefühl', description: 'täglich', from: '2026-12-07', to: '2026-12-20', weekly: true })
    expect(file.drills.map((d) => d.drill.title)).toEqual(['Jonglieren', 'Wandpässe'])
    expect(file.players).toHaveLength(2)
    expect(() => parseHomeProgramFile('{')).toThrow(HomeFileError)
    expect(() => parseHomeProgramFile('{"format":"trainingsplaner-drill"}')).toThrow('kein Heimprogramm')
    expect(() => parseHomeProgramFile('{"format":"trainingsplaner-heimprogramm","version":2}')).toThrow('neueren Version')
    expect(() => parseHomeProgramFile('{"format":"trainingsplaner-heimprogramm","version":1,"program":{}}')).toThrow('beschädigt')
    const broken = parseHomeProgramFile('{"format":"trainingsplaner-heimprogramm","version":1,"program":{"from":"2026-12-07","to":"2026-12-20"},"drills":[{"id":"x","drill":{}}],"players":[{"name":"X","statuses":{"2026-12-07":"bad"}}]}')
    expect(broken.drills).toEqual([])
    expect(broken.players).toEqual([{ number: '', name: 'X', statuses: {} }])
  })

  it('matches players by number and name, then by name, then by number alone', () => {
    const other = team([player('x', '7', 'anna  berger'), player('y', '10', 'Ben'), player('z', '4', 'Cem'), player('w', '4', 'Dora')], 't2')
    const file = [
      { number: '7', name: 'Anna Berger', statuses: {} },
      { number: '9', name: 'Ben', statuses: {} },
      { number: '4', name: '', statuses: {} },
      { number: '5', name: 'Emil', statuses: {} },
    ]
    const { matched, unmatched } = matchPlayers(file, other)
    expect([...matched.entries()]).toEqual([
      [0, 'x'],
      [1, 'y'],
    ])
    expect(unmatched.map((p) => p.number)).toEqual(['4', '5'])
  })

  it('uses own drills with the same content and adds the others', () => {
    const file = parseHomeProgramFile(homeProgramToFile(program, [juggling, passes], mine, false))
    const ownCopy = { ...createEntry(juggling.drill, null, 1), id: 'mine' }
    const { ids, added } = libraryForDrills(file.drills, [ownCopy], 5, newEntry)
    expect(ids).toEqual(['mine', 'new1'])
    expect(added.map((e) => [e.id, e.drill.title, e.createdAt])).toEqual([['new1', 'Wandpässe', 5]])
    expect(libraryForDrills(file.drills, [juggling, passes, ownCopy], 5, newEntry)).toEqual({ ids: ['e1', 'e2'], added: [] })
  })

  it('builds the programme for the chosen team with the matched results', () => {
    const file = parseHomeProgramFile(homeProgramToFile(program, [juggling, passes], mine, true))
    const p = programFromFile(file, 't2', ['d1'], new Map([[1, 'y']]), 'h9', 7)
    expect(p).toMatchObject({ id: 'h9', teamId: 't2', title: 'Ballgefühl', drillIds: ['d1'], results: { '2026-12-14': { y: 'partial' } }, createdAt: 7 })
  })
})
