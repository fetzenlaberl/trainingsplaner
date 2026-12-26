import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { syncStore, type SyncRemote } from '../cloud/sync'
import { backupText, restoreBackup } from '../library/backupIO'
import { resetDbConnection, type SyncedStore } from '../storage/db'
import { DEFAULT_PITCH_STYLE, withTurf } from './pitchStyle'
import { savedTurfFrom, type SavedTurf } from './savedTurf'
import { deleteSavedTurf, listSavedTurfs, putSavedTurfs } from './savedTurfDb'

const LOGO = 'data:image/png;base64,AAAA'
const picture = { image: 'img-1', mode: 'paint' as const, x: 52.5, y: 34, size: 30, strength: 0.8 }
const pitch = withTurf(DEFAULT_PITCH_STYLE, { pattern: 'across', light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 45, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0, picture })
const make = (id: string, name: string, now = 10): SavedTurf => savedTurfFrom(pitch, { 'img-1': LOGO }, name, id, now)

/** An empty device; what is in Drive or in a backup file stays. */
async function otherDevice() {
  resetDbConnection()
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase('trainingsplaner')
    request.onsuccess = () => resolve()
    request.onblocked = () => resolve()
    request.onerror = () => reject(request.error)
  })
}
beforeEach(otherDevice)

describe('saved turfs in the database', () => {
  it('lists them by name', async () => {
    await putSavedTurfs([make('b', 'Winter'), make('a', 'Ärmel'), make('c', 'Heimplatz')])
    expect((await listSavedTurfs()).map((t) => t.name)).toEqual(['Ärmel', 'Heimplatz', 'Winter'])
  })

  it('goes through a backup with its picture; a newer one here stays', async () => {
    await putSavedTurfs([make('a', 'Heimplatz'), make('b', 'Winter')])
    const text = await backupText()
    await otherDevice()
    await putSavedTurfs([make('b', 'Winter neu', 99)])
    const result = await restoreBackup(text)
    expect(result.summary).toContain('1 eigene(r) Rasen')
    expect(await listSavedTurfs()).toEqual([make('a', 'Heimplatz'), make('b', 'Winter neu', 99)])
  })

  it('still reads backups from before', async () => {
    const old = JSON.parse(await backupText())
    delete old.turfs
    old.version = 55
    await restoreBackup(JSON.stringify(old))
    expect(await listSavedTurfs()).toEqual([])
  })

  it('travels to another device through Google Drive, deletions too', async () => {
    const files = new Map<SyncedStore, string>()
    const remote: SyncRemote = { read: async (s) => files.get(s) ?? null, write: async (s, text) => void files.set(s, text) }
    await putSavedTurfs([make('a', 'Heimplatz'), make('b', 'Winter')])
    await syncStore('turfs', remote)
    await otherDevice()
    await syncStore('turfs', remote)
    expect((await listSavedTurfs()).map((t) => [t.name, t.image])).toEqual([['Heimplatz', LOGO], ['Winter', LOGO]])
    await deleteSavedTurf('b')
    await syncStore('turfs', remote)
    await otherDevice()
    await syncStore('turfs', remote)
    expect((await listSavedTurfs()).map((t) => t.name)).toEqual(['Heimplatz'])
  })
})
