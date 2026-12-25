import { describe, expect, it } from 'vitest'
import { captainCounts, defaultSeason, emptyAnswer, emptyData, formFromData, missingPlayers, roleCounts, toggleValue, upsertAnswer, valueCounts } from './questionnaire'

describe('questionnaire', () => {
  it('proposes the season by date', () => {
    expect(defaultSeason(new Date(2026, 11, 25))).toBe('2026/27')
    expect(defaultSeason(new Date(2027, 2, 1))).toBe('2026/27')
    expect(defaultSeason(new Date(2027, 7, 1))).toBe('2027/28')
  })

  it('ticks at most the allowed number of values', () => {
    let v: string[] = []
    for (const x of ['a', 'b', 'c']) v = toggleValue(v, x, 2)
    expect(v).toEqual(['a', 'b'])
    expect(toggleValue(v, 'a', 2)).toEqual(['b'])
  })

  it('counts values, roles and captain votes', () => {
    const a1 = { ...emptyAnswer('1', 0, 'A'), values: ['Mut', 'Respekt'], role: 'leader' as const, captain: 'Max' }
    const a2 = { ...emptyAnswer('2', 0, 'B'), values: ['Mut'], role: 'worker' as const, captain: ' max ' }
    const vc = valueCounts([a1, a2], ['Mut', 'Respekt', 'Vertrauen'])
    expect(vc[0]).toEqual({ name: 'Mut', count: 2 })
    expect(vc.find((c) => c.name === 'Vertrauen')?.count).toBe(0)
    expect(roleCounts([a1, a2]).map((r) => r.count)).toEqual([1, 0, 1])
    expect(captainCounts([a1, a2])).toEqual([{ name: 'Max', count: 2 }])
  })

  it('replaces an answer by id and finds missing players', () => {
    const a = emptyAnswer('1', 0, 'Anna')
    const list = upsertAnswer([a], { ...a, player: 'Anna K' })
    expect(list).toHaveLength(1)
    expect(upsertAnswer(list, emptyAnswer('2', 0, 'Ben'))[0].id).toBe('2')
    expect(missingPlayers(['anna k', 'Ben'], list)).toEqual(['Ben'])
  })

  it('repairs broken stored data', () => {
    expect(formFromData(null)).toEqual(emptyData())
    const f = formFromData({ header: { crest: 'javascript:x' }, settings: { values: [], pickCount: 99 }, answers: [{ id: 'x', role: 'boss', values: [1, 'Mut'] }, 5] })
    expect(f.header.crest).toBe('')
    expect(f.settings.values).toHaveLength(15)
    expect(f.settings.pickCount).toBe(5)
    expect(f.answers).toHaveLength(1)
    expect(f.answers[0].role).toBe('')
    expect(f.answers[0].values).toEqual(['Mut'])
  })
})
