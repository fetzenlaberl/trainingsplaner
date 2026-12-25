import { describe, expect, it } from 'vitest'
import type { Position } from '../teams/team'
import { fitSplit, movePlayer, splitFromData, splitTeams, strengthGap, type TeamSplit } from './teamSplit'

/** Repeatable random numbers */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const POS: (Position | null)[] = ['TW', 'ET', 'IV', 'LV', 'RV', 'IV', 'ZDM', 'ZM', 'ZOM', 'LM', 'ST', 'LA', null]
const players = POS.map((position, i) => ({ id: `p${i}`, position }))
const none = new Map<string, number>()
const sorted = (teams: string[][]) => teams.map((t) => [...t].sort().join()).sort()

describe('splitTeams', () => {
  it.each([2, 3, 4])('puts everybody into exactly one of %i teams of equal size', (count) => {
    for (const mode of ['balanced', 'random'] as const) {
      const teams = splitTeams(players, count, mode, none, seeded(count))
      expect(teams).toHaveLength(count)
      expect(teams.flat().sort()).toEqual(players.map((p) => p.id).sort())
      const sizes = teams.map((t) => t.length)
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    }
  })

  it('spreads goalkeepers and positions when balanced', () => {
    for (let seed = 1; seed < 20; seed++) {
      const teams = splitTeams(players, 2, 'balanced', none, seeded(seed))
      const count = (ids: string[]) => teams.map((t) => t.filter((id) => ids.includes(id)).length)
      expect(count(['p0', 'p1'])).toEqual([1, 1])
      expect(count(['p2', 'p3', 'p4', 'p5'])).toEqual([2, 2])
    }
  })

  it('makes the teams about equally strong', () => {
    const marks = new Map(players.map((p, i) => [p.id, i % 2 ? 5 : 1.5]))
    for (let seed = 1; seed < 20; seed++) {
      expect(strengthGap(splitTeams(players, 2, 'balanced', marks, seeded(seed)), marks)).toBeLessThan(0.5)
    }
  })

  it('gives other teams when mixed again', () => {
    const random = seeded(7)
    let teams = splitTeams(players, 2, 'balanced', none, random)
    for (let i = 0; i < 20; i++) {
      const next = splitTeams(players, 2, 'balanced', none, random, teams)
      expect(sorted(next)).not.toEqual(sorted(teams))
      teams = next
    }
  })

  it('copes with the only possible split', () => {
    const two = players.slice(0, 2)
    expect(sorted(splitTeams(two, 2, 'random', none, seeded(1), [['p0'], ['p1']]))).toEqual(['p0', 'p1'])
  })
})

it('counts players without a mark as average', () => {
  expect(strengthGap([['a', 'x'], ['b']], new Map([['a', 4], ['b', 4]]))).toBe(0)
  expect(strengthGap([['a'], ['b']], none)).toBe(0)
})

describe('changing a split', () => {
  const split: TeamSplit = { mode: 'random', teams: [['a', 'b'], ['c']], out: ['d'] }

  it('moves players between teams, out and back in', () => {
    expect(movePlayer(split, 'a', 1).teams).toEqual([['b'], ['c', 'a']])
    expect(movePlayer(split, 'a', null)).toMatchObject({ teams: [['b'], ['c']], out: ['d', 'a'] })
    expect(movePlayer(split, 'd', 0)).toMatchObject({ teams: [['a', 'b', 'd'], ['c']], out: [] })
  })

  it('drops players who left and adds late ones to the smallest team', () => {
    expect(fitSplit(split, ['a', 'b', 'c', 'e', 'f'])).toEqual({ mode: 'random', teams: [['a', 'b', 'f'], ['c', 'e']], out: [] })
    expect(split.teams).toEqual([['a', 'b'], ['c']])
  })

  it('reads stored splits and refuses broken ones', () => {
    expect(splitFromData(JSON.parse(JSON.stringify(split)))).toEqual(split)
    for (const bad of [null, {}, { ...split, mode: 'x' }, { ...split, teams: [['a']] }, { ...split, out: ['a'] }, { ...split, teams: [['a'], [1]] }]) {
      expect(splitFromData(bad)).toBeNull()
    }
  })
})
