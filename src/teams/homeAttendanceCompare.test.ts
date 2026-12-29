import { describe, expect, it } from 'vitest'
import { attendanceFromHomeRows, compareAttendance, homeFromAttendanceRows, homeSummary, unitForSession } from './homeAttendanceCompare'
import { unitKey } from './homeProgram'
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

describe('unitForSession / homeSummary', () => {
  const mk = (over: Partial<HomeProgram>): HomeProgram => ({ id: 'p', teamId: 't', title: 'HP', description: '', from: '2026-12-28', to: '2027-01-10', weekly: false, drillIds: [], results: {}, updatedAt: 0, ...over }) as HomeProgram
  const u = { id: 'u1', title: 'A + Kraft · W1', date: '2026-12-28', content: '' } as HomeUnit
  it('finds a linked unit and one by day + title', () => {
    const p = mk({ units: [u] })
    expect(unitForSession([p], { id: 's', date: '2026-12-28', title: 'a + kraft · w1' })?.byMatch).toBe(true)
    expect(unitForSession([mk({ units: [{ ...u, sessionId: 's' }] })], { id: 's', date: '2026-12-29', title: 'x' })?.byMatch).toBe(false)
    expect(unitForSession([p], { id: 's', date: '2026-12-29', title: 'A + Kraft · W1' })).toBeNull()
  })
  it('summarises with the quote', () => {
    const p = mk({ units: [u], results: { [unitKey('u1')]: { a: 'done', b: 'partial', c: 'missed', d: 'sick', e: 'own' } } })
    expect(homeSummary(p, u, [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }, { id: 'f' }])).toMatchObject({ there: 1, partial: 1, absent: 1, injured: 1, own: 1, open: 1, quote: 50 })
  })
})
