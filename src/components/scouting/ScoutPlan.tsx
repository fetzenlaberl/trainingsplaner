import { useEffect, useState } from 'react'
import { listTeams } from '../../teams/teamDb'
import type { Team } from '../../teams/team'
import { STATUSES, type ScoutPlayer } from '../../scouting/scout'
import { squadPlan, type ProfileKey, type Weights } from '../../scouting/scoutFit'
import { inputClass } from '../ui'
import { MarkBadge } from './ScoutParts'
import { ScoutPlanPitch } from './ScoutPlanPitch'

const TEAM_KEY = 'trainingsplaner.scoutPlanTeam'
const VIEW_KEY = 'trainingsplaner.scoutPlanView'

/** Squad planning: per position profile the own players and the candidates in focus. */
export function ScoutPlan({ players, weights, onOpen }: { players: ScoutPlayer[]; weights: Partial<Record<ProfileKey, Weights>>; onOpen: (id: string) => void }) {
  const [teams, setTeams] = useState<Team[]>([])
  const [teamId, setTeamId] = useState(() => localStorage.getItem(TEAM_KEY) ?? '')
  useEffect(() => {
    let cancelled = false
    listTeams().then(
      (list) => {
        if (!cancelled) setTeams(list)
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [])
  const team = teams.find((t) => t.id === teamId) ?? teams[0] ?? null
  const rows = squadPlan(team, players, weights)
  const [view, setView] = useState<'pitch' | 'table'>(() => (localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'pitch'))

  return (
    <div className="flex flex-col gap-3">
      <label className="flex max-w-sm flex-col gap-1 text-xs text-slate-400">
        Eigene Mannschaft
        <select
          className={inputClass}
          value={team?.id ?? ''}
          onChange={(e) => {
            setTeamId(e.target.value)
            localStorage.setItem(TEAM_KEY, e.target.value)
          }}
        >
          {teams.length === 0 && <option value="">Noch keine Mannschaft</option>}
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name || 'Ohne Namen'}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-label="Ansicht" className="flex gap-1">
        {(['pitch', 'table'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => {
              setView(v)
              localStorage.setItem(VIEW_KEY, v)
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${view === v ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            {v === 'pitch' ? '⚽ Spielfeld' : '☰ Tabelle'}
          </button>
        ))}
      </div>
      {view === 'pitch' && <ScoutPlanPitch team={team} players={players} weights={weights} onOpen={onOpen} />}
      <div className={`overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 ${view === 'pitch' ? 'hidden' : ''}`}>
        <table className="w-full text-sm text-slate-200">
          <thead className="text-xs text-slate-400">
            <tr>
              <th className="px-2 py-2 text-left">Position</th>
              <th className="px-2 py-2 text-left">Im Kader</th>
              <th className="px-2 py-2 text-left">Im Fokus (beste Eignung zuerst)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.profile} className="border-t border-slate-800 align-top">
                <th className="px-2 py-2 text-left font-semibold whitespace-nowrap">{r.name}</th>
                <td className="px-2 py-2">
                  <span className={`mr-1 inline-block rounded px-1.5 text-xs font-bold ${r.own.length === 0 ? 'bg-red-700 text-white' : r.own.length === 1 ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-white'}`} title={r.own.length <= 1 ? 'dünn besetzt' : undefined}>
                    {r.own.length}
                  </span>
                  <span className="text-xs text-slate-300">{r.own.map((p) => `${p.number ? `${p.number} ` : ''}${p.name || '?'}`).join(', ') || (r.own.length === 0 ? 'niemand' : '')}</span>
                </td>
                <td className="px-2 py-2">
                  {r.candidates.length === 0 ? (
                    <span className="text-xs text-slate-500">–</span>
                  ) : (
                    <ul className="flex flex-wrap gap-1">
                      {r.candidates.map(({ player, fit }) => (
                        <li key={player.id}>
                          <button type="button" onClick={() => onOpen(player.id)} className="flex items-center gap-1.5 rounded-full bg-slate-800 py-1 pr-2.5 pl-1 text-xs hover:bg-slate-700" title={`Eignung ${fit.score ?? '–'} (${fit.coverage} % bewertet)`}>
                            <MarkBadge value={fit.score} />
                            <span className="font-semibold">{player.name || 'Ohne Namen'}</span>
                            <span className="text-slate-400">
                              {STATUSES.find((s) => s.key === player.status)!.icon} {player.priority}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Rot = niemand im Kader, gelb = nur einer. Kandidaten ohne „Zugesagt“/„Abgehakt“, mit ihrer Eignung für das Positionsprofil. Antippen öffnet den Spieler.</p>
    </div>
  )
}
