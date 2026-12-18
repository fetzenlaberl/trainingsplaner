import { useState } from 'react'
import { downloadBlob } from '../../export/download'
import type { TipGame } from '../../tipgame/tipGame'
import { duelQuote, expertCsv, expertMessage, expertTable } from '../../tipgame/tipExpertTable'
import { MessageDialog } from '../MessageDialog'
import { buttonClass } from '../ui'

const MEDALS = ['🥇', '🥈', '🥉']
const th = 'px-1.5 py-1 text-left font-semibold text-slate-400 sm:px-2'
const td = 'px-1.5 py-1 tabular-nums sm:px-2'
const wide = 'hidden sm:table-cell'
const dec = (n: number) => n.toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** All experts over all tip games (or, with `season`, of this one tip game – a different expert each week): points, points per match and their duels with the players. */
export function TipExpertTable({ games, season = false }: { games: TipGame[]; season?: boolean }) {
  const [message, setMessage] = useState(false)
  const rows = expertTable(games)
  if (!rows.length) return null
  return (
    <section aria-label={season ? 'Experten dieser Saison' : 'Experten-Tabelle'} className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-white">🎓 {season ? 'Experten dieser Saison' : 'Experten'}</h3>
        <span className="text-xs text-slate-400">{season ? (games[0]?.season ? `Saison ${games[0].season}` : 'dieses Tippspiel') : 'über alle Tippspiele'}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={buttonClass} onClick={() => setMessage(true)}>
            💬 Nachricht
          </button>
          <button type="button" className={buttonClass} onClick={() => downloadBlob(new Blob([expertCsv(rows)], { type: 'text/csv;charset=utf-8' }), season ? 'tippspiel-experten-saison.csv' : 'tippspiel-experten.csv')}>
            📊 CSV
          </button>
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-slate-200 sm:text-sm">
          <thead>
            <tr>
              <th className={th}>#</th>
              <th className={th}>Experte</th>
              <th className={th}>Punkte</th>
              <th className={th} title="Punkte je getipptem Spiel">Ø/Spiel</th>
              <th className={th} title="Duelle an fertigen Spieltagen gegen jeden Mitspieler: gewonnen – unentschieden – verloren">Duelle</th>
              <th className={`${th} ${wide}`} title="Spieltage, an denen niemand mehr Punkte hatte als der Experte">Vorne</th>
              <th className={`${th} ${wide}`}>Volltreffer</th>
              <th className={`${th} ${wide}`}>Saisons</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const q = duelQuote(r)
              return (
                <tr key={r.key} className="border-t border-slate-800">
                  <td className={td}>{MEDALS[i] ?? `${i + 1}.`}</td>
                  <td className={`${td} font-semibold`}>{r.name}</td>
                  <td className={`${td} font-semibold`}>{r.points}</td>
                  <td className={td}>{r.perMatch === null ? '–' : dec(r.perMatch)}</td>
                  <td className={td}>
                    {q === null ? (
                      '–'
                    ) : (
                      <>
                        <span className="text-emerald-300">{r.won}</span>-<span className="text-slate-400">{r.draw}</span>-<span className="text-red-300">{r.lost}</span> <span className="text-slate-400">({q} %)</span>
                      </>
                    )}
                  </td>
                  <td className={`${td} ${wide}`}>{r.days ? `${r.daysTop}/${r.days}` : ''}</td>
                  <td className={`${td} ${wide}`}>{r.exact || ''}</td>
                  <td className={`${td} ${wide} text-slate-400`}>{r.seasons.join(', ')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Gleiche Namen zählen als ein Experte; jede Woche kann ein anderer tippen. Wer nur berechnet wurde, steht als „Experte_Datum“ (Datum des Spieltags) in der Tabelle. Duelle aus Sicht des Experten: gegen jeden Mitspieler an jedem fertigen Spieltag (unentschieden zählt halb in den Prozent). Sortiert nach Ø je Spiel.
      </p>
      {message && <MessageDialog title={season ? 'Experten der Saison an die Gruppe' : 'Experten-Tabelle an die Gruppe'} initial={expertMessage(rows, season ? `Experten der Saison${games[0]?.season ? ` ${games[0].season}` : ''}` : undefined)} onClose={() => setMessage(false)} />}
    </section>
  )
}
