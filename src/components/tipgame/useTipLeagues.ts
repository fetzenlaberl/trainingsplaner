import { useEffect, useState } from 'react'
import type { TipLeague } from '../../tipgame/tipLeague'
import { listTipLeagues } from '../../tipgame/tipLeagueDb'

/** Hook: the league catalogue of this device. */
export function useTipLeagues(): [TipLeague[], (list: TipLeague[]) => void] {
  const [leagues, setLeagues] = useState<TipLeague[]>([])
  useEffect(() => {
    let cancelled = false
    listTipLeagues().then(
      (l) => {
        if (!cancelled) setLeagues(l)
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [])
  return [leagues, setLeagues]
}
