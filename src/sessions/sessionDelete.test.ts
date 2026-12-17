import { describe, expect, it } from 'vitest'
import { createSession } from './session'
import { filterSessionsForDelete } from './sessionDelete'

describe('choosing sessions to delete', () => {
  const a = { ...createSession(1, '2027-03-01'), id: 'a', team: 'KM' }
  const b = { ...createSession(1, '2027-03-05'), id: 'b', kind: 'match' as const, team: 'U16' }
  const c = { ...createSession(1, '2027-03-09'), id: 'c', team: 'KM' }
  const undated = { ...createSession(1, ''), id: 'undated' }
  const template = { ...createSession(1, '2027-03-02'), id: 't', template: true as const }
  const all = [c, undated, b, template, a]
  const kinds = ['training', 'match'] as const

  it('filters by period, kind and team and never offers templates', () => {
    const ids = (f: Partial<Parameters<typeof filterSessionsForDelete>[1]>) =>
      filterSessionsForDelete(all, { from: '', to: '', kinds: [...kinds], team: null, ...f }).map((s) => s.id)
    expect(ids({})).toEqual(['undated', 'a', 'b', 'c'])
    expect(ids({ from: '2027-03-02', to: '2027-03-08' })).toEqual(['b'])
    expect(ids({ kinds: ['training'], from: '2027-03-01' })).toEqual(['a', 'c'])
    expect(ids({ team: 'km' })).toEqual(['a', 'c'])
    expect(ids({ team: '' })).toEqual(['undated'])
  })
})
