import { getAll, putAll, removeOne } from '../storage/db'
import { scoutFromData, type ScoutPlayer } from './scout'

/** All players in focus (broken records are skipped). Stay on this device, never synced. */
export async function listScouts(): Promise<ScoutPlayer[]> {
  const all = await getAll<unknown>('scouts')
  return all.map(scoutFromData).filter((p): p is ScoutPlayer => p !== null)
}

export function putScouts(list: ScoutPlayer[]): Promise<void> {
  return putAll('scouts', list)
}

export function deleteScout(id: string): Promise<void> {
  return removeOne('scouts', id)
}
