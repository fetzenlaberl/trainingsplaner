import { describe, expect, it } from 'vitest'
import { RELEASE_NOTES, unseenNotes } from './releaseNotes'

describe('what is new', () => {
  it('shows only notes newer than the last seen, nothing on a first start', () => {
    const notes = [
      { id: '2026-12-12b', title: 'b', items: [] },
      { id: '2026-12-12a', title: 'a', items: [] },
      { id: '2026-11-30', title: 'old', items: [] },
    ]
    expect(unseenNotes(null, notes)).toEqual([])
    expect(unseenNotes(null, notes, true).map((n) => n.id)).toEqual(['2026-12-12b'])
    expect(unseenNotes('2026-11-30', notes).map((n) => n.id)).toEqual(['2026-12-12b', '2026-12-12a'])
    expect(unseenNotes('2026-12-12b', notes)).toEqual([])
  })

  it('keeps the notes newest first with unique ids', () => {
    const ids = RELEASE_NOTES.map((n) => n.id)
    expect([...ids].sort().reverse()).toEqual(ids)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
