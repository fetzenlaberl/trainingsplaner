import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { docsExpiring, docsFrom } from './scoutDocs'

describe('scoutDocs', () => {
  it('keeps valid entries only', () => {
    const docs = docsFrom([{ id: 'a', title: 'Vertrag', kind: 'contract', date: '2026-01-02', url: 'https://x.at/a.pdf', until: '2027-01-01' }, { id: 'a' }, { id: 'b', kind: 'nope', url: 'javascript:alert(1)', date: 'x' }, 5])
    expect(docs).toHaveLength(2)
    expect(docs[1]).toMatchObject({ kind: 'other', url: '', date: '' })
  })
  it('lists expired and soon expiring documents', () => {
    const docs = docsFrom([{ id: 'a', until: '2026-12-01' }, { id: 'b', until: '2026-12-30' }, { id: 'c', until: '2027-06-01' }, { id: 'd' }])
    expect(docsExpiring(docs, '2026-12-22').map((x) => [x.doc.id, x.days])).toEqual([['a', -21], ['b', 8]])
  })
  it('survives loading a player', () => {
    const p = scoutFromData({ ...createScout('p', 1), docs: [{ id: 'a', title: 'X' }] })
    expect(p?.docs).toHaveLength(1)
    expect(scoutFromData(createScout('q', 1))?.docs).toBeUndefined()
  })
})
