import type { ChangeMark, SyncedStore } from '../storage/db'

// Merging one store of this device with its file in Google Drive. Every record travels with
// the time it was last saved or deleted (`at`); for each id the newest version wins, a
// deletion included. Equal times keep what this device has (nothing to do then).

export const SYNC_FORMAT = 'trainingsplaner-sync'
export const SYNC_VERSION = 1
/** Deletions are kept this long so other devices learn about them, then forgotten. */
export const KEEP_DELETIONS_MS = 365 * 24 * 60 * 60 * 1000

/** One record (or deletion) of a store, as it travels between devices. */
export interface SyncEntry {
  id: string
  /** When it was last saved or deleted (milliseconds since 1970) */
  at: number
  deleted?: true
  /** The record itself (missing for deletions) */
  data?: unknown
}

/** The entries of this device: its records and deletions, with their change times. */
export function localEntries(records: { id: string; updatedAt?: unknown }[], marks: ChangeMark[]): SyncEntry[] {
  const markOf = new Map(marks.map((m) => [m.recordId, m]))
  const entries: SyncEntry[] = records.map((record) => {
    const mark = markOf.get(record.id)
    // Records saved before syncing existed have no mark yet: their own time counts.
    const at = mark && !mark.deleted ? mark.at : typeof record.updatedAt === 'number' ? record.updatedAt : 0
    return { id: record.id, at, data: record }
  })
  const present = new Set(records.map((r) => r.id))
  for (const mark of marks) if (mark.deleted && !present.has(mark.recordId)) entries.push({ id: mark.recordId, at: mark.at, deleted: true })
  return entries
}

export interface MergeResult {
  /** All entries after merging (to write to Drive) */
  merged: SyncEntry[]
  /** Records from Drive to save on this device */
  putLocal: SyncEntry[]
  /** Records to delete on this device (deleted elsewhere later than changed here) */
  removeLocal: SyncEntry[]
  /** Drive does not have the merged state yet */
  uploadNeeded: boolean
}

const newer = (a: SyncEntry, b: SyncEntry) => a.at > b.at || (a.at === b.at && !!b.deleted && !a.deleted)

/** Merges this device's entries with those in Drive. Deletions older than `pruneBefore` are dropped. */
export function mergeEntries(local: SyncEntry[], remote: SyncEntry[], pruneBefore = 0): MergeResult {
  const localById = new Map(local.map((e) => [e.id, e]))
  const remoteById = new Map(remote.map((e) => [e.id, e]))
  const merged: SyncEntry[] = []
  const putLocal: SyncEntry[] = []
  const removeLocal: SyncEntry[] = []
  let uploadNeeded = false
  for (const id of new Set([...localById.keys(), ...remoteById.keys()])) {
    const mine = localById.get(id)
    const theirs = remoteById.get(id)
    const winner = !mine ? theirs! : !theirs ? mine : newer(theirs, mine) ? theirs : mine
    if (winner === theirs && theirs !== mine) {
      if (!theirs.deleted) putLocal.push(theirs)
      else if (mine && !mine.deleted) removeLocal.push(theirs)
    }
    const dropped = winner.deleted && winner.at < pruneBefore
    if (!dropped) merged.push(winner)
    if (dropped ? !!theirs : !theirs || theirs.at !== winner.at || !!theirs.deleted !== !!winner.deleted) uploadNeeded = true
  }
  return { merged, putLocal, removeLocal, uploadNeeded }
}

/** The Drive file of a store. */
export function serializeSyncFile(store: SyncedStore, entries: SyncEntry[]): string {
  return JSON.stringify({ format: SYNC_FORMAT, version: SYNC_VERSION, store, entries })
}

export class SyncFileError extends Error {}

/** Reads a Drive file; broken entries are skipped, a wrong file throws. */
export function parseSyncFile(text: string, store: SyncedStore): SyncEntry[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new SyncFileError('Die Abgleich-Datei ist beschädigt.')
  }
  const d = data as Record<string, unknown>
  if (typeof data !== 'object' || data === null || d.format !== SYNC_FORMAT || d.store !== store || !Array.isArray(d.entries)) {
    throw new SyncFileError('Die Abgleich-Datei passt nicht zu dieser App.')
  }
  if (typeof d.version !== 'number' || d.version > SYNC_VERSION) {
    throw new SyncFileError('Die Abgleich-Datei stammt aus einer neueren Version der App. Bitte die App neu laden.')
  }
  const entries: SyncEntry[] = []
  for (const value of d.entries as unknown[]) {
    if (typeof value !== 'object' || value === null) continue
    const e = value as Record<string, unknown>
    if (typeof e.id !== 'string' || typeof e.at !== 'number' || !Number.isFinite(e.at)) continue
    if (e.deleted === true) entries.push({ id: e.id, at: e.at, deleted: true })
    else if (typeof e.data === 'object' && e.data !== null && (e.data as { id?: unknown }).id === e.id) entries.push({ id: e.id, at: e.at, data: e.data })
  }
  return entries
}
