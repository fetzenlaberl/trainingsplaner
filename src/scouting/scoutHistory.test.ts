import { describe, expect, it } from 'vitest'
import { createScout } from './scout'
import { diffScout, historyFrom, MERGE_MS, withHistory } from './scoutHistory'

const base = createScout('a', 1)

describe('scoutHistory', () => {
  it('notes changed fields, texts only as "geändert"', () => {
    const next = { ...base, status: 'contact' as const, contact: 'Herr X 0664', ratings: { passing: 4 } }
    const d = diffScout(base, next)
    expect(d).toContainEqual({ field: 'Status', from: 'Beobachten', to: 'Kontakt' })
    expect(d).toContainEqual({ field: 'Kontakt', from: '', to: 'geändert' })
    expect(d).toContainEqual({ field: 'Passspiel', from: '–', to: '4' })
    expect(JSON.stringify(d)).not.toContain('0664')
  })
  it('merges quick changes of one field and drops a change back to the old value', () => {
    const p1 = withHistory(base, { ...base, ratings: { passing: 3 } }, 1000)
    const p2 = withHistory(p1, { ...p1, ratings: { passing: 5 } }, 2000)
    expect(p2.history).toEqual([{ at: 2000, field: 'Passspiel', from: '–', to: '5' }])
    const p3 = withHistory(p2, { ...p2, ratings: {} }, 3000)
    expect(p3.history).toEqual([])
    const p4 = withHistory(p2, { ...p2, ratings: { passing: 2 } }, 2000 + MERGE_MS + 1)
    expect(p4.history).toHaveLength(2)
  })
  it('records nothing for a new player or an unchanged one', () => {
    expect(withHistory(undefined, base, 1).history).toBeUndefined()
    expect(withHistory(base, { ...base, updatedAt: 5 }, 1).history).toBeUndefined()
  })
  it('validates stored history', () => {
    expect(historyFrom([{ at: 1, field: 'Status', from: 'a', to: 'b' }, { at: 'x', field: 'y' }, null])).toHaveLength(1)
  })
})
