import type { Item } from '../../model/types'
import { realFigureOf } from '../../realfigures/figureList'
import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/** Turns normal players into realistic figures and back (one or several players, all scenes). */
export function RealToggle({ players }: { players: Item[] }) {
  const convert = useDrillStore((s) => s.setPlayersReal)
  const ids = players.map((i) => i.id)
  const toReal = players.some((i) => !realFigureOf(i))
  return (
    <button
      type="button"
      className={buttonClass}
      title={
        toReal
          ? 'Spieler als realistische Figuren zeigen (in allen Szenen); Position, Farbe, Nummer und Name bleiben'
          : 'Wieder als normale Spieler zeigen (in allen Szenen); Position, Farbe, Nummer und Name bleiben'
      }
      onClick={() => convert(ids, toReal)}
    >
      {toReal ? '🏃 Realistisch' : '● Normaler Spieler'}
    </button>
  )
}
