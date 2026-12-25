import { useState } from 'react'
import { addObservation, MAX_OBSERVATION_TEXT, MAX_OBSERVATIONS, removeObservation, sortedObservations, updateObservation, type PlayerProfile } from '../teams/playerProfile'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

/** Shown before "Alle zeigen" */
const FIRST = 5

/** "Beobachtungen" in the player profile: dated notes, also written during a training. */
export function ObservationList({ profile, today, onChange }: { profile: PlayerProfile; today: string; onChange: (profile: PlayerProfile) => void }) {
  const [all, setAll] = useState(false)
  const list = sortedObservations(profile.observations)
  const shown = all ? list : list.slice(0, FIRST)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-200">
          Beobachtungen <span className="font-normal text-slate-400">· {list.length}</span>
        </h3>
        <button type="button" className={buttonClass} disabled={list.length >= MAX_OBSERVATIONS} onClick={() => onChange(addObservation(profile, today) ?? profile)}>
          + Beobachtung
        </button>
      </div>
      {list.length === 0 && <p className="text-sm text-slate-500">Noch keine. Beim Training geht es auch mit „📝 Notiz“ → „👤 Zu Spieler“.</p>}
      <ul className="flex flex-col gap-1.5">
        {shown.map((o) => (
          <li key={o.id} className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800/40 p-2">
            <div className="flex items-center justify-between gap-2">
              <input type="date" className={`${inputClass} py-1 text-xs`} aria-label="Datum der Beobachtung" value={o.date} onChange={(e) => e.target.value && onChange(updateObservation(profile, o.id, { date: e.target.value }))} />
              <button
                type="button"
                className={dangerButtonClass}
                aria-label="Beobachtung löschen"
                title="Beobachtung löschen"
                onClick={() => (!o.text.trim() || window.confirm('Diese Beobachtung löschen?')) && onChange(removeObservation(profile, o.id))}
              >
                <TrashIcon />
              </button>
            </div>
            <textarea
              className={`${inputClass} min-h-16`}
              aria-label="Beobachtung"
              placeholder="z. B. heute stark im Zweikampf, hat viel gesprochen"
              maxLength={MAX_OBSERVATION_TEXT}
              value={o.text}
              onChange={(e) => onChange(updateObservation(profile, o.id, { text: e.target.value }))}
            />
          </li>
        ))}
      </ul>
      {list.length > FIRST && (
        <button type="button" className={`${buttonClass} self-start`} onClick={() => setAll(!all)}>
          {all ? 'Nur die letzten zeigen' : `Alle ${list.length} zeigen`}
        </button>
      )}
    </div>
  )
}
