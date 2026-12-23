import { describe, expect, it } from 'vitest'
import { basePosition, groupedPositions, isKeeper, POSITIONS, positionGroup, type Position, type Team } from './team'
import { itemForPlayer } from './lineupActions'
import { parsePosition } from './teamCsv'

const team: Team = { id: 't', name: 'Test', color: '#dc2626', createdAt: 0, updatedAt: 0, players: [] }

describe('positions', () => {
  it('knows the new codes with their basic position', () => {
    const bases: [Position, Position][] = [
      ['TM', 'TW'], ['RB', 'RV'], ['LB', 'LV'], ['CB', 'IV'], ['DM', 'ZDM'], ['CM', 'ZM'], ['ZM6', 'ZDM'], ['ZM8', 'ZM'],
      ['ZM10', 'ZOM'], ['AM', 'ZOM'], ['RW', 'RA'], ['LW', 'LA'], ['RF', 'RA'], ['LF', 'LA'], ['F9', 'ST'], ['MS', 'ST'],
    ]
    for (const [code, base] of bases) expect(basePosition(code)).toBe(base)
    expect(isKeeper('TM')).toBe(true)
  })

  it('has unique codes and keeps the old ones', () => {
    const codes = POSITIONS.map((p) => p.code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const old of ['ZDM6', 'ZOM8', 'ZOM10', 'MS9', 'MSF9', 'ZDM6A', 'ZOM10S'] as Position[]) expect(codes).toContain(old)
  })

  it('names the roles in German', () => {
    const name = (code: Position) => POSITIONS.find((p) => p.code === code)?.name
    expect(name('ROV')).toBe('Rechter offensiver Verteidiger')
    expect(name('LOV')).toBe('Linker offensiver Verteidiger')
    expect(name('ZIV')).toBe('Zentraler Innenverteidiger')
    expect(name('ZM6')).toBe('Sechser')
    expect(name('ZM8')).toBe('Achter')
    expect(name('ZM10')).toBe('Zehner')
    expect(name('F9')).toBe('Falsche Neun')
    expect(name('MS')).toBe('Mittelstürmer')
    expect(name('TM')).toBe('Tormann')
  })

  it('puts every position into one of four groups', () => {
    const groups = groupedPositions()
    expect(groups.map((g) => g.group)).toEqual(['Tor', 'Abwehr', 'Mittelfeld', 'Angriff'])
    expect(groups.reduce((n, g) => n + g.positions.length, 0)).toBe(POSITIONS.length)
    const groupOf = (code: Position) => positionGroup(POSITIONS.find((p) => p.code === code)!)
    expect(groupOf('TM')).toBe('Tor')
    expect(groupOf('CB')).toBe('Abwehr')
    expect(groupOf('ZM10')).toBe('Mittelfeld')
    expect(groupOf('F9')).toBe('Angriff')
  })

  it('reads the new codes from a squad list', () => {
    expect(parsePosition('ZM10')).toBe('ZM10')
    expect(parsePosition('rw')).toBe('RW')
    expect(parsePosition('Falsche Neun')).toBe('F9')
  })

  it('writes the position into a position icon', () => {
    const player = { id: 'p', name: 'Max', number: '8', position: 'ZM8' as Position, starter: true }
    expect(itemForPlayer(team, player, 'full', 'badge')).toMatchObject({ shape: 'badge', facing: false, position: 'ZM8', label: '8' })
    expect(itemForPlayer(team, player, 'full', 'circle').position).toBeUndefined()
    expect(itemForPlayer(team, { ...player, position: null }, 'full', 'badge').position).toBeUndefined()
  })
})
