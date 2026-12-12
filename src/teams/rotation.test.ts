import { describe, expect, it } from 'vitest'
import { lineupForPlan, periodBounds, plannedMinutes, rotationChanges, rotationFromData, suggestRotation, togglePlayer } from './rotation'

const players = (n: number, starters = 0) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, starter: i < starters }))

describe('substitution plan', () => {
  it('splits the halves into periods, half-time always a boundary', () => {
    expect(periodBounds(60, 0)).toEqual([
      [0, 30],
      [30, 60],
    ])
    expect(periodBounds(60, 10)).toEqual([
      [0, 10],
      [10, 20],
      [20, 30],
      [30, 40],
      [40, 50],
      [50, 60],
    ])
    // 35 minutes per half with changes every 15: the 5-minute rest stays with the period before.
    expect(periodBounds(70, 15)).toEqual([
      [0, 15],
      [15, 35],
      [35, 50],
      [50, 70],
    ])
  })

  it('shares the minutes evenly with a fixed keeper', () => {
    const plan = suggestRotation(players(10, 7), { onField: 7, everyMin: 10, keeperId: 'p1' }, 60)
    expect(plan.periods).toHaveLength(6)
    for (const p of plan.periods) {
      expect(p.ids).toHaveLength(7)
      expect(p.ids[0]).toBe('p1')
    }
    const minutes = plannedMinutes(plan)
    expect(minutes.get('p1')).toBe(60)
    // 6 field slots × 60 min = 360 minutes for 9 field players = 40 each.
    for (let i = 2; i <= 10; i++) expect(minutes.get(`p${i}`)).toBe(40)
    // The starters begin.
    expect(plan.periods[0].ids).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'])
  })

  it('works without a fixed keeper and with fewer players than places', () => {
    const plan = suggestRotation(players(5), { onField: 7, everyMin: 0, keeperId: null }, 50)
    expect(plan.periods.every((p) => p.ids.length === 5)).toBe(true)
    expect(rotationChanges(plan)).toEqual([])
    const unknownKeeper = suggestRotation(players(3), { onField: 2, everyMin: 0, keeperId: 'x' }, 40)
    expect(unknownKeeper.keeperId).toBeNull()
  })

  it('lists the changes and lets the coach swap by hand', () => {
    const plan = suggestRotation(players(4, 2), { onField: 2, everyMin: 0, keeperId: null }, 60)
    expect(plan.periods.map((p) => p.ids)).toEqual([
      ['p1', 'p2'],
      ['p3', 'p4'],
    ])
    expect(rotationChanges(plan)).toEqual([{ minute: 30, on: ['p3', 'p4'], off: ['p1', 'p2'] }])
    const edited = togglePlayer(togglePlayer(plan, 1, 'p4'), 1, 'p1')
    expect(edited.periods[1].ids).toEqual(['p3', 'p1'])
    expect(rotationChanges(edited)).toEqual([{ minute: 30, on: ['p3'], off: ['p2'] }])
  })

  it('reads stored plans and drops unknown players', () => {
    const ids = new Set(['a', 'b'])
    expect(rotationFromData(null, ids)).toBeNull()
    expect(rotationFromData({ onField: 7, everyMin: 10, keeperId: null, periods: [] }, ids)).toBeNull()
    expect(
      rotationFromData({ onField: 7, everyMin: 10, keeperId: 'z', periods: [{ start: 0, end: 10, ids: ['a', 'x', 'a'] }] }, ids),
    ).toEqual({ onField: 7, everyMin: 10, keeperId: null, periods: [{ start: 0, end: 10, ids: ['a'] }] })
  })
})

describe('line-up for the plan', () => {
  it('makes the first period the starting line-up and drops players who are out', () => {
    const players = [
      { playerId: 'a', role: 'starter' as const },
      { playerId: 'b', role: 'bench' as const },
      { playerId: 'c', role: 'starter' as const },
    ]
    const plan = { onField: 1, everyMin: 0, keeperId: null, periods: [{ start: 0, end: 30, ids: ['b'] }] }
    expect(lineupForPlan(players, plan, new Set(['a']))).toEqual([
      { playerId: 'b', role: 'starter' },
      { playerId: 'c', role: 'bench' },
    ])
  })
})
