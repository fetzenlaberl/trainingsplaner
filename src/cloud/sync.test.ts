import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applySynced, getAll, getChangeMarks, putAll, removeOne, resetDbConnection, type SyncedStore } from '../storage/db'
import { syncAll, syncStore, type SyncRemote } from './sync'

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase('trainingsplaner')
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
}

/** Drive as a plain map of files. */
function fakeDrive() {
  const files = new Map<SyncedStore, string>()
  let writes = 0
  const remote: SyncRemote = {
    read: async (store) => files.get(store) ?? null,
    write: async (store, text) => {
      writes++
      files.set(store, text)
    },
  }
  return { remote, files, writes: () => writes }
}

/** Switches to "another device": an empty database (Drive stays). */
async function otherDevice() {
  resetDbConnection()
  await deleteDatabase()
}

beforeEach(otherDevice)

const ids = async (store: SyncedStore) => (await getAll<{ id: string }>(store)).map((r) => r.id).sort()

describe('sync with Drive', () => {
  it('carries the Schocken record to another device, the newer one wins', async () => {
    const { loadSchocken, saveSchocken } = await import('../schocken/schockenDb')
    const { emptyData } = await import('../schocken/bank')
    const drive = fakeDrive()
    await saveSchocken({ ...emptyData(), penalties: { ...emptyData().penalties }, updatedAt: 100 })
    await syncStore('schocken', drive.remote)

    await otherDevice()
    expect((await syncStore('schocken', drive.remote)).received).toBe(1)
    expect((await loadSchocken()).updatedAt).toBe(100)
    // changed here later: this one goes to Drive
    await new Promise((r) => setTimeout(r, 5))
    await saveSchocken({ ...(await loadSchocken()), updatedAt: 200 })
    expect((await syncStore('schocken', drive.remote)).sent).toBe(true)

    await otherDevice()
    await syncStore('schocken', drive.remote)
    expect((await loadSchocken()).updatedAt).toBe(200)
  })

  it('keeps a record saved again after an older deletion elsewhere', async () => {
    const drive = fakeDrive()
    await putAll('sessions', [{ id: 's1', updatedAt: 1 }])
    await removeOne('sessions', 's1')
    await syncStore('sessions', drive.remote)
    await otherDevice()
    await new Promise((r) => setTimeout(r, 5))
    await putAll('sessions', [{ id: 's1', updatedAt: 2 }])
    await syncStore('sessions', drive.remote)
    expect(await ids('sessions')).toEqual(['s1'])
    expect(await drive.remote.read('sessions')).not.toContain('"deleted":true')
  })

  it('brings records and deletions from one device to another', async () => {
    const drive = fakeDrive()
    await putAll('sessions', [{ id: 's1', updatedAt: 1 }, { id: 's2', updatedAt: 1 }])
    await syncStore('sessions', drive.remote)

    await otherDevice()
    expect((await syncStore('sessions', drive.remote)).received).toBe(2)
    expect(await ids('sessions')).toEqual(['s1', 's2'])
    // the deletion must be later than the received copy (on fast machines both fall in one millisecond)
    await new Promise((r) => setTimeout(r, 5))
    await removeOne('sessions', 's1')
    await syncStore('sessions', drive.remote)

    // A device that still has the old s1 from an earlier sync: it goes away there too.
    await otherDevice()
    const old = (await drive.remote.read('sessions'))!
    expect(old).toContain('"deleted":true')
    await applySynced('sessions', [{ record: { id: 's1', updatedAt: 1 }, at: 1 }], [])
    const result = await syncStore('sessions', drive.remote)
    expect(await ids('sessions')).toEqual(['s2'])
    expect(result.removed).toBe(1)
  })

  it('counts a deletion as later than the record even if the clock stands still', async () => {
    const drive = fakeDrive()
    await putAll('sessions', [{ id: 's1', updatedAt: 1 }])
    await syncStore('sessions', drive.remote)
    await otherDevice()
    await syncStore('sessions', drive.remote)
    // same millisecond as the received copy (or a clock set back): the deletion must still win
    vi.spyOn(Date, 'now').mockReturnValue(1)
    try {
      await removeOne('sessions', 's1')
    } finally {
      vi.restoreAllMocks()
    }
    await syncStore('sessions', drive.remote)
    expect(await drive.remote.read('sessions')).toContain('"deleted":true')
  })

  it('syncs squad, match reports and attendance too', async () => {
    const drive = fakeDrive()
    await putAll('teams', [{ id: 't' }])
    await putAll('attendance', [{ id: 'j' }])
    await putAll('matches', [{ id: 'm' }])
    await syncAll(drive.remote)
    expect([...drive.files.keys()].sort()).toEqual(['attendance', 'matches', 'teams'])
  })

  it('does not write Drive when nothing changed', async () => {
    const drive = fakeDrive()
    await putAll('designs', [{ id: 'd', updatedAt: 3 }])
    await syncStore('designs', drive.remote)
    const after = drive.writes()
    await syncStore('designs', drive.remote)
    expect(drive.writes()).toBe(after)
  })

  it('remembers the change time of received records, so they are not sent back', async () => {
    const drive = fakeDrive()
    await putAll('days', [{ id: '2026-12-08', intensity: 3 }])
    await syncStore('days', drive.remote)
    await otherDevice()
    await syncStore('days', drive.remote)
    expect((await getChangeMarks('days')).map((m) => m.recordId)).toEqual(['2026-12-08'])
    const writes = drive.writes()
    expect((await syncStore('days', drive.remote)).sent).toBe(false)
    expect(drive.writes()).toBe(writes)
  })
})

