import { describe, expect, it } from 'vitest'
import { createSession, freeBlock } from './session'
import { emptyFocus, isEmptyFocus, mondayOf, seasonWeeks, weekFocusFromData, weekSummary } from './season'

describe('season planning', () => {
  it('finds Mondays and lists weeks', () => {
    expect(mondayOf('2026-12-09')).toBe('2026-12-07')
    expect(mondayOf('2026-12-13')).toBe('2026-12-07')
    expect(seasonWeeks('2026-12-30', 3)).toEqual(['2026-12-28', '2027-01-04', '2027-01-11'])
  })

  it('knows an empty focus', () => {
    expect(isEmptyFocus(emptyFocus('2026-12-07'))).toBe(true)
    expect(isEmptyFocus({ theme: ' ', load: 'low', notes: '' })).toBe(false)
  })

  it('sums the sessions of a week by day', () => {
    const a = { ...createSession(1, '2026-12-08'), kind: 'training' as const, blocks: [freeBlock('A', 60)] }
    const b = { ...createSession(1, '2026-12-12'), kind: 'match' as const, startTime: '15:00' }
    const c = { ...createSession(1, '2026-12-15') }
    const s = weekSummary([a, b, c], '2026-12-07')
    expect(s.sessions).toBe(2)
    expect(s.minutes).toBe(60)
    expect(s.days.map((d) => d.kinds)).toEqual([[], ['training'], [], [], [], ['match'], []])
  })

  it('validates stored foci', () => {
    expect(weekFocusFromData({ id: '2026-12-07', theme: 'Spielaufbau', load: 'extreme', updatedAt: 3 })).toEqual({
      id: '2026-12-07',
      theme: 'Spielaufbau',
      load: null,
      notes: '',
      updatedAt: 3,
    })
    expect(weekFocusFromData({ id: 'x', updatedAt: 1 })).toBeNull()
    expect(weekFocusFromData({ id: '2026-12-07' })).toBeNull()
  })
})
