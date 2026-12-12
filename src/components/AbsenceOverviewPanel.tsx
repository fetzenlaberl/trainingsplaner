import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { absenceDays, absenceKindInfo, absenceOverview, absencesCsv, dayMonth, type Absence } from '../teams/absence'
import { playerLabel, type Team, type TeamPlayer } from '../teams/team'
import { buttonClass } from './ui'

/** "✚ Ausfälle" in the squad: who is out now, who will be, and the past ones; CSV for Excel. */
export function AbsenceOverviewPanel({ team, today, onOpen }: { team: Team; today: string; onOpen: (playerId: string) => void }) {
  const overview = absenceOverview(team.players, today)
  const total = overview.current.length + overview.upcoming.length + overview.past.length
  if (total === 0) return null

  const period = (a: Absence) =>
    a.until === null ? `${a.from > today ? 'ab' : 'seit'} ${dayMonth(a.from)} (offen)` : a.from === a.until ? dayMonth(a.from) : `${dayMonth(a.from)}–${dayMonth(a.until)}`

  const list = (title: string, items: { player: TeamPlayer; absence: Absence }[], extra: (a: Absence) => string) =>
    items.length > 0 && (
      <div className="flex flex-col gap-1">
        <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</h4>
        <ul className="flex flex-col gap-1">
          {items.map(({ player, absence }) => {
            const info = absenceKindInfo(absence.kind)
            return (
              <li key={absence.id}>
                <button
                  type="button"
                  onClick={() => onOpen(player.id)}
                  className="flex min-h-10 w-full flex-wrap items-center gap-x-2 rounded-md bg-slate-800/60 px-2 py-1 text-left text-sm hover:bg-slate-800"
                >
                  <span className="font-semibold text-white">{playerLabel(player) || 'Ohne Namen'}</span>
                  <span className="text-violet-300">
                    {info.icon} {info.name}
                  </span>
                  <span className="text-slate-300">{period(absence)}</span>
                  {extra(absence) && <span className="text-xs text-slate-400">{extra(absence)}</span>}
                  {absence.note && <span className="min-w-0 flex-1 truncate text-xs text-slate-400">· {absence.note}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )

  const daysSoFar = (a: Absence) => {
    const n = absenceDays([a], { from: '', to: '' }, today)
    return `${n} ${n === 1 ? 'Tag' : 'Tage'}`
  }

  return (
    <details className="rounded-lg border border-slate-700 bg-slate-900/60 p-2" open={overview.current.length > 0}>
      <summary className="flex min-h-10 cursor-pointer items-center gap-2 px-1 text-sm text-slate-300">
        ✚ Ausfälle
        <span className="text-slate-400">
          · {overview.current.length} aktuell
          {overview.upcoming.length > 0 && ` · ${overview.upcoming.length} demnächst`}
        </span>
      </summary>
      <div className="mt-1 flex flex-col gap-3">
        {list('Aktuell', overview.current, daysSoFar)}
        {list('Demnächst', overview.upcoming, () => '')}
        {list('Vergangen', overview.past, daysSoFar)}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">Antippen öffnet die Ausfälle des Spielers.</span>
          <button
            type="button"
            className={buttonClass}
            title="Alle Ausfälle als Tabelle für Excel (CSV)"
            onClick={() =>
              downloadBlob(
                new Blob([absencesCsv(team.players, today)], { type: 'text/csv;charset=utf-8' }),
                `${fileNameFromTitle(`Ausfälle ${team.name}`)}.csv`,
              )
            }
          >
            CSV (Excel)
          </button>
        </div>
      </div>
    </details>
  )
}
