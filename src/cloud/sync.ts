import { applySynced, getAll, getChangeMarks, pruneChangeMarks, SYNCED_STORES, type SyncedStore } from '../storage/db'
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
}

/** Syncs one store with its Drive file. */
export async function syncStore(store: SyncedStore, remote: SyncRemote, now = Date.now()): Promise<StoreSyncResult> {
  const pruneBefore = now - KEEP_DELETIONS_MS
  const records = await getAll<{ id: string; updatedAt?: unknown }>(store)
  const marks = await getChangeMarks(store)
  const text = await remote.read(store)
  const remoteEntries = text === null ? [] : parseSyncFile(text, store)
  const result = mergeEntries(localEntries(records, marks), remoteEntries, pruneBefore)

  // Something changed here while Drive was read: leave those records alone (next sync takes them).
  const before = new Map(marks.map((m) => [m.recordId, m.at]))
  const latest = new Map((await getChangeMarks(store)).map((m) => [m.recordId, m.at]))
  const untouched = (id: string) => latest.get(id) === before.get(id)
  const put = result.putLocal.filter((e) => untouched(e.id)).map((e) => ({ record: e.data, at: e.at }))
  const remove = result.removeLocal.filter((e) => untouched(e.id)).map((e) => ({ id: e.id, at: e.at }))
  await applySynced(store, put, remove)

  if (result.uploadNeeded) await remote.write(store, serializeSyncFile(store, result.merged))
  await pruneChangeMarks(pruneBefore)
  return { store, received: put.length, removed: remove.length, sent: result.uploadNeeded }
}

/** Syncs all synced stores, one after another. */
export async function syncAll(remote: SyncRemote, now = Date.now()): Promise<StoreSyncResult[]> {
  const results: StoreSyncResult[] = []
  for (const store of SYNCED_STORES) results.push(await syncStore(store, remote, now))
  return results
}
