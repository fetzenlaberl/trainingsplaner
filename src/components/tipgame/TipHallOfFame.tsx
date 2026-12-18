import { useState } from 'react'
import { createId } from '../../teams/match'
import { parseHonorLines, type TipGame } from '../../tipgame/tipGame'
import { hallOfFame } from '../../tipgame/tipStats'
import { TipAllTime } from './TipAllTime'
import { TipExpertTable } from './TipExpertTable'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

const MEDALS = ['🥇', '🥈', '🥉']

/** Winners of all finished tip games, plus earlier seasons entered by hand (kept in the shown tip game). */
export function TipHallOfFame({ games, game, onChange }: { games: TipGame[]; game: TipGame; onChange: (g: TipGame) => void }) {
  const [season, setSeason] = useState('')
  const [lines, setLines] = useState('')
  const entries = hallOfFame(games)
  const parsed = parseHonorLines(lines)

  function add() {
    if (!parsed.length) return
    onChange({ ...game, honors: [...(game.honors ?? []), { id: createId('th'), season: season.trim().slice(0, 40), places: parsed }], updatedAt: Date.now() })
    setSeason('')
    setLines('')
  }

  return (
    <div className="flex flex-col gap-3">
      <TipAllTime games={games} />
      <TipExpertTable games={games} />
      {entries.length === 0 ? (
        <p className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-400">
          Noch keine Sieger. Ist eine Saison vorbei, unter „Einstellungen“ „Saison abgeschlossen“ ankreuzen – dann stehen die drei Besten hier. Frühere Saisons kannst du unten von Hand eintragen.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {entries.map((e, i) => (
            <li key={i} className="rounded-xl border border-amber-700/40 bg-gradient-to-br from-amber-900/20 to-slate-900 p-3">
              <p className="text-base font-semibold text-amber-200">🏆 {e.season || 'Ohne Saison'}</p>
              <p className="mb-2 text-xs text-slate-400">
                {e.title}
                {e.honorId && ' · von Hand eingetragen'}
              </p>
              <ol className="flex flex-col gap-0.5 text-sm text-slate-100">
                {e.places.map((p, k) => (
                  <li key={k} className="flex gap-2 tabular-nums">
                    <span className="w-6">{MEDALS[p.rank - 1] ?? `${p.rank}.`}</span>
                    <span className="flex-1">{p.name}</span>
                    {p.points > 0 && <span className="text-slate-300">{p.points} P.</span>}
                  </li>
                ))}
              </ol>
              {e.honorId && e.gameId === game.id && (
                <button
                  type="button"
                  className={`${dangerButtonClass} mt-2`}
                  onClick={() => {
                    const honors = (game.honors ?? []).filter((h) => h.id !== e.honorId)
                    onChange({ ...game, honors, updatedAt: Date.now() })
                  }}
                >
                  🗑 Eintrag löschen
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <section aria-label="Frühere Saison eintragen" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
        <h3 className="text-sm font-semibold text-white">Frühere Saison eintragen</h3>
        <input className={`${inputClass} w-40`} placeholder="z. B. 2004/05" aria-label="Saison" value={season} maxLength={40} onChange={(e) => setSeason(e.target.value)} />
        <textarea className={`${inputClass} min-h-24 py-2 text-sm`} aria-label="Platzierungen" placeholder={'1. Gekko 357\n2. Herta-Pate 345\n3. Freak 342'} value={lines} onChange={(e) => setLines(e.target.value)} />
        <div className="flex items-center gap-2">
          <button type="button" className={buttonClass} disabled={!parsed.length} onClick={add}>
            + Eintragen{parsed.length ? ` (${parsed.length} Plätze)` : ''}
          </button>
          <span className="text-xs text-slate-500">Eine Zeile je Platz: Platz, Name, Punkte (Punkte dürfen fehlen). Wird bei „{game.name}“ gespeichert.</span>
        </div>
      </section>
    </div>
  )
}
