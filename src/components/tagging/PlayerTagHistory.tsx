import { dateText } from '../../teams/match'
import { tagHistoryText, type PlayerTagMatch } from '../../teams/tagSeason'

const rate = (v: number | null) => (v === null ? '–' : `${v} %`)

/** One player's tagged matches of the season, oldest first, with small bars for the action count. */
export function PlayerTagHistory({ history }: { history: PlayerTagMatch[] }) {
  if (history.length === 0) return null
  const max = Math.max(1, ...history.map((h) => h.total))
  return (
    <details className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
      <summary className="min-h-8 cursor-pointer">
        <span className="font-semibold text-slate-200">🏷 Analyse:</span> {tagHistoryText(history)}
      </summary>
      <table className="mt-2 w-full text-xs">
        <thead className="text-slate-400">
          <tr>
            <th className="py-1 text-left font-normal">Spiel</th>
            <th className="px-1 text-right font-normal">Min.</th>
            <th className="px-1 text-left font-normal">Aktionen</th>
            <th className="px-1 text-right font-normal">Pass</th>
            <th className="px-1 text-right font-normal">Zwk</th>
          </tr>
        </thead>
        <tbody>
          {history.map((h) => (
            <tr key={h.matchId} className="border-t border-slate-700/60">
              <td className="py-1 pr-2">
                {dateText(h.date)} <span className="text-slate-400">{h.opponent}</span>
              </td>
              <td className="px-1 text-right tabular-nums">{h.minutes ?? '?'}</td>
              <td className="px-1">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 rounded bg-emerald-500" style={{ width: `${(h.total / max) * 4}rem` }} aria-hidden="true" />
                  <span className="tabular-nums">{h.total}</span>
                </span>
              </td>
              <td className="px-1 text-right tabular-nums">{rate(h.pass)}</td>
              <td className="px-1 text-right tabular-nums">{rate(h.duel)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-slate-500">Nur erfasste Aktionen in Spielen mit Analyse.</p>
    </details>
  )
}
