import { describe, expect, it } from 'vitest'
import { minutesFromData, rpeFromData, withRpeForAll, withRpeValue } from './effort'
import { attendanceFromData } from './attendance'
import { createMatch, matchFromData } from './match'

describe('exertion values', () => {
  it('sets, clears and sets for everybody', () => {
    let map = withRpeValue(undefined, 'a', 6)
    expect(map).toEqual({ a: 6 })
    map = withRpeForAll(map, ['b', 'c'], 4)
    expect(map).toEqual({ a: 6, b: 4, c: 4 })
    map = withRpeValue(map, 'a', null)
    expect(map).toEqual({ b: 4, c: 4 })
    expect(withRpeValue({ a: 3 }, 'a', null)).toBeUndefined()
  })

  it('reads stored values and drops invalid ones', () => {
    expect(rpeFromData({ a: 5, b: 11, c: 2.5, d: '4' })).toEqual({ a: 5 })
    expect(rpeFromData({ x: 0 })).toBeUndefined()
    expect(rpeFromData(null)).toBeUndefined()
    expect(minutesFromData(90)).toBe(90)
    expect(minutesFromData(2)).toBeUndefined()
    expect(minutesFromData(400)).toBeUndefined()
  })

  it('keeps exertion and minutes in attendance and matches', () => {
    const a = attendanceFromData({ id: 's', teamId: 't', date: '2026-12-10', statuses: { a: 'present' }, rpe: { a: 7, b: 99 }, minutes: 80, updatedAt: 1 })
    expect(a).toMatchObject({ rpe: { a: 7 }, minutes: 80 })
    const plain = attendanceFromData({ id: 's', teamId: 't', date: '', statuses: {}, updatedAt: 1 })
    expect(plain).not.toHaveProperty('rpe')
    expect(plain).not.toHaveProperty('minutes')
    const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
    const m = matchFromData(JSON.parse(JSON.stringify({ ...createMatch(team, 1), rpe: { a: 8 } })))
    expect(m?.rpe).toEqual({ a: 8 })
  })
})
