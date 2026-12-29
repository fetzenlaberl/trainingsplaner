import { describe, expect, it } from 'vitest'
import { attendanceFromHomeRows, compareAttendance, homeFromAttendanceRows } from './homeAttendanceCompare'
import { emptyAttendance } from './attendance'
import type { HomeProgram, HomeUnit } from './homeProgram'
import type { Team } from './team'

const player = (id: string, number: string, name: string) => ({ id, number, name }) as unknown as Team['players'][number]
const team = { id: 't1', name: 'A', players: [player('a', '1', 'Anna'), player('b', '2', 'Ben'), player('c', '3', 'Cem'), player('d', '4', 'Dora'), player('e', '5', 'Eli')] } as unknown as Team
const unit: HomeUnit = { id: 'u1', date: '2026-12-28', title: 'A', content: '', sessionId: 's1' }
const program = { id: 'p', teamId: 't1', from: '2026-12-28', to: '2027-01-03', units: [unit], results: { 'u:u1': { a: 'done', b: 'missed', c: 'done', e: 'own' } } } as unknown as HomeProgram

describe('compareAttendance', () => {
  const att = { ...emptyAttendance('s1', 't1', unit.date), statuses: { a: 'present', b: 'excused', c: 'absent', d: 'injured', e: 'present' } as const }
  it('classifies players', () => {
    const c = compareAttendance(program, unit, team, att)
    expect(c.rows.map((r) => r.state)).toEqual(['same', 'same', 'differs', 'onlyAttendance', 'skip'])
  })
  it('fills gaps from the attendance and overwrites only on request', () => {
    const c = compareAttendance(program, unit, team, att)
    const gaps = homeFromAttendanceRows(program, unit, c.rows, false, 1)
    expect(gaps.results['u:u1']).toMatchObject({ c: 'done', d: 'sick' })
    const all = homeFromAttendanceRows(program, unit, c.rows, true, 1)
    expect(all.results['u:u1'].c).toBe('missed')
  })
  it('creates attendance from the programme', () => {
    const c = compareAttendance(program, unit, team, undefined)
    expect(c.counts.onlyHome).toBe(3)
    const next = attendanceFromHomeRows(undefined, c.rows, c.toAtt, { sessionId: 's1', teamId: 't1', date: unit.date }, false, 5)
    expect(next?.statuses).toEqual({ a: 'present', b: 'absent', c: 'present' })
    expect(attendanceFromHomeRows(att, compareAttendance(program, unit, team, att).rows, c.toAtt, { sessionId: 's1', teamId: 't1', date: '' }, false, 5)).toBeNull()
  })
})
