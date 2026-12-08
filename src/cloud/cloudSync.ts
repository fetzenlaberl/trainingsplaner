import { create } from 'zustand'
import { onSyncedChange } from '../storage/db'
import { driveRemote } from './driveRemote'
import { AuthError, forgetToken, loadGoogleScript, requestToken, validToken } from './googleAuth'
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
export function cloudStatusText(state: Pick<CloudState, 'status' | 'lastSync' | 'message'>, now = Date.now()): string {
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

/** For tests: the Drive remote (default: real Google Drive with the saved token). */
let makeRemote: (token: string) => SyncRemote = (token) => driveRemote(token)
export function setRemoteFactory(factory: (token: string) => SyncRemote): void {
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
    const lastSync = Date.now()
    saveConnected(lastSync)
    useCloudSync.setState((s) => ({ status: 'idle', lastSync, revision: changed ? s.revision + 1 : s.revision }))
  } catch (err) {
    console.error('Drive sync failed', err)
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
