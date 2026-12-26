import { getAll, putAll, removeOne } from '../storage/db'
import { savedTurfFromData, type SavedTurf } from './savedTurf'

/** Saved turfs (broken records are skipped), by name. */
export async function listSavedTurfs(): Promise<SavedTurf[]> {
  const all = await getAll<unknown>('turfs')
  return all
    .map(savedTurfFromData)
    .filter((t): t is SavedTurf => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export function putSavedTurfs(turfs: SavedTurf[]): Promise<void> {
  return putAll('turfs', turfs)
}

export function deleteSavedTurf(id: string): Promise<void> {
  return removeOne('turfs', id)
}
