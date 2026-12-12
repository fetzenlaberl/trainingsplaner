import { getAll, putAll } from '../storage/db'
import { emptyData, schockDataFrom, type SchockData } from './bank'

/** The one Schocken record of this device (empty when nothing is stored yet). */
export async function loadSchocken(): Promise<SchockData> {
  const all = await getAll<unknown>('schocken')
  return all.length ? schockDataFrom(all[0]) : emptyData()
}

export function saveSchocken(data: SchockData): Promise<void> {
  return putAll('schocken', [data])
}
