import { describe, expect, it } from 'vitest'
import { sortTeams, teamFromData, type Team } from './team'
import { groupNames, moveGroup, moveTeam, renameGroup, setTeamGroup, teamSections } from './teamOrder'

const team = (id: string, name: string, extra: Partial<Team> = {}): Team => ({ id, name, color: '#fff', players: [], createdAt: 0, updatedAt: 0, ...extra })
const names = (list: Team[]) => sortTeams(list).map((t) => t.name)
const view = (list: Team[]) => teamSections(list).map((s) => `${s.group || '-'}: ${s.teams.map((t) => t.name).join(', ')}`)

describe('team order and groups', () => {
  it('keeps the alphabetical order while nothing is ordered', () => {
    expect(names([team('c', 'U15'), team('a', 'Kampfmannschaft'), team('b', 'Reserve')])).toEqual(['Kampfmannschaft', 'Reserve', 'U15'])
  })

  it('moves teams inside their group and whole groups', () => {
    let list = [team('a', 'KM'), team('b', 'Reserve'), team('c', 'U15'), team('d', 'U13')]
    list = setTeamGroup(list, 'a', ' Liga  ABC ', 5)
    list = setTeamGroup(list, 'b', 'Liga ABC', 5)
    list = setTeamGroup(list, 'c', 'Liga XYZ', 5)
    expect(view(list)).toEqual(['Liga ABC: KM, Reserve', 'Liga XYZ: U15', '-: U13'])
    list = moveTeam(list, 'b', -1, 6)
    expect(view(list)).toEqual(['Liga ABC: Reserve, KM', 'Liga XYZ: U15', '-: U13'])
    list = moveGroup(list, 'Liga XYZ', -1, 7)
    expect(view(list)).toEqual(['Liga XYZ: U15', 'Liga ABC: Reserve, KM', '-: U13'])
    expect(groupNames(list)).toEqual(['Liga XYZ', 'Liga ABC'])
    // a new team without order comes last
    expect(names([...list, team('e', 'Alte Herren')]).at(-1)).toBe('Alte Herren')
    // unchanged teams keep their object (nothing to save)
    const again = moveTeam(list, 'c', -1, 8)
    expect(again.every((t, i) => t === sortTeams(list)[i])).toBe(true)
  })

  it('renames, merges and dissolves groups', () => {
    let list = [team('a', 'KM', { group: 'A', order: 0 }), team('b', 'Res', { group: 'B', order: 1 }), team('c', 'U15', { order: 2 })]
    list = renameGroup(list, 'A', 'Liga ABC', 1)
    expect(view(list)).toEqual(['Liga ABC: KM', 'B: Res', '-: U15'])
    list = renameGroup(list, 'B', 'Liga ABC', 1)
    expect(view(list)).toEqual(['Liga ABC: KM, Res', '-: U15'])
    list = renameGroup(list, 'Liga ABC', '', 1)
    expect(view(list)).toEqual(['-: U15, KM, Res'])
    expect(list.every((t) => !('group' in t))).toBe(true)
  })

  it('loads group and order from a backup', () => {
    const t = teamFromData({ ...team('a', 'KM'), group: '  Liga ABC ', order: 3 })!
    expect([t.group, t.order]).toEqual(['Liga ABC', 3])
    const bad = teamFromData({ ...team('a', 'KM'), group: '  ', order: -1 })!
    expect('group' in bad || 'order' in bad).toBe(false)
  })
})
