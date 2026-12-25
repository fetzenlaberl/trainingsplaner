import { describe, expect, it } from 'vitest'
import { averageFitness, behindCounts, initialsOf, medianOf, captainCounts, defaultSeason, emptyAnswer, emptyData, formFromData, missingPlayers, roleCounts, toggleValue, upsertAnswer, valueCounts } from './questionnaire'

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
    const a2 = { ...emptyAnswer('2', 0, 'B'), values: ['Mut'], role: 'worker' as const, captain: ' max ', captain2: 'Tom' }
    const vc = valueCounts([a1, a2], ['Mut', 'Respekt', 'Vertrauen'])
    expect(vc[0]).toEqual({ name: 'Mut', count: 2 })
    expect(vc.find((c) => c.name === 'Vertrauen')?.count).toBe(0)
    expect(roleCounts([a1, a2]).map((r) => r.count)).toEqual([1, 0, 1])
    expect(captainCounts([a1, a2])).toEqual([
      { name: 'Max', count: 2 },
      { name: 'Tom', count: 1 },
    ])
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

  it('upgrades answers of the first version', () => {
    const f = formFromData({ answers: [{ id: 'x', player: 'Max Muster', behind: 'Melk\nYbbs', personal: { goals: '5', appearances: '20', assists: '' } }] })
    expect(f.answers[0].behind).toEqual(['Melk', 'Ybbs'])
    expect(f.answers[0].aims).toBe('Tore: 5, Einsätze: 20')
    expect(f.answers[0].initials).toBe('MM')
  })

  it('computes initials, medians and fitness', () => {
    expect(initialsOf('anna maria Huber')).toBe('AMH')
    expect(medianOf(['5', '3.', 'x', '9'])).toBe(5)
    expect(medianOf([])).toBeNull()
    expect(averageFitness([{ ...emptyAnswer('1', 0), fitness: '7' }, { ...emptyAnswer('2', 0), fitness: '8' }, emptyAnswer('3', 0)])).toBe(7.5)
    expect(behindCounts([{ ...emptyAnswer('1', 0), behind: ['Melk'] }, { ...emptyAnswer('2', 0), behind: ['melk', 'Ybbs'] }])[0]).toEqual({ name: 'Melk', count: 2 })
  })

  it('keeps pitch marks inside the pitch', () => {
    const f = formFromData({ answers: [{ id: 'x', pitchOwn: { x: 2, y: -1, formation: '4-3-3', slot: 3, fixed: true }, pitchOpp: { x: 'a' } }] })
    expect(f.answers[0].pitchOwn).toEqual({ x: 1, y: 0, formation: '4-3-3', slot: 3, fixed: true })
    expect(f.answers[0].pitchOpp).toBeNull()
  })
})
