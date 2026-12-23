import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import type { Drill, Item, Scene } from '../model/types'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { createEntry } from './library'
import { isEditorDirty, openEntryInEditor } from './libraryActions'
import { getEntry, putEntries, putEntry } from './libraryDb'
import { useLibraryLink } from './libraryStore'
import { hasOwnTimes, runMotionUpgrade, undoMotionUpgrade, upgradeDrill, useMotionUpgrade } from './motionUpgrade'

const player = (x: number, real?: string): Item => ({
  id: 'a', type: 'player', x, y: 10, rotation: 0, size: 1.5, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...(real ? { real: { id: real } } : {}),
})
const scene = (x: number, durationMs = 2000, real?: string): Scene => ({ durationMs, items: [player(x, real)], lines: [], zones: [] })
const drill = (scenes: Scene[]): Drill => {
  const { autoPose: _pose, ...rest } = emptyDrill()
  return { ...rest, scenes }
}
const all = { pace: true, pose: true, keepOwnTimes: true }

beforeEach(() => {
  useMotionUpgrade.setState({ last: null })
  useLibraryLink.getState().setLink(null, null)
})

describe('"Bewegung umstellen"', () => {
  it('switches on pace and pose and computes the length', () => {
    const next = upgradeDrill(drill([scene(0, 2000, 'P_stehen'), scene(30, 2000, 'P_stehen')]), all)
    expect(next.scenes[0]).toMatchObject({ pace: 'run', durationMs: 6000 })
    expect(next.autoPose).toBe(true)
    expect(upgradeDrill(next, all)).toBe(next)
  })

  it('leaves drills without animation, own times and drills without realistic players alone', () => {
    const still = drill([scene(0)])
    expect(upgradeDrill(still, all)).toBe(still)
    const own = drill([scene(0, 2700), scene(30)])
    expect(hasOwnTimes(own)).toBe(true)
    expect(upgradeDrill(own, all)).toBe(own)
    expect(upgradeDrill(own, { ...all, keepOwnTimes: false }).scenes[0].durationMs).toBe(6000)
    expect(upgradeDrill(drill([scene(0), scene(30)]), all).autoPose).toBeUndefined()
  })

  it('changes only the chosen drills, keeps their order, and undoes it', async () => {
    const [a, b, c] = [1, 2, 3].map((n) => createEntry(drill([scene(0), scene(30)]), null, n))
    await putEntries([a, b, c])
    expect(await runMotionUpgrade([a.id, b.id], all)).toEqual({ changed: 2, skipped: 0 })
    expect((await getEntry(a.id))!).toMatchObject({ updatedAt: 1, drill: { scenes: [{ pace: 'run' }, {}] } })
    expect((await getEntry(c.id))!.drill.scenes[0].pace).toBeUndefined()
    // Edited since: stays. A new star does not matter.
    const edited = (await getEntry(b.id))!
    await putEntry({ ...edited, drill: { ...edited.drill, title: 'Neu' } })
    await putEntry({ ...(await getEntry(a.id))!, favorite: true })
    expect(await undoMotionUpgrade()).toEqual({ restored: 1, kept: 1 })
    expect((await getEntry(a.id))!).toMatchObject({ favorite: true, drill: { scenes: [{ durationMs: 2000 }, {}] } })
    expect((await getEntry(a.id))!.drill.scenes[0].pace).toBeUndefined()
    expect((await getEntry(b.id))!.drill.title).toBe('Neu')
  })

  it('updates the drill in the editor, but not one with unsaved changes', async () => {
    const a = createEntry(drill([scene(0), scene(30)]), null, 1)
    await putEntry(a)
    openEntryInEditor((await getEntry(a.id))!)
    expect(isEditorDirty()).toBe(false)
    expect((await runMotionUpgrade([a.id], all)).changed).toBe(1)
    expect(currentDrill(useDrillStore.getState()).scenes[0].pace).toBe('run')
    await undoMotionUpgrade()
    expect(currentDrill(useDrillStore.getState()).scenes[0].pace).toBeUndefined()
    useDrillStore.getState().setTitle('Ungespeichert')
    expect(await runMotionUpgrade([a.id], all)).toEqual({ changed: 0, skipped: 1 })
  })
})
