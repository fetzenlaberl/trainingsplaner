import { useState } from 'react'
import { downloadBlob } from '../../export/download'
import { ALL_TIME_SORTS, allTimeCsv, allTimeMessage, allTimeTable, countedGames, seasonLabel, type AllTimeSort } from '../../tipgame/tipAllTime'
import type { TipGame } from '../../tipgame/tipGame'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'

const MEDALS = ['🥇', '🥈', '🥉']
const th = 'px-1.5 py-1 text-left font-semibold text-slate-400 sm:px-2'
const td = 'px-1.5 py-1 tabular-nums sm:px-2'
const wide = 'hidden sm:table-cell'

/** All-time table over all tip games (one game = one season) and the seasons entered by hand. */
export function TipAllTime({ games }: { games: TipGame[] }) {
  const [sort, setSort] = useState<AllTimeSort>('points')
  const [onlyClosed, setOnlyClosed] = useState(false)
  const [honors, setHonors] = useState(true)
  // Tip games left out (all count at first)
  const [left, setLeft] = useState<string[]>([])
  const [message, setMessage] = useState(false)

  const options = { gameIds: games.filter((g) => !left.includes(g.id)).map((g) => g.id), onlyClosed, honors }
  const rows = allTimeTable(games, options, sort)
  const counted = countedGames(games, options)
  const handSeasons = honors ? games.filter((g) => !left.includes(g.id)).reduce((n, g) => n + (g.honors?.length ?? 0), 0) : 0
  const seasons = counted.length + handSeasons

  return (
    <section aria-label="Ewige Tabelle" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-white">📜 Ewige Tabelle</h3>
        <span className="text-xs text-slate-400">
          {seasons} Saison{seasons === 1 ? '' : 's'}
          {handSeasons ? ` (davon ${handSeasons} von Hand)` : ''}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          <select className={inputClass} aria-label="Sortieren nach" value={sort} onChange={(e) => setSort(e.target.value as AllTimeSort)}>
            {ALL_TIME_SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                nach {s.name}
              </option>
            ))}
          </select>
          <button type="button" className={buttonClass} disabled={!rows.length} onClick={() => setMessage(true)}>
            💬 Nachricht
          </button>
          <button type="button" className={buttonClass} disabled={!rows.length} onClick={() => downloadBlob(new Blob([allTimeCsv(rows)], { type: 'text/csv;charset=utf-8' }), 'tippspiel-ewige-tabelle.csv')}>
            📊 CSV
          </button>
        </span>
      </div>

      <details className="rounded border border-slate-700 px-2 py-1 text-sm text-slate-300">
        <summary className="cursor-pointer">
          Was zählt? {left.length ? `(${games.length - left.length} von ${games.length} Tippspielen)` : '(alle Tippspiele)'}
        </summary>
        <div className="mt-2 flex flex-col gap-1">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onlyClosed} onChange={(e) => setOnlyClosed(e.target.checked)} />
            Nur abgeschlossene Saisons
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={honors} onChange={(e) => setHonors(e.target.checked)} />
            Von Hand eingetragene frühere Saisons mitzählen
          </label>
          <span className="mt-1 text-xs text-slate-500">Tippspiele:</span>
          {games.map((g) => (
            <label key={g.id} className="flex items-center gap-2">
              <input type="checkbox" checked={!left.includes(g.id)} onChange={(e) => setLeft(e.target.checked ? left.filter((x) => x !== g.id) : [...left, g.id])} />
              {seasonLabel(g)}
              {g.closed ? ' ✓' : ' (läuft)'}
            </label>
          ))}
        </div>
      </details>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Noch niemand hat getippt.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-slate-200 sm:text-sm">
            <thead>
              <tr>
                <th className={th}>#</th>
                <th className={th}>Name</th>
                <th className={th} title="Saisons">Sais.</th>
                <th className={th} title="Titel (1. Platz)">🏆</th>
                <th className={`${th} ${wide}`} title="Plätze 1–3">Podest</th>
                <th className={th}>Punkte</th>
                <th className={th} title="Punkte je getipptem Spiel (ohne Sondertipps)">Ø/Spiel</th>
                <th className={`${th} ${wide}`}>Volltreffer</th>
                <th className={`${th} ${wide}`}>Beste Platzierung</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key} className="border-t border-slate-800">
                  <td className={td}>{MEDALS[i] ?? `${i + 1}.`}</td>
                  <td className={`${td} font-semibold`}>{r.name}</td>
                  <td className={td}>{r.seasons}</td>
                  <td className={td}>{r.titles || ''}</td>
                  <td className={`${td} ${wide}`}>{r.podiums || ''}</td>
                  <td className={`${td} font-semibold`}>{r.points}</td>
                  <td className={td}>{r.perMatch === null ? '–' : r.perMatch.toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className={`${td} ${wide}`}>{r.exact || ''}</td>
                  <td className={`${td} ${wide} text-slate-400`}>{r.best ? `${r.best.rank}. · ${r.best.season}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Jedes Tippspiel zählt als eine Saison, gleiche Namen (ohne Groß-/Kleinschreibung) als ein Mitspieler. Ø je Spiel nur aus Saisons in der App.</p>
      {message && <MessageDialog title="Ewige Tabelle an die Gruppe" initial={allTimeMessage(rows, seasons)} onClose={() => setMessage(false)} />}
    </section>
  )
}
