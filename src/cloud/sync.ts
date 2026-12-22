import { mergeJournalData } from '../journal/journal'
import { mergeScoutData } from '../scouting/scout'
import { mergeTipGameData } from '../tipgame/tipMerge'
import { mergeAttendanceData, mergeHomeProgramData, mergeMatchData, mergeTeamData } from '../teams/teamMerge'
import { mergeSchockData } from '../schocken/schockMerge'
import { adoptDartsMirror, mergeDartsRecords, seedDartsMirror } from '../darts/dartsStorage'
import { adoptQuizMirror, mergeQuizRecords, seedQuizMirror } from '../quiz/quizStorage'
import { applySynced, getAll, getChangeMarks, markSyncedBase, pruneChangeMarks, SYNCED_STORES, type SyncedStore } from '../storage/db'
import { KEEP_DELETIONS_MS, localEntries, mergeEntries, parseSyncFile, serializeSyncFile } from './merge'

// Syncing the synced stores of this device with their files in Google Drive (one file per
// store). The device stays the main storage: the app works offline, a sync only merges.

/** Where the store files live (Google Drive app folder; a fake in tests). */
export interface SyncRemote {
  /** The file of a store, or null if there is none yet */
  read(store: SyncedStore): Promise<string | null>
  write(store: SyncedStore, text: string): Promise<void>
}

export interface StoreSyncResult {
  store: SyncedStore
  /** Records saved here from Drive */
  received: number
  /** Records deleted here because they were deleted elsewhere */
  removed: number
  /** The Drive file was written */
  sent: boolean
  /** Records changed on both sides since the last sync, merged instead of overwritten */
  merged: number
}

/**
 * Stores whose records are merged when both this device and Drive changed them since they last
 * agreed (e.g. an old version was still open on a second device), instead of "newest wins".
 */
const CONFLICT_MERGERS: Partial<Record<SyncedStore, (mine: unknown, theirs: unknown, now: number) => unknown | null>> = {
  tipGames: mergeTipGameData,
  journal: mergeJournalData,
  scouts: mergeScoutData,
  schocken: mergeSchockData,
  quiz: mergeQuizRecords,
  darts: mergeDartsRecords,
  teams: mergeTeamData,
  matches: mergeMatchData,
  attendance: mergeAttendanceData,
  homePrograms: mergeHomeProgramData,
}

/**
 * Quiz and Darts work on a copy in localStorage (mirrored into the synced store on every save):
 * `seed` gives data from before the sync its record, `adopt` takes a newer state from Drive back.
 */
const LOCAL_COPIES: Partial<Record<SyncedStore, { seed: () => Promise<void>; adopt: () => Promise<void> }>> = {
  quiz: { seed: seedQuizMirror, adopt: adoptQuizMirror },
  darts: { seed: seedDartsMirror, adopt: adoptDartsMirror },
}

/** Syncs one store with its Drive file. */
export async function syncStore(store: SyncedStore, remote: SyncRemote, now = Date.now()): Promise<StoreSyncResult> {
  const pruneBefore = now - KEEP_DELETIONS_MS
  const copy = LOCAL_COPIES[store]
  if (copy) await copy.seed().catch(() => {})
  let records = await getAll<{ id: string; updatedAt?: unknown }>(store)
  let marks = await getChangeMarks(store)
  const text = await remote.read(store)
  const remoteEntries = text === null ? [] : parseSyncFile(text, store)

  // Changed on both sides since the last agreement: merge, never let the older state overwrite the newer.
  let conflicts = 0
  const mergeConflict = CONFLICT_MERGERS[store]
  if (mergeConflict) {
    const mine = new Map(localEntries(records, marks).map((e) => [e.id, e]))
    const base = new Map(marks.map((m) => [m.recordId, m.base]))
    const put: { record: unknown; at: number }[] = []
    for (const theirs of remoteEntries) {
      const own = mine.get(theirs.id)
      const b = base.get(theirs.id)
      if (!own || own.deleted || theirs.deleted || b === undefined || own.at === theirs.at || own.at <= b || theirs.at <= b) continue
      const record = mergeConflict(own.data, theirs.data, now)
      // strictly newer than both versions, so the merged one also reaches the other device
      if (record) put.push({ record, at: Math.max(now, own.at + 1, theirs.at + 1) })
    }
    if (put.length > 0) {
      await applySynced(store, put, [])
      conflicts = put.length
      records = await getAll<{ id: string; updatedAt?: unknown }>(store)
      marks = await getChangeMarks(store)
    }
  }
  const result = mergeEntries(localEntries(records, marks), remoteEntries, pruneBefore)

  // Something changed here while Drive was read: leave those records alone (next sync takes them).
  const before = new Map(marks.map((m) => [m.recordId, m.at]))
  const latest = new Map((await getChangeMarks(store)).map((m) => [m.recordId, m.at]))
  const untouched = (id: string) => latest.get(id) === before.get(id)
  const put = result.putLocal.filter((e) => untouched(e.id)).map((e) => ({ record: e.data, at: e.at }))
  const remove = result.removeLocal.filter((e) => untouched(e.id)).map((e) => ({ id: e.id, at: e.at }))
  await applySynced(store, put, remove)

  if (copy && put.length + conflicts > 0) await copy.adopt().catch(() => {})
  if (result.uploadNeeded) await remote.write(store, serializeSyncFile(store, result.merged))
  // Both sides now have the same version of each record that was not touched meanwhile.
  if (mergeConflict) await markSyncedBase(store, result.merged.filter((e) => !e.deleted && untouched(e.id)).map((e) => ({ id: e.id, at: e.at })))
  await pruneChangeMarks(pruneBefore)
  return { store, received: put.length + conflicts, removed: remove.length, sent: result.uploadNeeded, merged: conflicts }
}

/** Syncs all synced stores, one after another. */
export async function syncAll(remote: SyncRemote, now = Date.now()): Promise<StoreSyncResult[]> {
  const results: StoreSyncResult[] = []
  for (const store of SYNCED_STORES) results.push(await syncStore(store, remote, now))
  return results
}
