import { getAll, putAll, removeOne } from '../storage/db'
import { tipGameFromData, type TipGame } from './tipGame'

/** All tip games (broken records are skipped). */
export async function listTipGames(): Promise<TipGame[]> {
  const all = await getAll<unknown>('tipGames')
  return all.map(tipGameFromData).filter((g): g is TipGame => g !== null)
}

export function putTipGames(list: TipGame[]): Promise<void> {
  return putAll('tipGames', list)
}

export function deleteTipGame(id: string): Promise<void> {
  return removeOne('tipGames', id)
}
