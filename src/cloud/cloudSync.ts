import { create } from 'zustand'
import { onSyncedChange } from '../storage/db'
import { driveRemote } from './driveRemote'
import { AuthError, forgetToken, loadGoogleScript, requestToken, revokeAccess, validToken } from './googleAuth'
import { syncAll, type SyncRemote } from './sync'

// Runs the Google Drive sync: on start, a few seconds after a change, when the app comes back
// to the front, and on "Jetzt abgleichen". Views reload their lists when `revision` grows.

/** off: not connected · idle: all synced · syncing · login: needs a tap to sign in again · error */
export type CloudStatus = 'off' | 'idle' | 'syncing' | 'login' | 'error'

export interface CloudState {
  status: CloudStatus
  /** Last successful sync (milliseconds since 1970) */
  lastSync: number | null
  /** Error text for the error and login states */
  message: string | null
  /** Grows whenever a sync saved or deleted something here */
  revision: number
  /** The last sync merged records changed on two devices (shown next to the status) */
  mergedCount?: number
}

const CONNECTED_KEY = 'trainingsplaner-drive'
const CHANGE_DELAY_MS = 3000

function loadConnected(): { lastSync: number | null } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CONNECTED_KEY) ?? 'null') as { lastSync?: unknown } | null
    return saved ? { lastSync: typeof saved.lastSync === 'number' ? saved.lastSync : null } : null
  } catch {
    return null
  }
}

function saveConnected(lastSync: number | null): void {
  localStorage.setItem(CONNECTED_KEY, JSON.stringify({ lastSync }))
}

const initial = loadConnected()
export const useCloudSync = create<CloudState>(() => ({
  status: initial ? 'idle' : 'off',
  lastSync: initial?.lastSync ?? null,
  message: null,
  revision: 0,
}))

/** Short German status line, e.g. "✓ abgeglichen um 14:05". */
export function cloudStatusText(state: Pick<CloudState, 'status' | 'lastSync' | 'message' | 'mergedCount'>, now = Date.now()): string {
  const text = baseStatusText(state, now)
  const n = state.mergedCount ?? 0
  if (state.status !== 'idle' || n === 0) return text
  return `${text} – ${n === 1 ? '1 Eintrag war auf zwei Geräten geändert und wurde zusammengeführt' : `${n} Einträge waren auf zwei Geräten geändert und wurden zusammengeführt`}`
}

function baseStatusText(state: Pick<CloudState, 'status' | 'lastSync' | 'message'>, now: number): string {
  switch (state.status) {
    case 'off':
      return 'Nicht verbunden'
    case 'syncing':
      return 'Gleiche ab …'
    case 'login':
      return state.message ?? 'Antippen, um dich wieder bei Google anzumelden'
    case 'error':
      return state.message ?? 'Abgleich fehlgeschlagen'
    case 'idle': {
      if (state.lastSync === null) return 'Verbunden, noch nicht abgeglichen'
      const at = new Date(state.lastSync)
      const time = at.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })
      const sameDay = new Date(now).toDateString() === at.toDateString()
      return sameDay
        ? `✓ abgeglichen um ${time}`
        : `✓ abgeglichen am ${at.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' })} um ${time}`
    }
  }
}

let running: Promise<void> | null = null
let again = false

type Remote = SyncRemote & { removeAll(): Promise<number> }
/** For tests: the Drive remote (default: real Google Drive with the saved token). */
let makeRemote: (token: string) => Remote = (token) => driveRemote(token)
export function setRemoteFactory(factory: (token: string) => Remote): void {
  makeRemote = factory
}

/** One sync run (or one more after the current run, if a run is going on). */
export function runSync(): Promise<void> {
  if (useCloudSync.getState().status === 'off') return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await syncOnce()
    } while (again && useCloudSync.getState().status === 'idle')
  })().finally(() => {
    running = null
  })
  return running
}

