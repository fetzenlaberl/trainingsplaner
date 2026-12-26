import { useEffect, useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { formatDate } from '../sessions/session'
import { todayIso } from '../store/drillHelpers'
import {
  addGoal,
  emptyProfile,
  hasProfile,
  MAX_GOALS,
  removeGoal,
  sortedGoals,
  toggleGoal,
  updateGoal,
  type PlayerProfile,
} from '../teams/playerProfile'
import { playerLabel, type Team, type TeamPlayer } from '../teams/team'
import { ObservationList } from './ObservationList'
import { PlayerSeasonLine, RatingList } from './PlayerRatings'
import { TalkList } from './TalkList'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

/**
 * Development profile of one player: season figures, strengths, areas to work on, goals with an
 * optional target date (ticked off when reached) and assessments over the season. Changes are saved with the squad straight away.
 */
export function PlayerProfileDialog({
  team,
  player,
  onChange,
  onClose,
}: {
  team: Team
  player: TeamPlayer
  onChange: (profile: PlayerProfile | undefined) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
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

  const profile = player.profile ?? emptyProfile()
  const set = (next: PlayerProfile) => onChange(hasProfile(next) ? next : undefined)
  const today = todayIso()
  const goals = sortedGoals(profile.goals)
  const open = profile.goals.filter((g) => !g.doneAt).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="flex max-h-full w-full max-w-2xl flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="profile-title" className="text-base font-semibold text-white">
          {playerLabel(player) || 'Spieler'} <span className="font-normal text-slate-400">· Entwicklung</span>
        </h2>
        <div className="-mx-3 flex min-h-0 flex-col gap-4 overflow-y-auto px-3">
          <PlayerSeasonLine team={team} playerId={player.id} today={today} />
          <label className="flex flex-col gap-1 text-sm text-slate-400">
            Stärken
            <textarea
              className={`${inputClass} min-h-20`}
              placeholder="z. B. schnell, gutes Passspiel mit rechts, laut auf dem Platz"
              value={profile.strengths}
              onChange={(e) => set({ ...profile, strengths: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-400">
            Baustellen
            <textarea
              className={`${inputClass} min-h-20`}
              placeholder="z. B. schwacher linker Fuß, Kopfball, Rückwärtsbewegung"
              value={profile.weaknesses}
              onChange={(e) => set({ ...profile, weaknesses: e.target.value })}
            />
          </label>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-200">
                Ziele <span className="font-normal text-slate-400">· {open} offen</span>
              </h3>
              <button
                type="button"
                className={buttonClass}
                disabled={profile.goals.length >= MAX_GOALS}
                onClick={() => set(addGoal(profile))}
              >
                + Ziel
              </button>
            </div>
            {goals.length === 0 && <p className="text-sm text-slate-500">Noch keine Ziele.</p>}
            <ul className="flex flex-col gap-1.5">
              {goals.map((goal) => {
                const late = !goal.doneAt && goal.due !== '' && goal.due < today
                return (
                  <li
                    key={goal.id}
                    className={`flex flex-wrap items-center gap-1.5 rounded-lg border p-2 ${
                      goal.doneAt ? 'border-emerald-700/60 bg-emerald-900/20' : late ? 'border-amber-600/70 bg-amber-900/20' : 'border-slate-700 bg-slate-800/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-emerald-500"
                      aria-label="Erreicht"
                      checked={goal.doneAt !== ''}
                      onChange={() => set(toggleGoal(profile, goal.id, today))}
                    />
                    <input
                      className={`${inputClass} min-w-40 flex-1 ${goal.doneAt ? 'text-slate-400 line-through' : ''}`}
                      aria-label="Ziel"
                      placeholder="z. B. 10 Pässe mit links ohne Fehler"
                      value={goal.text}
                      onChange={(e) => set(updateGoal(profile, goal.id, { text: e.target.value }))}
                    />
                    {goal.doneAt ? (
                      <span className="text-xs text-emerald-300">erreicht am {formatDate(goal.doneAt)}</span>
                    ) : (
                      <label className={`flex items-center gap-1 text-xs ${late ? 'text-amber-300' : 'text-slate-400'}`}>
                        bis
                        <input
                          type="date"
                          className={`${inputClass} py-1 text-xs`}
                          aria-label="Bis wann"
                          value={goal.due}
                          onChange={(e) => set(updateGoal(profile, goal.id, { due: e.target.value }))}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className={dangerButtonClass}
                      aria-label="Ziel löschen"
                      title="Ziel löschen"
                      onClick={() => set(removeGoal(profile, goal.id))}
                    >
                      <TrashIcon />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
          <ObservationList profile={profile} today={today} onChange={set} />
          <TalkList team={team} player={player} profile={profile} today={today} onChange={set} />
          <RatingList profile={profile} today={today} onChange={set} />
          <p className="text-xs text-slate-500">
            Wird mit dem Kader über Google Drive abgeglichen (wenn verbunden) und kommt in die Sicherungsdatei.
          </p>
        </div>
        <div className="flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
