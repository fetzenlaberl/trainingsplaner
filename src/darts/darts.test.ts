import { describe, expect, it } from 'vitest'
import {
  checkout,
  createMatch,
  dartLabel,
  DEFAULT_SETTINGS,
  enterDarts,
  enterTotal,
  matchStats,
  nextPlayer,
  possibleVisitScore,
  standardCheckout,
  minDarts,
  remaining,
  standing,
  undoVisit,
  visitOver,
  type Dart,
  type DartsSettings,
} from './darts'

const T = (value: number): Dart => ({ mult: 3, value })
const D = (value: number): Dart => ({ mult: 2, value })
const S = (value: number): Dart => ({ mult: 1, value })
const labels = (d: Dart[] | null) => d?.map(dartLabel).join(' ') ?? null
const match = (s: Partial<DartsSettings> = {}, players = ['Anna', 'Ben']) => createMatch('m', players, { ...DEFAULT_SETTINGS, ...s }, 1)

describe('checkout suggestions', () => {
  it('knows the classic finishes', () => {
    expect(labels(checkout(170, 'double'))).toBe('T20 T20 Bull')
    expect(labels(checkout(160, 'double'))).toBe('T20 T20 D20')
    expect(labels(checkout(100, 'double'))).toBe('T20 D20')
    expect(labels(checkout(40, 'double'))).toBe('D20')
    expect(labels(checkout(50, 'double'))).toBe('Bull')
    expect(labels(checkout(32, 'double'))).toBe('D16')
    expect(labels(checkout(3, 'double'))).toBe('1 D1')
  })
  it('has no finish for the bogey numbers', () => {
    for (const n of [169, 168, 166, 165, 163, 162, 159, 171, 1]) expect(checkout(n, 'double')).toBeNull()
    expect(checkout(100, 'double', 1)).toBeNull()
    expect(labels(checkout(60, 'master'))).toBe('T20')
    expect(labels(checkout(7, 'single'))).toHaveLength(1)
  })
})

describe('a 501 match', () => {
  it('counts down, alternates and busts', () => {
    let m = match()
    m = enterTotal(m, 180)
    expect(nextPlayer(m)).toBe(1)
    m = enterTotal(m, 60)
    expect(remaining(m)).toEqual([321, 441])
    expect(() => enterTotal(m, 179)).toThrow()
    expect(possibleVisitScore(171)).toBe(true)
  })

  it('treats too much or a rest of 1 as bust', () => {
    let m = match({ start: 101 })
    m = enterTotal(m, 100)
    expect(remaining(m)[0]).toBe(101)
    expect(m.legs[0].visits[0].bust).toBe(true)
  })

  it('wins legs and the match, the starter moves on', () => {
    let m = match({ start: 101, legs: 2 })
    m = enterTotal(m, 101, 2)
    expect(standing(m).legs).toEqual([1, 0])
    expect(nextPlayer(m)).toBe(1)
    m = enterTotal(m, 101, 3)
    expect(standing(m).legs).toEqual([1, 1])
    m = enterTotal(m, 101, 2)
    expect(m.winner).toBe(0)
    m = undoVisit(m)
    expect(m.winner).toBeUndefined()
    expect(standing(m).legs).toEqual([1, 1])
  })

  it('refuses a finish that the darts cannot make', () => {
    const m = match({ start: 101 })
    expect(() => enterTotal(m, 101, 1)).toThrow()
  })

  it('plays sets', () => {
    let m = match({ start: 40, legs: 1, sets: 2 }, ['A', 'B'])
    m = enterTotal(m, 40, 1)
    expect(standing(m).sets).toEqual([1, 0])
    m = enterTotal(m, 40, 1)
    expect(standing(m).sets).toEqual([1, 1])
    m = enterTotal(m, 40, 1)
    expect(m.winner).toBe(0)
  })
})

describe('dart by dart', () => {
  it('needs a double to finish', () => {
    let m = match({ start: 40 })
    expect(visitOver(m, [S(20), S(20)])).toBe(true)
    m = enterDarts(m, [S(20), S(20)])
    expect(m.legs[0].visits[0].bust).toBe(true)
    m = enterDarts(m, [T(20)])
    m = enterDarts(m, [S(10), D(15)])
    expect(m.legs[0].winner).toBe(0)
    expect(matchStats(m)[0].highestFinish).toBe(40)
  })

  it('double in starts counting with the first double', () => {
    let m = match({ in: 'double', start: 301 })
    m = enterDarts(m, [T(20), D(10), S(5)])
    expect(remaining(m)[0]).toBe(276)
  })

  it('computes the averages', () => {
    let m = match({ start: 501 }, ['Solo'])
    m = enterTotal(m, 100)
    m = enterTotal(m, 140)
    const s = matchStats(m)[0]
    expect(s.average).toBe(120)
    expect([s.tons, s.tons140]).toEqual([1, 1])
  })
})

describe('standard finishes', () => {
  it('add up and end on a double with the fewest darts', () => {
    for (let n = 2; n <= 170; n += 1) {
      const std = standardCheckout(n)
      const any = minDarts(n, 'double')
      if (!std) {
        expect(any, String(n)).toBe(Infinity)
        continue
      }
      expect(std.reduce((s, d) => s + d.value * d.mult, 0), String(n)).toBe(n)
      expect(std[std.length - 1].mult, String(n)).toBe(2)
      expect(std.length, String(n)).toBe(any)
      if (std.length > 1) expect(checkout(n, 'double', std.length - 1), String(n)).toBeNull()
    }
  })
})
