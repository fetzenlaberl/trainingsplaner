import type { Match } from '../../teams/match'
import { cellText, PLAYER_ACTIONS } from '../../teams/tagStats'
import { tagSeasonComparison, tagSeasonRows } from '../../teams/tagSeason'
import type { Team } from '../../teams/team'
import { Comparison, PlayTable } from './TagAnalysis'
import { playRows } from '../../teams/tagStats'

/** "Getaggte Aktionen" in the season evaluation (only shown when a match of the range was tagged). */
// Tagged figures are often sparse, so they get their own table instead of widening the main one.
export function TagSeasonSection({ team, matches }: { team: Team; matches: Match[] }) {
  const comparison = tagSeasonComparison(matches)
  if (comparison.matches === 0) return null
  const rows = tagSeasonRows(team, matches)
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4" aria-label="Getaggte Aktionen">
      <h3 className="font-semibold text-white">🏷 Getaggte Aktionen</h3>
      <p className="-mt-2 text-xs text-slate-400">
        Nur erfasste Aktionen aus {comparison.matches} {comparison.matches === 1 ? 'Spiel' : 'Spielen'} mit Analyse. Minuten und „/90“ nur aus Spielen, in denen
        unsere Spieler getaggt wurden.
      </p>
      <Comparison rows={comparison.rows} opponent="Gegner" />
      <PlayTable rows={playRows(matches.flatMap((m) => m.tags ?? []))} title="Welcher Spielzug funktioniert?" />
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="text-xs text-slate-400">
                <th className="sticky left-0 bg-slate-900 py-1 pr-3 text-left font-normal">Spieler</th>
                <th className="px-2 py-1 text-right font-normal" title="Getaggte Spiele mit Einsatz">
                  Spiele
                </th>
                <th className="px-2 py-1 text-right font-normal">Min.</th>
                <th className="px-2 py-1 text-right font-normal">Akt.</th>
                <th className="px-2 py-1 text-right font-normal" title="Aktionen pro 90 Minuten">
                  /90
                </th>
                {PLAYER_ACTIONS.map((a) => (
                  <th key={a.id} className="px-2 py-1 text-right font-normal">
                    {a.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.playerId} className="border-t border-slate-800 text-slate-200">
                  <td className="sticky left-0 bg-slate-900 py-1 pr-3 whitespace-nowrap">
                    {[r.number, r.name].filter(Boolean).join(' ')}
                    {!r.inSquad && <span className="ml-1 text-xs text-slate-500">(nicht mehr im Kader)</span>}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">{r.matches}</td>
                  <td className="px-2 py-1 text-right tabular-nums text-slate-400">
                    {r.minutes}
                    {r.unknownMinutes > 0 && <span title="In einem getaggten Spiel fehlt die Minute eines Wechsels">*</span>}
                  </td>
                  <td className="px-2 py-1 text-right font-semibold tabular-nums">{r.total}</td>
                  <td className="px-2 py-1 text-right tabular-nums text-slate-400">{r.per90 === null ? '–' : r.per90.toLocaleString('de-AT')}</td>
                  {PLAYER_ACTIONS.map((a) => (
                    <td key={a.id} className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
                      {cellText(r.actions[a.id])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Zelle: Anzahl · Quote (gelungen von gelungen + misslungen).</p>
    </section>
  )
}
