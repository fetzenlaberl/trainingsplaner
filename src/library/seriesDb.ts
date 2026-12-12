import { getAll, putAll, removeOne } from '../storage/db'
import { seriesFromData, type DrillSeries } from './series'

/** All drill series (broken records are skipped). */
export async function listSeries(): Promise<DrillSeries[]> {
  const all = await getAll<unknown>('series')
  return all.map(seriesFromData).filter((s): s is DrillSeries => s !== null)
}

export function putSeries(list: DrillSeries[]): Promise<void> {
  return putAll('series', list)
}

export function deleteSeries(id: string): Promise<void> {
  return removeOne('series', id)
}
