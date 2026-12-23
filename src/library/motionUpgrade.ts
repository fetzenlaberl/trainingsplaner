// "Bewegung umstellen": switches "Echtes Tempo" and "Haltung automatisch" on in many saved drills
// at once. The drills as they were stay in memory until the page is closed, for "Rückgängig".

import { create } from 'zustand'
import { DEFAULT_PACE, withDrillDurations } from '../animation/pace'
import { DEFAULT_SCENE_DURATION_MS, drillFromData, serializeDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import { realFigureOf } from '../realfigures/figureList'
import type { LibraryEntry } from './library'
import { isEditorDirty, openEntryInEditor } from './libraryActions'
import { listEntries, putEntries } from './libraryDb'
import { useLibraryLink } from './libraryStore'

export interface UpgradeOptions {
  /** Switch on "Echtes Tempo" */
  pace: boolean
  /** Switch on "Haltung automatisch" (only drills with realistic players or goalkeepers) */
  pose: boolean
  /** Leave the times of drills alone whose scene lengths were set by hand */
  keepOwnTimes: boolean
}

/** Scenes with a way to the next scene. */
const moving = (drill: Drill) => drill.scenes.slice(0, -1)

/** At least one scene has a length other than the usual one, without a pace. */
export function hasOwnTimes(drill: Drill): boolean {
  return moving(drill).some((s) => !s.pace && s.durationMs !== DEFAULT_SCENE_DURATION_MS)
}

/** The drill with the chosen switches on; the same object if nothing changes. Only drills with an animation. */
export function upgradeDrill(drill: Drill, { pace, pose, keepOwnTimes }: UpgradeOptions): Drill {
  if (drill.scenes.length < 2) return drill
  let next = drill
  if (pace && moving(drill).some((s) => !s.pace) && !(keepOwnTimes && hasOwnTimes(drill))) {
    next = withDrillDurations({ ...next, scenes: next.scenes.map((s) => (s.pace ? s : { ...s, pace: DEFAULT_PACE })) })
  }
  const posing = () => drill.scenes.some((s) => s.items.some((i) => ['player', 'keeper'].includes(realFigureOf(i)?.group ?? '')))
  if (pose && !drill.autoPose && posing()) next = { ...next, autoPose: true }
  return next
}

interface Change {
  id: string
  before: Drill
  /** The changed drill as saved, to see whether it was edited since */
  after: string
}

/** Text of a drill the way it comes back from the database. */
const asStored = (drill: Drill) => serializeDrill(drillFromData(drill))

/** Last run; null when there is nothing to undo. */
export const useMotionUpgrade = create<{ last: Change[] | null }>(() => ({ last: null }))

/** The drill open in the editor has changes that are not saved in the library. */
const openAndChanged = (id: string) => useLibraryLink.getState().libraryId === id && isEditorDirty()

/** Saves entries; if one is open in the editor without own changes, the editor shows it too. */
async function save(entries: LibraryEntry[]): Promise<void> {
  const open = entries.find((e) => e.id === useLibraryLink.getState().libraryId)
  const wasClean = open !== undefined && !isEditorDirty()
  await putEntries(entries)
  if (open && wasClean) openEntryInEditor(open)
}

/** Changes these drills; a drill with unsaved changes in the editor is left out. The order of the library (`updatedAt`) stays. */
export async function runMotionUpgrade(ids: string[], options: UpgradeOptions): Promise<{ changed: number; skipped: number }> {
  const wanted = new Set(ids)
  const changes: Change[] = []
  const entries: LibraryEntry[] = []
  let skipped = 0
  for (const entry of await listEntries()) {
    if (!wanted.has(entry.id)) continue
    const drill = upgradeDrill(entry.drill, options)
    if (drill === entry.drill) continue
    if (openAndChanged(entry.id)) {
      skipped++
      continue
    }
    entries.push({ ...entry, drill })
    changes.push({ id: entry.id, before: entry.drill, after: asStored(drill) })
  }
  if (entries.length > 0) {
    await save(entries)
    useMotionUpgrade.setState({ last: changes })
  }
  return { changed: entries.length, skipped }
}

/** Brings the drills of the last run back; drills edited or deleted since stay as they are. */
export async function undoMotionUpgrade(): Promise<{ restored: number; kept: number }> {
  const { last } = useMotionUpgrade.getState()
  if (!last) return { restored: 0, kept: 0 }
  const now = new Map((await listEntries()).map((e) => [e.id, e]))
  const entries: LibraryEntry[] = []
  for (const { id, before, after } of last) {
    const entry = now.get(id)
    if (entry && !openAndChanged(id) && asStored(entry.drill) === after) entries.push({ ...entry, drill: before })
  }
  if (entries.length > 0) await save(entries)
  useMotionUpgrade.setState({ last: null })
  return { restored: entries.length, kept: last.length - entries.length }
}