async function syncOnce(): Promise<void> {
  const token = validToken()
  if (!token) {
    useCloudSync.setState({ status: 'login', message: null })
    return
  }
  useCloudSync.setState({ status: 'syncing', message: null })
  try {
    const results = await syncAll(makeRemote(token.token))
    const changed = results.some((r) => r.received > 0 || r.removed > 0)
    const mergedCount = results.reduce((sum, r) => sum + r.merged, 0)
    const revision = useCloudSync.getState().revision + (changed ? 1 : 0)
    // Disconnected while the run was going on: only the reload of the views is kept.
    if (useCloudSync.getState().status === 'off') {
      useCloudSync.setState({ revision })
      return
    }
    const lastSync = Date.now()
    saveConnected(lastSync)
    useCloudSync.setState({ status: 'idle', lastSync, revision, mergedCount })
  } catch (err) {
    console.error('Drive sync failed', err)
    if (useCloudSync.getState().status === 'off') return
    if (err instanceof AuthError) {
      forgetToken()
      useCloudSync.setState({ status: 'login', message: null })
    } else {
      useCloudSync.setState({ status: 'error', message: err instanceof Error ? err.message : 'Abgleich fehlgeschlagen' })
    }
  }
}

/** Connects Google Drive (after a tap: opens Google's sign-in) and syncs. */
export async function connectDrive(): Promise<void> {
  try {
    await requestToken(true)
  } catch (err) {
    useCloudSync.setState({ message: err instanceof Error ? err.message : null })
    throw err
  }
  saveConnected(useCloudSync.getState().lastSync)
  useCloudSync.setState({ status: 'idle', message: null })
  await runSync()
}

/** "Jetzt abgleichen" (after a tap): signs in again if the hour is over, then syncs. */
export async function syncNow(): Promise<void> {
  if (useCloudSync.getState().status === 'off') return
  if (!validToken()) {
    try {
      await requestToken()
    } catch (err) {
      useCloudSync.setState({ status: 'login', message: err instanceof Error ? err.message : null })
      return
    }
  }
  await runSync()
}

/** What is stored where; shown before connecting. */
export const CLOUD_NOTICE =
  'Bibliothek, Einheiten, Wochenplan, Saisonplanung, Designs, eigene Rasen, Hefte, Seitenvorlagen, Tippspiele, Schocken (Abende und Kasse), Journal, „Im Fokus“ (auch Fotos), Quiz und Darts, Mannschaften mit Kader, Spielberichten, Anwesenheit und Heimprogrammen werden zusätzlich in einem versteckten App-Ordner ' +
  'deines eigenen Google Drive gespeichert. Nur diese App sieht den Ordner, sie sieht keine anderen Dateien. ' +
  'Es gibt keinen eigenen Server; ' +
  'für die Daten in Drive gelten die Regeln von Google.'

/** Stops syncing on this device. The data here and in Drive stay; Google's access is withdrawn. */
export function disconnectDrive(): void {
  clearTimeout(timer)
  revokeAccess()
  localStorage.removeItem(CONNECTED_KEY)
  useCloudSync.setState({ status: 'off', lastSync: null, message: null })
}

/**
 * Deletes the app's files in Google Drive and disconnects (after a tap; signs in again if needed).
 * `confirm` asks the user once the sign-in is there. The data on this device stay.
 */
export async function deleteDriveData(confirm: () => boolean): Promise<boolean> {
  let token = validToken()
  try {
    token ??= await requestToken()
  } catch (err) {
    useCloudSync.setState({ message: err instanceof Error ? err.message : null })
    return false
  }
  if (!confirm()) return false
  await running
  useCloudSync.setState({ status: 'syncing', message: null })
  try {
    await makeRemote(token.token).removeAll()
  } catch (err) {
    if (err instanceof AuthError) forgetToken()
    useCloudSync.setState({ status: 'error', message: err instanceof Error ? err.message : 'Löschen fehlgeschlagen' })
    return false
  }
  disconnectDrive()
  return true
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Starts the automatic sync (once, at app start). */
export function startCloudSync(): () => void {
  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void runSync(), CHANGE_DELAY_MS)
  }
  const stopChanges = onSyncedChange(later)
  const onVisible = () => {
    if (document.visibilityState === 'visible' && validToken()) void runSync()
  }
  const onOnline = () => {
    if (validToken()) void runSync()
  }
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onOnline)
  if (useCloudSync.getState().status !== 'off') {
    // Load Google's script now, so a later tap can open the sign-in window straight away.
    void loadGoogleScript().catch(() => undefined)
    void runSync()
  }
  return () => {
    clearTimeout(timer)
    stopChanges()
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', onOnline)
  }
}

/** Reload trigger for views that show synced data. */
export const useCloudRevision = () => useCloudSync((s) => s.revision)
