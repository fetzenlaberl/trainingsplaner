import { describe, expect, it } from 'vitest'
import { createTipGame } from './tipGame'
import { mergeTipGames } from './tipMerge'

const match = (id: string, result: { home: number; away: number } | null) => ({ id, home: 'a', away: 'b', date: '', time: '', result })

describe('mergeTipGames', () => {
  it('keeps results, players and tips of both versions', () => {
    const a = { ...createTipGame('g', 1), updatedAt: 10, days: [{ id: 'd', name: 'T', matches: [match('m1', { home: 1, away: 0 })] }], players: [{ id: 'p1', name: 'A' }], tips: { m1: { p1: { home: 1, away: 0 } } } }
    const b = { ...createTipGame('g', 1), updatedAt: 20, days: [{ id: 'd', name: 'T', matches: [match('m1', null), match('m2', null)] }], players: [{ id: 'p2', name: 'B' }], tips: { m1: { p2: { home: 0, away: 0 } } } }
    const m = mergeTipGames(a, b, 99)
    expect(m.updatedAt).toBe(99)
    expect(m.days[0].matches.map((x) => x.id)).toEqual(['m1', 'm2'])
    expect(m.days[0].matches[0].result).toEqual({ home: 1, away: 0 })
    expect(m.players.map((p) => p.id).sort()).toEqual(['p1', 'p2'])
    expect(Object.keys(m.tips.m1).sort()).toEqual(['p1', 'p2'])
  })
  it('the newer game wins where both have a value', () => {
    const a = { ...createTipGame('g', 1), updatedAt: 10, tips: { m: { p: { home: 1, away: 1 } } } }
    const b = { ...createTipGame('g', 1), updatedAt: 20, tips: { m: { p: { home: 2, away: 2 } } } }
    expect(mergeTipGames(a, b, 30).tips.m.p).toEqual({ home: 2, away: 2 })
    expect(mergeTipGames(b, a, 30).tips.m.p).toEqual({ home: 2, away: 2 })
  })
})
