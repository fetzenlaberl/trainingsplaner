const DB_NAME = 'trainingsplaner'
// Version 1: drills. Version 2: sessions. Version 3: teams. Version 4: day intensities. Version 5: match reports.
// Version 6: journal. Version 7: design templates. Version 8: notebooks of the drawing board.
// Version 9: change log of the stores that are synced with Google Drive ('changes').
// Version 10: own page templates of the drawing board. Version 11: week foci of the season planning.
// Version 12: training attendance (stays on the device). Version 13: home programmes (stay on the device).
// Version 14: drill series (synced). Version 15: tip games (stay on the device).
// Version 16: players in focus (scouting, stay on the device). Version 17: leagues of the tip game (stay on the device). Version 18: Schocken (stays on the device).
// Version 19: Quiz and Darts mirror (synced; the working copy stays in localStorage).
// (Teams, match reports, attendance and home programmes are synced too since 2026-12; no new version needed.)
// Version 20: own turfs saved by name (synced).
const DB_VERSION = 20

export type StoreName = 'drills' | 'sessions' | 'teams' | 'days' | 'matches' | 'journal' | 'designs' | 'notebooks' | 'pageTemplates' | 'weeks' | 'attendance' | 'homePrograms' | 'series' | 'tipGames' | 'scouts' | 'tipLeagues' | 'schocken' | 'quiz' | 'darts' | 'turfs'
const STORES: StoreName[] = ['drills', 'sessions', 'teams', 'days', 'matches', 'journal', 'designs', 'notebooks', 'pageTemplates', 'weeks', 'attendance', 'homePrograms', 'series', 'tipGames', 'scouts', 'tipLeagues', 'schocken', 'quiz', 'darts', 'turfs']

/** Stores synced with Google Drive (tip games and their leagues since the online tip game; journal and players in focus too; since the squad sync also squads, match reports, attendance and home programmes). */
export type SyncedStore = 'drills' | 'sessions' | 'days' | 'designs' | 'notebooks' | 'pageTemplates' | 'weeks' | 'series' | 'tipGames' | 'tipLeagues' | 'schocken' | 'journal' | 'scouts' | 'quiz' | 'darts' | 'teams' | 'matches' | 'attendance' | 'homePrograms' | 'turfs'
export const SYNCED_STORES: SyncedStore[] = ['drills', 'sessions', 'days', 'designs', 'notebooks', 'pageTemplates', 'weeks', 'series', 'tipGames', 'tipLeagues', 'schocken', 'journal', 'scouts', 'quiz', 'darts', 'teams', 'matches', 'attendance', 'homePrograms', 'turfs']
export const isSynced = (store: StoreName): store is SyncedStore => (SYNCED_STORES as StoreName[]).includes(store)

/** When a record of a synced store was last saved or deleted on this device (key `store:id`). */
export interface ChangeMark {
  id: string
  store: SyncedStore
  recordId: string
  /** Milliseconds since 1970 */
  at: number
  /** The record was deleted */
  deleted?: true
  /** Change time (`at`) of the version this device and Drive last agreed on (to see changes on both sides) */
  base?: number
}
const CHANGES = 'changes'
const markKey = (store: SyncedStore, id: string) => `${store}:${id}`

type Listener = (store: SyncedStore) => void
const listeners = new Set<Listener>()

/** Called after a synced store changed on this device (not for changes the sync itself writes). */
export function onSyncedChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// An older version of the app still open in another window keeps the database from being updated.
// Until it is closed nothing saved can be read here, so the app has to say so.
let blocked = false
const blockedListeners = new Set<() => void>()
export const isDbBlocked = () => blocked
export function onDbBlocked(listener: () => void): () => void {
  blockedListeners.add(listener)
  return () => blockedListeners.delete(listener)
}
function setBlocked(value: boolean) {
  if (blocked === value) return
  blocked = value
  for (const l of blockedListeners) l()
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const name of [...STORES, CHANGES]) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onblocked = () => setBlocked(true)
    request.onsuccess = () => {
      setBlocked(false)
      resolve(request.result)
    }
    request.onerror = () => reject(request.error)
  }).catch((err) => {
    dbPromise = null
    throw err
  })
  return dbPromise
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStore<T>(
  storeName: StoreName | typeof CHANGES,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDb()
  const tx = db.transaction(storeName, mode)
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
  const request = action(tx.objectStore(storeName))
  const result = request ? await promisify(request) : undefined
  await done
  return result
}

