import { getAll, putAll, removeOne } from '../storage/db'
import { leagueFromData, type TipLeague } from './tipLeague'

/** All leagues of the catalogue (broken records are skipped), by name. */
export async function listTipLeagues(): Promise<TipLeague[]> {
  const all = await getAll<unknown>('tipLeagues')
  return all
    .map(leagueFromData)
    .filter((l): l is TipLeague => l !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export function putTipLeagues(list: TipLeague[]): Promise<void> {
  return putAll('tipLeagues', list)
}

export function deleteTipLeague(id: string): Promise<void> {
  return removeOne('tipLeagues', id)
}
