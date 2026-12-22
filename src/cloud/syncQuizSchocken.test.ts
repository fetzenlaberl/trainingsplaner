import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyData, type SchockData } from '../schocken/bank'
import type { CashEntry } from '../schocken/evening'
import { mergeSchockRecords } from '../schocken/schockMerge'
import { loadSchocken, saveSchocken } from '../schocken/schockenDb'
import { createMatch } from '../darts/darts'
import { loadDarts, saveDarts, emptyDarts, mergeDartsRecords } from '../darts/dartsStorage'
import { emptyQuiz, loadQuiz, saveQuiz } from '../quiz/quizStorage'
import { resetDbConnection, type SyncedStore } from '../storage/db'
import { serializeSyncFile } from './merge'
import { syncStore, type SyncRemote } from './sync'

function fakeDrive() {
  const files = new Map<SyncedStore, string>()
  const remote: SyncRemote = { read: async (s) => files.get(s) ?? null, write: async (s, t) => void files.set(s, t) }
  return remote
}

function stubStorage() {
  const map = new Map<string, string>()
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

/** "Another device": empty database and empty localStorage (Drive stays). */
async function otherDevice() {
  resetDbConnection()
  await new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase('trainingsplaner')
    r.onsuccess = r.onerror = r.onblocked = () => resolve()
  })
  stubStorage()
}
const wait = () => new Promise((r) => setTimeout(r, 5))
beforeEach(otherDevice)

const entry = (id: string, paid = false): CashEntry => ({ id, playerId: 'p', name: 'Max', reason: 'Schock aus', cents: 100, paid, fund: 'sau', date: '2026-12-01' })

describe('Schocken merge', () => {
  it('joins cash entries and movements of both devices and keeps payments', () => {
    const a: SchockData = { ...emptyData(), entries: [entry('e1'), entry('e2')], updatedAt: 100 }
    const b: SchockData = {
      ...emptyData(),
      entries: [entry('e1', true), entry('e3')],
      movements: [{ id: 'm1', kind: 'deposit', cents: 500, date: '2026-12-01', reason: 'x' }],
      past: [{ id: 'old', date: '2026-11-01', rows: [{ name: 'Max', rounds: 1, halves: 0, games: 0, shocks: 0 }] }],
      updatedAt: 200,
    }
    const m = mergeSchockRecords(a, b, 300)
    expect(m.entries.map((e) => e.id).sort()).toEqual(['e1', 'e2', 'e3'])
    expect(m.entries.find((e) => e.id === 'e1')!.paid).toBe(true)
    expect(m.movements).toHaveLength(1)
    expect(m.past).toHaveLength(1)
    expect(m.updatedAt).toBe(300)
  })

  it('does not bring back an evening that the other device already closed', () => {
    const evening = { id: 'ev', ledger: [entry('l1')] } as unknown as SchockData['evening']
    const stale: SchockData = { ...emptyData(), evening, updatedAt: 100 }
    const closed: SchockData = { ...emptyData(), entries: [entry('l1')], past: [{ id: 'ev', date: 'x', rows: [] }], updatedAt: 200 }
    expect(mergeSchockRecords(stale, closed, 300).evening).toBeNull()
  })

  it('merges through the sync instead of letting a stale device overwrite Drive', async () => {
    const drive = fakeDrive()
    await saveSchocken({ ...emptyData(), entries: [entry('e1')], updatedAt: 1 })
    await syncStore('schocken', drive)
    await wait()
    // this device books offline ...
    await saveSchocken({ ...(await loadSchocken()), entries: [entry('e1'), entry('b')], updatedAt: Date.now() })
    await wait()
    // ... while another device (which did not know 'b') saved and synced later
    const theirs = { ...emptyData(), entries: [entry('e1'), entry('a')], updatedAt: Date.now() }
    await drive.write('schocken', serializeSyncFile('schocken', [{ id: 'main', at: Date.now(), data: theirs }]))
    const result = await syncStore('schocken', drive)
    expect(result.merged).toBe(1)
    expect((await loadSchocken()).entries.map((e) => e.id).sort()).toEqual(['a', 'b', 'e1'])
    expect(JSON.parse((await drive.read('schocken'))!).entries[0].data.entries).toHaveLength(3)
  })
})

describe('Quiz and Darts in the sync', () => {
  it('carries the quiz to another device and merges data that existed before the sync', async () => {
    const drive = fakeDrive()
    const q = (id: string) => ({ id, q: id, answers: ['a', 'b', 'c', 'd'], correct: 0 }) as never
    saveQuiz({ ...emptyQuiz(), own: [q('one')], best: { '10': 7 } })
    await wait()
    await syncStore('quiz', drive)

    // another device already has its own questions from before the sync existed (only localStorage)
    await otherDevice()
    localStorage.setItem('trainingsplaner-quiz', JSON.stringify({ ...emptyQuiz(), own: [q('two')], best: { '10': 9 } }))
    await wait()
    const result = await syncStore('quiz', drive)
    expect(result.merged).toBe(1)
    expect(loadQuiz().own.map((x) => x.id).sort()).toEqual(['one', 'two'])
    expect(loadQuiz().best['10']).toBe(9)

    // a third device only receives the merged state
    await otherDevice()
    await syncStore('quiz', drive)
    expect(loadQuiz().own).toHaveLength(2)
  })

  it('joins finished darts matches of two devices', () => {
    const m = (id: string, at: number) => ({ ...createMatch(id, ['A', 'B'], emptyDarts().settings, at, 0) })
    const a = { id: 'main', data: { ...emptyDarts(), past: [m('x', 1)] }, updatedAt: 10 }
    const b = { id: 'main', data: { ...emptyDarts(), past: [m('y', 2)] }, updatedAt: 20 }
    const merged = mergeDartsRecords(a, b, 30) as { data: { past: { id: string }[] }; updatedAt: number }
    expect(merged.data.past.map((x) => x.id)).toEqual(['y', 'x'])
    expect(merged.updatedAt).toBe(30)
  })

  it('mirrors darts into the synced store on save', async () => {
    const drive = fakeDrive()
    saveDarts({ ...emptyDarts(), lastPlayers: ['Anna'] })
    await wait()
    await syncStore('darts', drive)
    await otherDevice()
    await syncStore('darts', drive)
    expect(loadDarts().lastPlayers).toEqual(['Anna'])
  })
})