describe('same tip game changed on two devices', () => {
  it('merges instead of letting the stale device overwrite the newer state', async () => {
    const { createTipGame, withMatch } = await import('../tipgame/tipGame')
    const { listTipGames, putTipGames } = await import('../tipgame/tipGameDb')
    const drive = fakeDrive()
    const day = { id: 'd1', name: '1. Spieltag', matches: [{ id: 'm1', home: 'a', away: 'b', date: '', time: '', result: null }] }
    const teams = [{ id: 'a', name: 'A', short: 'A', color: '#dc2626' }, { id: 'b', name: 'B', short: 'B', color: '#2563eb' }]
    const base = { ...createTipGame('g1', 1000), teams, days: [day] }

    // device A creates and syncs, device B gets it
    await putTipGames([base])
    await syncStore('tipGames', drive.remote, 2000)
    await otherDevice()
    await syncStore('tipGames', drive.remote, 3000)
    await new Promise((r) => setTimeout(r, 5))

    // device A enters the result meanwhile (written to Drive directly)
    const { serializeSyncFile } = await import('./merge')
    const fromA = withMatch(base, 'd1', 'm1', { result: { home: 2, away: 1 } }, Date.now())
    drive.files.set('tipGames', serializeSyncFile('tipGames', [{ id: 'g1', at: Date.now(), data: fromA }]))
    await new Promise((r) => setTimeout(r, 5))

    // device B still has the old state and adds a player later (newer than A's result)
    await putTipGames([{ ...(await listTipGames())[0], players: [{ id: 'p1', name: 'Anna' }], updatedAt: Date.now() }])
    const r = await syncStore('tipGames', drive.remote)
    expect(r.merged).toBe(1)
    const game = (await listTipGames())[0]
    expect(game.days[0].matches[0].result).toEqual({ home: 2, away: 1 })
    expect(game.players.map((p) => p.name)).toEqual(['Anna'])

    // Drive has the merged state too
    await otherDevice()
    await syncStore('tipGames', drive.remote)
    const again = (await listTipGames())[0]
    expect(again.days[0].matches[0].result).toEqual({ home: 2, away: 1 })
    expect(again.players).toHaveLength(1)
  })

  it('without changes on both sides nothing is merged', async () => {
    const { createTipGame } = await import('../tipgame/tipGame')
    const { putTipGames } = await import('../tipgame/tipGameDb')
    const drive = fakeDrive()
    await putTipGames([createTipGame('g2', 1000)])
    expect((await syncStore('tipGames', drive.remote)).merged).toBe(0)
    await new Promise((r) => setTimeout(r, 5))
    await putTipGames([{ ...createTipGame('g2', 1000), name: 'Neu', updatedAt: 2000 }])
    const r = await syncStore('tipGames', drive.remote)
    expect(r.merged).toBe(0)
    expect(r.sent).toBe(true)
  })
})

describe('journal and players in focus', () => {
  const wait = () => new Promise((r) => setTimeout(r, 5))

  it('merges a journal entry edited on two devices without losing text', async () => {
    const { createJournalEntry, editJournalEntry, JOURNAL_MERGE_MARK } = await import('../journal/journal')
    const { listJournal, putJournalEntry } = await import('../journal/journalDb')
    const drive = fakeDrive()
    const entry = createJournalEntry(1000, { title: 'Idee', text: 'Anfang', tags: ['Idee'] })
    await putJournalEntry(entry)
    await syncStore('journal', drive.remote)
    await otherDevice()
    await syncStore('journal', drive.remote)
    expect((await listJournal())[0].text).toBe('Anfang')
    await wait()

    // device A (Drive) edits, then device B edits the old state later
    const { serializeSyncFile } = await import('./merge')
    const fromA = editJournalEntry(entry, { text: 'Anfang\nvon A', tags: ['Idee', 'Taktik'] }, Date.now())
    drive.files.set('journal', serializeSyncFile('journal', [{ id: entry.id, at: Date.now(), data: fromA }]))
    await wait()
    await putJournalEntry(editJournalEntry((await listJournal())[0], { text: 'Anfang\nvon B' }, Date.now()))
    const r = await syncStore('journal', drive.remote)
    expect(r.merged).toBe(1)
    const merged = (await listJournal())[0]
    expect(merged.text).toContain('von B')
    expect(merged.text).toContain('von A')
    expect(merged.text).toContain(JOURNAL_MERGE_MARK)
    expect(merged.tags.sort()).toEqual(['Idee', 'Taktik'])
  })

  it('merges a player in focus: reports of both devices stay', async () => {
    const { createScout, createReport } = await import('../scouting/scout')
    const { listScouts, putScouts } = await import('../scouting/scoutDb')
    const drive = fakeDrive()
    const base = { ...createScout('s1', 1000), name: 'Max' }
    await putScouts([base])
    await syncStore('scouts', drive.remote)
    await otherDevice()
    await syncStore('scouts', drive.remote)
    await wait()

    const { serializeSyncFile } = await import('./merge')
    const fromA = { ...base, reports: [createReport('rA', '2026-12-01', null)], updatedAt: Date.now() }
    drive.files.set('scouts', serializeSyncFile('scouts', [{ id: 's1', at: Date.now(), data: fromA }]))
    await wait()
    await putScouts([{ ...(await listScouts())[0], reports: [createReport('rB', '2026-12-02', null)], club: 'FC B', updatedAt: Date.now() }])
    const r = await syncStore('scouts', drive.remote)
    expect(r.merged).toBe(1)
    const player = (await listScouts())[0]
    expect((player.reports ?? []).map((x) => x.id).sort()).toEqual(['rA', 'rB'])
    expect(player.club).toBe('FC B')
  })
})
