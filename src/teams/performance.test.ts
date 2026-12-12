import { describe, expect, it } from 'vitest'
import { DEFAULT_CRITERIA, markText, ratingsFromData, ratingTotal, teamAverage, weightSum, withCriteria, withDetailed, withNote, withPart, withScore } from './performance'

describe('performance ratings', () => {
  it('keeps one mark per player and a note', () => {
    let r = withScore(undefined, 'a', 8)!
    r = withScore(r, 'b', 14)!
    r = withNote(r, 'a', 'stark im Zweikampf')!
    expect(r.players).toEqual({ a: { score: 8, note: 'stark im Zweikampf' }, b: { score: 10 } })
    expect(ratingTotal(r, 'a')).toBe(8)
    expect(teamAverage(r, ['a', 'b', 'c'])).toBe(9)
    expect(withScore(withScore(undefined, 'a', 5)!, 'a', null)).toBeNull()
    expect(ratingsFromData(JSON.parse(JSON.stringify(r)))).toEqual(r)
    expect(ratingsFromData({ players: { a: { score: 0, parts: { x: 11 } } } })).toBeNull()
  })

  it('weights the criteria like an analysis sheet', () => {
    const criteria = [
      { id: 't', name: 'Technik', weight: 50 },
      { id: 'k', name: 'Taktik', weight: 30 },
      { id: 'h', name: 'Kopfball', weight: 20 },
    ]
    let r = withDetailed(undefined, true, criteria)!
    r = withPart(r, 'a', 't', 8)!
    r = withPart(r, 'a', 'k', 6)!
    r = withPart(r, 'a', 'h', 5)!
    expect(ratingTotal(r, 'a')).toBe(6.8)
    // A missing criterion leaves its weight out.
    r = withPart(r, 'a', 'h', null)!
    expect(ratingTotal(r, 'a')).toBe(7.3)
    // Back to the simple mode: the overall mark counts again, the criteria stay stored.
    const simple = withScore(withDetailed(r, false, criteria)!, 'a', 9)!
    expect(ratingTotal(simple, 'a')).toBe(9)
    expect(simple.criteria).toEqual(criteria)
    // New criteria from the team: points of removed ones are dropped.
    expect(withCriteria(r, criteria.slice(1)).players.a.parts).toEqual({ k: 6 })
    expect(markText(6.5)).toBe('6,5')
    expect(weightSum(DEFAULT_CRITERIA)).toBe(100)
  })
})
