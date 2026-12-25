import { useEffect, useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { OBSERVATION_RANGES, teamObservations, type ObservationFilter } from '../teams/development'
import { dateText } from '../teams/match'
import { playerLabel, type Team } from '../teams/team'
import { buttonClass, inputClass } from './ui'

/** "📝 Alle Beobachtungen": the notes about all players of the squad, newest first. */
export function ObservationsDialog({
  team,
  today,
  filter,
  onFilter,
  onOpen,
  onClose,
}: {
  team: Team
  today: string
  filter: ObservationFilter
  onFilter: (filter: ObservationFilter) => void
  /** Opens the profile of a player */
  onOpen: (playerId: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const list = teamObservations(team, filter, today)
  // Only players with notes; the chosen one stays even when the last note is gone.
  const players = team.players.filter((p) => p.id === filter.playerId || p.profile?.observations?.some((o) => o.text.trim()))
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="observations-title" className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 id="observations-title" className="text-base font-semibold text-white">
          📝 Beobachtungen <span className="font-normal text-slate-400">· {list.length}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <select className={`${inputClass} min-w-0 flex-1`} aria-label="Spieler" value={filter.playerId ?? ''} onChange={(e) => onFilter({ ...filter, playerId: e.target.value || null })}>
            <option value="">Alle Spieler</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {playerLabel(p) || 'Ohne Namen'}
              </option>
            ))}
          </select>
          <select className={`${inputClass} min-w-0 flex-1`} aria-label="Zeitraum" value={filter.range} onChange={(e) => onFilter({ ...filter, range: e.target.value as ObservationFilter['range'] })}>
            {OBSERVATION_RANGES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <ul className="-mx-2 flex min-h-0 flex-col gap-1.5 overflow-y-auto px-2">
          {list.length === 0 && <li className="text-sm text-slate-400">Keine Beobachtungen in dieser Auswahl.</li>}
          {list.map(({ player, observation }) => (
            <li key={`${player.id}-${observation.id}`}>
              <button type="button" className="w-full rounded-lg border border-slate-700 bg-slate-800/40 p-3 text-left hover:bg-slate-800" onClick={() => onOpen(player.id)} title="Profil öffnen">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 font-semibold break-words text-slate-100">{playerLabel(player) || 'Ohne Namen'}</span>
                  <span className="shrink-0 text-xs text-slate-400">{dateText(observation.date)}</span>
                </span>
                <span className="mt-0.5 block text-sm break-words whitespace-pre-wrap text-slate-200">{observation.text.trim()}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