/** Writes to a store and, for synced stores, its change marks in one transaction. */
async function writeWithMarks(store: StoreName, write: (records: IDBObjectStore) => void, marks: ChangeMark[]): Promise<void> {
  const db = await openDb()
  const names = marks.length > 0 ? [store, CHANGES] : [store]
  const tx = db.transaction(names, 'readwrite')
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
  write(tx.objectStore(store))
  if (marks.length > 0) {
    const changes = tx.objectStore(CHANGES)
    for (const mark of marks) changes.put(mark)
  }
  await done
}

export async function getAll<T>(storeName: StoreName): Promise<T[]> {
  return (await withStore<T[]>(storeName, 'readonly', (store) => store.getAll())) ?? []
}

export function getOne<T>(storeName: StoreName, id: string): Promise<T | undefined> {
  return withStore<T>(storeName, 'readonly', (store) => store.get(id))
}

/** A change must count as later than the version it replaces, even within the same millisecond or after a clock step back. */
function laterThan(now: number, old: ChangeMark | undefined): number {
  return old ? Math.max(now, old.at + 1) : now
}

export async function putAll(storeName: StoreName, values: unknown[]): Promise<void> {
  const at = Date.now()
  const marks: ChangeMark[] = isSynced(storeName)
    ? await Promise.all(
        values.map(async (v) => {
          const recordId = String((v as { id: unknown }).id)
          const old = await withStore<ChangeMark>(CHANGES, 'readonly', (s) => s.get(markKey(storeName, recordId)))
          return { id: markKey(storeName, recordId), store: storeName, recordId, at: laterThan(at, old), ...(old?.base !== undefined ? { base: old.base } : {}) }
        }),
      )
    : []
  await writeWithMarks(storeName, (store) => {
    for (const value of values) store.put(value)
  }, marks)
  if (isSynced(storeName) && values.length > 0) for (const l of listeners) l(storeName)
}

export async function removeOne(storeName: StoreName, id: string): Promise<void> {
  const old = isSynced(storeName) ? await withStore<ChangeMark>(CHANGES, 'readonly', (s) => s.get(markKey(storeName, id))) : undefined
  const marks: ChangeMark[] = isSynced(storeName) ? [{ id: markKey(storeName, id), store: storeName, recordId: id, at: laterThan(Date.now(), old), deleted: true }] : []
  await writeWithMarks(storeName, (store) => store.delete(id), marks)
  if (isSynced(storeName)) for (const l of listeners) l(storeName)
}

/** Change marks of a synced store. */
export async function getChangeMarks(store: SyncedStore): Promise<ChangeMark[]> {
  const all = (await withStore<ChangeMark[]>(CHANGES, 'readonly', (s) => s.getAll())) ?? []
  return all.filter((m) => m.store === store)
}

/**
 * Applies the result of a sync: records to save and ids to delete, with the change times they
 * had elsewhere (so the next sync sees them as known); listeners are not called.
 */
export async function applySynced(store: SyncedStore, put: { record: unknown; at: number }[], remove: { id: string; at: number }[]): Promise<void> {
  const marks: ChangeMark[] = [
    ...put.map(({ record, at }) => {
      const recordId = String((record as { id: unknown }).id)
      return { id: markKey(store, recordId), store, recordId, at, base: at }
    }),
    ...remove.map(({ id, at }) => ({ id: markKey(store, id), store, recordId: id, at, deleted: true as const })),
  ]
  if (marks.length === 0) return
  await writeWithMarks(store, (records) => {
    for (const { record } of put) records.put(record)
    for (const { id } of remove) records.delete(id)
  }, marks)
}

/**
 * Notes that these versions (id and change time) are now the same here and in Drive. A record
 * changed here in the meantime keeps its old note.
 */
export async function markSyncedBase(store: SyncedStore, items: { id: string; at: number }[]): Promise<void> {
  if (items.length === 0) return
  await withStore(CHANGES, 'readwrite', (s) => {
    for (const { id, at } of items) {
      const key = markKey(store, id)
      const req = s.get(key)
      req.onsuccess = () => {
        const old = req.result as ChangeMark | undefined
        if (!old) s.put({ id: key, store, recordId: id, at, base: at })
        else if (old.at === at && !old.deleted) s.put({ ...old, base: at })
      }
    }
  })
}

/** Forgets change marks of deleted records older than this time (they no longer need to travel). */
export async function pruneChangeMarks(before: number): Promise<void> {
  const all = (await withStore<ChangeMark[]>(CHANGES, 'readonly', (s) => s.getAll())) ?? []
  const old = all.filter((m) => m.deleted && m.at < before)
  if (old.length === 0) return
  await withStore(CHANGES, 'readwrite', (s) => {
    for (const m of old) s.delete(m.id)
  })
}

/** For tests: closes and forgets the connection. */
export function resetDbConnection(): void {
  void dbPromise?.then((db) => db.close())
  dbPromise = null
}
