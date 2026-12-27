import { describe, expect, it } from 'vitest'
import { sortHomeRows, type HomeSortRow } from './homeSort'
import type { TeamPlayer } from './team'

const row = (id: string, name: string, number: string, position: TeamPlayer['position'], status: HomeSortRow['status'], pct: number | null): HomeSortRow => ({
  player: { id, name, number, position, starter: false },
  status,
  pct,
})
const rows = [
  row('a', 'Zoe', '9', 'ST', 'done', 50),
  row('b', 'Adi', '', 'TW', 'own', null),
  row('c', 'Max', '3', 'IV', undefined, 100),
  row('d', 'Ben', '1', 'TW', 'sick', 0),
]
const ids = (r: HomeSortRow[]) => r.map((x) => x.player.id).join('')

describe('sortHomeRows', () => {
  it('sorts by number, without number last', () => {
    expect(ids(sortHomeRows(rows, 'number', 'asc'))).toBe('dcab')
    expect(ids(sortHomeRows(rows, 'number', 'desc'))).toBe('acdb')
  })
  it('sorts by name', () => {
    expect(ids(sortHomeRows(rows, 'name', 'asc'))).toBe('bdca')
  })
  it('sorts by position, goalkeepers first', () => {
    expect(ids(sortHomeRows(rows, 'position', 'asc'))).toBe('dbca')
  })
  it('sorts by status, open first', () => {
    expect(ids(sortHomeRows(rows, 'status', 'asc'))).toBe('cadb')
  })
  it('sorts by share, without value last', () => {
    expect(ids(sortHomeRows(rows, 'share', 'desc'))).toBe('cadb')
    expect(ids(sortHomeRows(rows, 'share', 'asc'))).toBe('dacb')
  })
})
