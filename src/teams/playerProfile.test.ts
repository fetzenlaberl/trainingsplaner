import { describe, expect, it } from 'vitest'
import {
  addGoal,
  emptyProfile,
  hasProfile,
  openGoals,
  overdueGoals,
  profileFromData,
  removeGoal,
  sortedGoals,
  toggleGoal,
  updateGoal,
} from './playerProfile'

describe('player profile', () => {
  it('adds, edits, ticks off and removes goals', () => {
    let p = addGoal(emptyProfile(), 'Schwacher Fuß')
    const id = p.goals[0].id
    p = updateGoal(p, id, { due: '2027-03-01' })
    expect(p.goals[0]).toMatchObject({ text: 'Schwacher Fuß', due: '2027-03-01', doneAt: '' })
    p = toggleGoal(p, id, '2027-02-10')
    expect(p.goals[0].doneAt).toBe('2027-02-10')
    expect(openGoals(p)).toHaveLength(0)
    p = toggleGoal(p, id, '2027-02-11')
    expect(p.goals[0].doneAt).toBe('')
    expect(removeGoal(p, id).goals).toHaveLength(0)
  })

  it('sorts open goals by date, reached ones after them', () => {
    const goals = [
      { id: 'a', text: 'a', due: '', doneAt: '' },
      { id: 'b', text: 'b', due: '2027-05-01', doneAt: '' },
      { id: 'c', text: 'c', due: '', doneAt: '2027-01-01' },
      { id: 'd', text: 'd', due: '2027-02-01', doneAt: '' },
      { id: 'e', text: 'e', due: '', doneAt: '2027-03-01' },
    ]
    expect(sortedGoals(goals).map((g) => g.id)).toEqual(['d', 'b', 'a', 'e', 'c'])
  })

  it('finds overdue goals', () => {
    const p = {
      ...emptyProfile(),
      goals: [
        { id: 'a', text: 'a', due: '2027-01-01', doneAt: '' },
        { id: 'b', text: 'b', due: '2027-01-01', doneAt: '2026-12-20' },
        { id: 'c', text: 'c', due: '2027-06-01', doneAt: '' },
      ],
    }
    expect(overdueGoals(p, '2027-02-01').map((g) => g.id)).toEqual(['a'])
  })

  it('reads stored profiles and drops broken parts', () => {
    expect(profileFromData(undefined)).toBeUndefined()
    expect(profileFromData({ strengths: '', weaknesses: '', goals: [] })).toBeUndefined()
    const p = profileFromData({
      strengths: 'Schnell',
      goals: [{ id: 'x', text: 'Kopfball', due: 'morgen', doneAt: '2027-01-02' }, { text: 'ohne id' }, 5],
    })
    expect(p).toEqual({ strengths: 'Schnell', weaknesses: '', goals: [{ id: 'x', text: 'Kopfball', due: '', doneAt: '2027-01-02' }] })
    expect(hasProfile(p)).toBe(true)
  })
})
