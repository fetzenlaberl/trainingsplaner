import 'fake-indexeddb/auto'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SyncedStore } from '../storage/db'
import type { SyncRemote } from './sync'

// localStorage is not there in the test environment: a small map stands in.
const storage = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => void storage.set(k, v),
  removeItem: (k: string) => void storage.delete(k),
})

type CloudModule = typeof import('./cloudSync')
let cloud: CloudModule
let db: typeof import('../storage/db')
const files = new Map<SyncedStore, string>()
const remote: SyncRemote = {
  read: async (store) => files.get(store) ?? null,
  write: async (store, text) => void files.set(store, text),
}

beforeAll(async () => {
  cloud = await import('./cloudSync')
  db = await import('../storage/db')
  cloud.setRemoteFactory(() => remote)
})

beforeEach(() => {
  storage.clear()
  files.clear()
  cloud.useCloudSync.setState({ status: 'idle', lastSync: null, message: null, revision: 0 })
})

const signIn = () =>
  localStorage.setItem('trainingsplaner-drive-token', JSON.stringify({ token: 't', expires: Date.now() + 3_600_000 }))

describe('cloud sync status', () => {
  it('describes each state in German', () => {
    const now = new Date(2026, 11, 8, 15, 0).getTime()
    const text = (status: 'off' | 'idle' | 'syncing' | 'login' | 'error', lastSync: number | null = null, message: string | null = null) =>
      cloud.cloudStatusText({ status, lastSync, message }, now)
    expect(text('off')).toBe('Nicht verbunden')
    expect(text('idle')).toMatch(/noch nicht abgeglichen/)
    expect(text('idle', new Date(2026, 11, 8, 14, 5).getTime())).toBe('✓ abgeglichen um 14:05')
    expect(text('idle', new Date(2026, 11, 6, 9, 30).getTime())).toMatch(/^✓ abgeglichen am 6\.12\.? um 09:30$/)
    expect(text('syncing')).toMatch(/Gleiche ab/)
    expect(text('login')).toMatch(/anzumelden/)
    expect(text('error', null, 'Kaputt')).toBe('Kaputt')
  })
})

describe('cloud sync run', () => {
  it('asks for a sign-in when the token is missing or expired', async () => {
    await cloud.runSync()
    expect(cloud.useCloudSync.getState().status).toBe('login')
  })

  it('does nothing while not connected', async () => {
    cloud.useCloudSync.setState({ status: 'off' })
    signIn()
    await cloud.runSync()
    expect(cloud.useCloudSync.getState().status).toBe('off')
    expect(files.size).toBe(0)
  })

  it('syncs, remembers the time and bumps the revision only when something came in', async () => {
    signIn()
    await db.putAll('drills', [{ id: 'd1', updatedAt: 5 }])
    await cloud.runSync()
    let state = cloud.useCloudSync.getState()
    expect(state.status).toBe('idle')
    expect(state.lastSync).not.toBeNull()
    expect(state.revision).toBe(0)
    expect(files.get('drills')).toContain('"d1"')
    expect(JSON.parse(storage.get('trainingsplaner-drive')!).lastSync).toBe(state.lastSync)

    // Another device added a drill to the Drive file.
    const file = JSON.parse(files.get('drills')!) as { entries: unknown[] }
    file.entries.push({ id: 'd2', at: Date.now() + 1000, data: { id: 'd2' } })
    files.set('drills', JSON.stringify(file))
    await cloud.runSync()
    state = cloud.useCloudSync.getState()
    expect(state.revision).toBe(1)
    expect((await db.getAll<{ id: string }>('drills')).map((r) => r.id).sort()).toEqual(['d1', 'd2'])
  })

  it('signs out on an expired token and shows errors', async () => {
    const { AuthError } = await import('./googleAuth')
    signIn()
    cloud.setRemoteFactory(() => ({
      read: async () => {
        throw new AuthError('abgelaufen')
      },
      write: async () => undefined,
    }))
    await cloud.runSync()
    expect(cloud.useCloudSync.getState().status).toBe('login')
    expect(storage.has('trainingsplaner-drive-token')).toBe(false)

    signIn()
    cloud.setRemoteFactory(() => ({
      read: async () => {
        throw new Error('Google Drive meldet einen Fehler (500).')
      },
      write: async () => undefined,
    }))
    await cloud.runSync()
    expect(cloud.useCloudSync.getState()).toMatchObject({ status: 'error', message: 'Google Drive meldet einen Fehler (500).' })
    cloud.setRemoteFactory(() => remote)
  })
})
