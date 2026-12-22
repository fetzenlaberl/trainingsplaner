import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetDbConnection, SYNCED_STORES, type SyncedStore } from '../storage/db'
import { emptyAttendance } from '../teams/attendance'
import { listAttendance, putAttendances } from '../teams/attendanceDb'
import { createHomeProgram } from '../teams/homeProgram'
import { listHomePrograms, putHomePrograms } from '../teams/homeProgramDb'
import { createMatch } from '../teams/match'
import { listMatches, putMatches } from '../teams/matchDb'
import { addPlayer, createTeam } from '../teams/team'
import { listTeams, putTeams } from '../teams/teamDb'
import { mergeTeamData } from '../teams/teamMerge'
import { serializeSyncFile } from './merge'
import { syncAll, syncStore, type SyncRemote } from './sync'

function fakeDrive() {
  const files = new Map<SyncedStore, string>()
  const remote: SyncRemote = { read: async (s) => files.get(s) ?? null, write: async (s, t) => void files.set(s, t) }
  return { remote, files }
}

/** "Another device": empty database (Drive stays). */
async function otherDevice() {
  resetDbConnection()
  await new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase('trainingsplaner')
    r.onsuccess = r.onerror = r.onblocked = () => resolve()
  })
}
const wait = () => new Promise((r) => setTimeout(r, 5))
beforeEach(otherDevice)

describe('squad sync with Drive', () => {
  it('syncs teams, matches, attendance and home programmes', () => {
    for (const s of ['teams', 'matches', 'attendance', 'homePrograms'] as const) expect(SYNCED_STORES).toContain(s)
  })

  it('carries the whole squad area to another device', async () => {
    const drive = fakeDrive()
    const team = addPlayer({ ...createTeam(1000, '#ff0000'), name: 'U13' })
    await putTeams([team])
    await putMatches([{ ...createMatch(team, 1000), opponent: 'FC Nachbar' }])
    await putAttendances([{ ...emptyAttendance('s1', team.id, '2026-12-01'), statuses: { [team.players[0].id]: 'present' }, updatedAt: 1000 }])
    await putHomePrograms([createHomeProgram('h1', team.id, '2026-12-01', 1000)])
    await syncAll(drive.remote)

    await otherDevice()
    await syncAll(drive.remote)
    expect((await listTeams()).map((t) => t.name)).toEqual(['U13'])
    expect((await listMatches())[0].opponent).toBe('FC Nachbar')
    expect(Object.keys((await listAttendance())[0].statuses)).toHaveLength(1)
    expect((await listHomePrograms())).toHaveLength(1)
  })

  it('merges a squad changed on two devices: players of both stay', async () => {
    const drive = fakeDrive()
    const base = { ...createTeam(1000, '#ff0000'), name: 'U13' }
    await putTeams([base])
    await syncStore('teams', drive.remote)
    await otherDevice()
    await syncStore('teams', drive.remote)
    await wait()

    // the other device added a player and renamed the team
    const fromA = { ...addPlayer(base), name: 'U13 neu', updatedAt: Date.now() }
    drive.files.set('teams', serializeSyncFile('teams', [{ id: base.id, at: Date.now(), data: fromA }]))
    await wait()
    // this device (old state) added another player
    const mine = (await listTeams())[0]
    await putTeams([{ ...addPlayer(mine), updatedAt: Date.now() }])
    const r = await syncStore('teams', drive.remote)
    expect(r.merged).toBe(1)
    const merged = (await listTeams())[0]
    expect(merged.players).toHaveLength(2)
  })

  it('merges attendance entered on two devices per player', async () => {
    const drive = fakeDrive()
    const team = { ...addPlayer(addPlayer(createTeam(1000, '#00f'))) }
    const [p1, p2] = team.players
    const base = { ...emptyAttendance('s1', team.id, '2026-12-01'), statuses: { [p1.id]: 'present' as const }, updatedAt: 1000 }
    await putAttendances([base])
    await syncStore('attendance', drive.remote)
    await otherDevice()
    await syncStore('attendance', drive.remote)
    await wait()

    const fromA = { ...base, statuses: { ...base.statuses, [p2.id]: 'absent' as const }, updatedAt: Date.now() }
    drive.files.set('attendance', serializeSyncFile('attendance', [{ id: 's1', at: Date.now(), data: fromA }]))
    await wait()
    await putAttendances([{ ...(await listAttendance())[0], minutes: 75, updatedAt: Date.now() }])
    const r = await syncStore('attendance', drive.remote)
    expect(r.merged).toBe(1)
    const a = (await listAttendance())[0]
    expect(a.minutes).toBe(75)
    expect(Object.keys(a.statuses).sort()).toEqual([p1.id, p2.id].sort())
  })

  it('does not keep a restored player in the trash too', () => {
    const team = addPlayer(createTeam(1000, '#f00'))
    const player = team.players[0]
    const removed = { ...team, players: [], trash: [player], updatedAt: 2000 }
    const restored = { ...team, updatedAt: 3000 }
    const merged = mergeTeamData(removed, restored, 4000) as typeof team
    expect(merged.players.map((p) => p.id)).toEqual([player.id])
    expect(merged.trash).toBeUndefined()
  })

  it('returns null for a broken record', () => {
    expect(mergeTeamData({ id: 'x' }, createTeam(1, '#f00'), 5)).toBeNull()
  })
})
