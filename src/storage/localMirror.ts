import { applySynced, getAll, putAll } from './db'

// Quiz and Darts keep their working copy in localStorage (the views read it synchronously). To get
// them into the Google Drive sync, every save is mirrored into one IndexedDB record (id `main`), and
// after a sync a newer record from another device is copied back into localStorage.

export type MirrorStore = 'quiz' | 'darts'

export interface MirrorRecord {
  id: 'main'
  data: unknown
  updatedAt: number
}

/** Mirrors a saved working copy (fire and forget: the localStorage copy is the one that counts). */
export function mirrorSave(store: MirrorStore, data: unknown): void {
  try {
    void putAll(store, [{ id: 'main', data, updatedAt: Date.now() } satisfies MirrorRecord]).catch(() => {})
  } catch {
    // no IndexedDB: the device just stays without sync
  }
}

/**
 * Data that exists only in localStorage (saved before the sync existed) gets its mirror record. It
 * counts as changed here but never agreed with Drive, so a sync merges it with what Drive has instead
 * of overwriting it.
 */
export async function seedMirror(store: MirrorStore, data: unknown): Promise<void> {
  if ((await getAll(store)).length > 0) return
  const record: MirrorRecord = { id: 'main', data, updatedAt: Date.now() }
  await applySynced(store, [{ record, at: 1 }], [])
  await putAll(store, [record])
}

/** The mirrored data (what the last save or sync left there), if any. */
export async function readMirror(store: MirrorStore): Promise<unknown | undefined> {
  const all = await getAll<MirrorRecord>(store)
  return all[0]?.data
}

export const recordTime = (v: unknown): number => {
  const t = (v as { updatedAt?: unknown } | null)?.updatedAt
  return typeof t === 'number' && Number.isFinite(t) ? t : 0
}
