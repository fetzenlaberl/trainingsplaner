import { getAll, putAll, removeOne } from '../storage/db'
import { homeProgramFromData, type HomeProgram } from './homeProgram'

/** All home programmes (broken records are skipped). */
export async function listHomePrograms(): Promise<HomeProgram[]> {
  const all = await getAll<unknown>('homePrograms')
  return all.map(homeProgramFromData).filter((p): p is HomeProgram => p !== null)
}

export function putHomePrograms(list: HomeProgram[]): Promise<void> {
  return putAll('homePrograms', list)
}

export function deleteHomeProgram(id: string): Promise<void> {
  return removeOne('homePrograms', id)
}
