import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CRITERIA,
  fromOldMark,
  isMotm,
  markColor,
  markLabel,
  markText,
  notPlayed,
  ratingsFromData,
  ratingTotal,
  teamAverage,
  weightSum,
  withCriteria,
  withDetailed,
  withMotm,
  withNote,
  withPart,
  withScore,
  withSuggestedZeros,
} from './performance'

describe('performance ratings', () => {
  it('keeps one mark 0–5 per player and a note', () => {
    let r = withScore(undefined, 'a', 4)!
    r = withScore(r, 'b', 9)!
    r = withNote(r, 'a', 'stark im Zweikampf')!
    expect(r.players).toEqual({ a: { score: 4, note: 'stark im Zweikampf' }, b: { score: 5 } })
    expect(r.scale).toBe(5)
    expect(ratingTotal(r, 'a')).toBe(4)
    expect(teamAverage(r, ['a', 'b', 'c'])).toBe(4.5)
    expect(withScore(withScore(undefined, 'a', 3)!, 'a', null)).toBeNull()
    expect(ratingsFromData(JSON.parse(JSON.stringify(r)))).toEqual(r)
    expect(ratingsFromData({ scale: 5, players: { a: { score: 6, parts: { x: 0 } } } })).toBeNull()
  })

  it('counts 0 as "not played" outside of every average', () => {
    let r = withScore(withScore(undefined, 'a', 4)!, 'b', 0)!
    expect(notPlayed(r, 'b')).toBe(true)
    expect(ratingTotal(r, 'b')).toBeNull()
    expect(teamAverage(r, ['a', 'b'])).toBe(4)
    expect(ratingsFromData(JSON.parse(JSON.stringify(r)))!.players.b).toEqual({ score: 0 })
    // Man of the Match: one per match, tapping again clears it; "not played" clears it as well.
    r = withMotm(r, 'a')!
    expect(isMotm(r, 'a')).toBe(true)
    expect(withMotm(r, 'b')!.motm).toBe('b')
    expect(withMotm(r, 'a')!.motm).toBeUndefined()
    expect(withScore(r, 'a', 0)!.motm).toBeUndefined()
    expect(ratingsFromData(JSON.parse(JSON.stringify(r)))!.motm).toBe('a')
    expect(ratingsFromData({ scale: 5, motm: 'x', players: {} })).toEqual({ scale: 5, motm: 'x', players: {} })
  })

  it('pre-sets "not played" only where nothing is entered', () => {
    const r = withNote(withScore(undefined, 'a', 4)!, 'c', 'nur Notiz')!
    const next = withSuggestedZeros(r, ['a', 'b', 'c'])!
    expect(next.players).toEqual({ a: { score: 4 }, b: { score: 0 }, c: { note: 'nur Notiz', score: 0 } })
    expect(withSuggestedZeros(next, ['a', 'b'])).toBe(next)
    expect(withSuggestedZeros(undefined, [])).toBeUndefined()
  })

  it('reads old marks 1–10 as 1–5', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(fromOldMark)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
    const old = ratingsFromData({ detailed: true, players: { a: { score: 8, parts: { t: 10, k: 3 } }, b: { score: 0 } } })!
    expect(old.players).toEqual({ a: { score: 4, parts: { t: 5, k: 2 } } })
    expect(old.scale).toBe(5)
  })

  it('colours the marks grey, red, orange, yellow, green, blue', () => {
    expect([0, 1, 2, 3, 4, 5].map(markColor)).toEqual(['#94a3b8', '#dc2626', '#f97316', '#eab308', '#16a34a', '#2563eb'])
    expect(markColor(3.5)).toBe('#16a34a')
    expect(markLabel(1)).toBe('1 – Totalversager')
  })

  it('weights the criteria like an analysis sheet', () => {
    const criteria = [
      { id: 't', name: 'Technik', weight: 50 },
      { id: 'k', name: 'Taktik', weight: 30 },
      { id: 'h', name: 'Kopfball', weight: 20 },
    ]
    let r = withDetailed(undefined, true, criteria)!
    r = withPart(r, 'a', 't', 5)!
    r = withPart(r, 'a', 'k', 3)!
    r = withPart(r, 'a', 'h', 2)!
    expect(ratingTotal(r, 'a')).toBe(3.8)
    // A missing criterion leaves its weight out.
    r = withPart(r, 'a', 'h', null)!
    expect(ratingTotal(r, 'a')).toBe(4.3)
    // Back to the simple mode: the overall mark counts again, the criteria stay stored.
    const simple = withScore(withDetailed(r, false, criteria)!, 'a', 2)!
    expect(ratingTotal(simple, 'a')).toBe(2)
    expect(simple.criteria).toEqual(criteria)
    // New criteria from the team: points of removed ones are dropped.
    expect(withCriteria(r, criteria.slice(1)).players.a.parts).toEqual({ k: 3 })
    expect(markText(6.5)).toBe('6,5')
    expect(weightSum(DEFAULT_CRITERIA)).toBe(100)
  })
})
