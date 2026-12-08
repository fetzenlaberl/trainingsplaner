import { describe, expect, it } from 'vitest'
import type { ChangeMark } from '../storage/db'
import { localEntries, mergeEntries, parseSyncFile, serializeSyncFile, SyncFileError, type SyncEntry } from './merge'

const rec = (id: string, at: number, title = id): SyncEntry => ({ id, at, data: { id, title } })
const del = (id: string, at: number): SyncEntry => ({ id, at, deleted: true })
const mark = (recordId: string, at: number, deleted = false): ChangeMark => ({ id: `drills:${recordId}`, store: 'drills', recordId, at, ...(deleted ? { deleted: true as const } : {}) })

describe('local entries', () => {
  it('take the change time of the mark, or the record time before syncing existed, and list deletions', () => {
    const entries = localEntries([{ id: 'a', updatedAt: 5 }, { id: 'b', updatedAt: 7 }, { id: 'c' }], [mark('a', 50), mark('x', 60, true)])
    expect(entries.map((e) => [e.id, e.at, !!e.deleted])).toEqual([
      ['a', 50, false],
      ['b', 7, false],
      ['c', 0, false],
      ['x', 60, true],
    ])
  })
})

describe('merging with Drive', () => {
  it('takes the newer version per record, from either side', () => {
    const r = mergeEntries([rec('a', 10, 'mine'), rec('b', 30, 'mine')], [rec('a', 20, 'theirs'), rec('b', 25, 'theirs'), rec('c', 5)])
    expect(r.putLocal.map((e) => e.id).sort()).toEqual(['a', 'c'])
    expect(r.merged.find((e) => e.id === 'b')?.data).toEqual({ id: 'b', title: 'mine' })
    expect(r.uploadNeeded).toBe(true)
  })

  it('deletes here what was deleted elsewhere later, and keeps a newer change over an older deletion', () => {
    const r = mergeEntries([rec('a', 10), rec('b', 40)], [del('a', 20), del('b', 30)])
    expect(r.removeLocal.map((e) => e.id)).toEqual(['a'])
    expect(r.merged.map((e) => [e.id, !!e.deleted])).toEqual([
      ['a', true],
      ['b', false],
    ])
    expect(r.uploadNeeded).toBe(true)
  })

  it('sends deletions made here and needs nothing when both sides agree', () => {
    expect(mergeEntries([del('a', 20)], [rec('a', 10)])).toMatchObject({ putLocal: [], removeLocal: [], uploadNeeded: true })
    const same = mergeEntries([rec('a', 10)], [rec('a', 10)])
    expect(same).toMatchObject({ putLocal: [], removeLocal: [], uploadNeeded: false })
  })

  it('forgets old deletions', () => {
    const r = mergeEntries([del('old', 5), del('new', 500)], [del('old', 5)], 100)
    expect(r.merged.map((e) => e.id)).toEqual(['new'])
    expect(r.uploadNeeded).toBe(true)
  })

  it('reaches the same state on two devices', () => {
    const drive0: SyncEntry[] = []
    const phone = [rec('a', 10, 'phone'), rec('b', 10)]
    const tablet = [rec('a', 20, 'tablet'), del('b', 15), rec('c', 12)]
    const first = mergeEntries(phone, drive0)
    const second = mergeEntries(tablet, first.merged)
    const third = mergeEntries(first.merged, second.merged)
    const byId = (list: SyncEntry[]) => Object.fromEntries(list.map((e) => [e.id, e.deleted ? 'deleted' : (e.data as { title: string }).title]))
    expect(byId(second.merged)).toEqual({ a: 'tablet', b: 'deleted', c: 'c' })
    expect(third.putLocal.map((e) => e.id).sort()).toEqual(['a', 'c'])
    expect(third.removeLocal.map((e) => e.id)).toEqual(['b'])
    expect(third.uploadNeeded).toBe(false)
  })
})

describe('Drive file', () => {
  it('round-trips and skips broken entries', () => {
    const text = serializeSyncFile('sessions', [rec('a', 1), del('b', 2)])
    expect(parseSyncFile(text, 'sessions')).toEqual([rec('a', 1), del('b', 2)])
    const broken = JSON.stringify({ format: 'trainingsplaner-sync', version: 1, store: 'sessions', entries: [{ id: 'x', at: 'no' }, { id: 'y', at: 1, data: { id: 'z' } }, null] })
    expect(parseSyncFile(broken, 'sessions')).toEqual([])
  })

  it('refuses other files, other stores and newer versions', () => {
    expect(() => parseSyncFile('{', 'drills')).toThrow(SyncFileError)
    expect(() => parseSyncFile(serializeSyncFile('days', []), 'drills')).toThrow(SyncFileError)
    expect(() => parseSyncFile(JSON.stringify({ format: 'trainingsplaner-sync', version: 99, store: 'drills', entries: [] }), 'drills')).toThrow('neueren Version')
  })
})
