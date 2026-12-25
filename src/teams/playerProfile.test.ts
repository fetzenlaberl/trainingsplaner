import { describe, expect, it } from 'vitest'
import {
  addObservation,
  MAX_OBSERVATIONS,
  removeObservation,
  sortedObservations,
  updateObservation,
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
  addRating,
  latestRating,
  profileFromData as readProfile,
  ratingAverage,
  ratingTrend,
  removeRating,
  setScore,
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

  it('keeps dated observations, newest first', () => {
    let p = addObservation(emptyProfile(), '2026-12-01', 'erste', 'a')!
    p = addObservation(p, '2026-12-20', 'zweite', 'b')!
    p = addObservation(p, '2026-12-20', 'dritte', 'c')!
    expect(addObservation(p, '2026-12-21', 'doppelt', 'a')).toBe(p)
    expect(sortedObservations(p.observations).map((o) => o.id)).toEqual(['c', 'b', 'a'])
    expect(hasProfile(p)).toBe(true)
    expect(profileFromData(JSON.parse(JSON.stringify(p)))).toEqual(p)
    p = updateObservation(p, 'a', { text: 'neu' })
    expect(p.observations![0].text).toBe('neu')
    for (const id of ['a', 'b', 'c']) p = removeObservation(p, id)
    expect(p).toEqual(emptyProfile())
    expect(profileFromData({ strengths: 'x', observations: [{ id: 'a', date: 'gestern', text: 'x' }, 3] })?.observations).toBeUndefined()
    const full = { ...p, observations: Array.from({ length: MAX_OBSERVATIONS }, (_, i) => ({ id: `${i}`, date: '2026-12-01', text: '' })) }
    expect(addObservation(full, '2026-12-02')).toBeNull()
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
    expect(p).toEqual({ strengths: 'Schnell', weaknesses: '', goals: [{ id: 'x', text: 'Kopfball', due: '', doneAt: '2027-01-02' }], ratings: [] })
    expect(hasProfile(p)).toBe(true)
  })
})

describe('assessments', () => {
  it('starts a new assessment with the scores of the latest one', () => {
    let p = addRating(emptyProfile(), '2026-09-01')
    const first = p.ratings[0].id
    p = setScore(p, first, 'technique', 3)
    p = setScore(p, first, 'attitude', 5)
    p = addRating(p, '2026-11-01')
    const second = latestRating(p)!
    expect(second.date).toBe('2026-11-01')
    expect(second.scores).toEqual({ technique: 3, attitude: 5 })
    p = setScore(p, second.id, 'technique', 4)
    p = setScore(p, second.id, 'attitude', null)
    expect(latestRating(p)!.scores).toEqual({ technique: 4 })
    expect(p.ratings.find((r) => r.id === first)!.scores.technique).toBe(3)
    expect(hasProfile(p)).toBe(true)
    expect(removeRating(removeRating(p, first), second.id).ratings).toHaveLength(0)
  })

  it('gives the trend of an area oldest first and the average', () => {
    const ratings = [
      { id: 'b', date: '2026-11-01', scores: { technique: 4 }, comment: '' },
      { id: 'a', date: '2026-09-01', scores: { technique: 3, tactics: 2 }, comment: '' },
      { id: 'c', date: '2027-01-15', scores: { tactics: 3 }, comment: '' },
    ]
    expect(ratingTrend(ratings, 'technique')).toEqual([
      { date: '2026-09-01', score: 3 },
      { date: '2026-11-01', score: 4 },
    ])
    expect(ratingTrend(ratings, 'tactics', 1)).toEqual([{ date: '2027-01-15', score: 3 }])
    expect(ratingAverage(ratings[1])).toBe(2.5)
    expect(ratingAverage({ id: 'x', date: '2026-01-01', scores: {}, comment: '' })).toBeNull()
  })

  it('reads stored assessments and drops invalid scores', () => {
    const p = readProfile({
      ratings: [
        { id: 'r', date: '2026-10-01', scores: { technique: 4, tactics: 9, athletics: 2.5, attitude: '5' }, comment: 'gut' },
        { id: 'bad', date: 'gestern', scores: {} },
      ],
    })
    expect(p?.ratings).toEqual([{ id: 'r', date: '2026-10-01', scores: { technique: 4 }, comment: 'gut' }])
  })
})
