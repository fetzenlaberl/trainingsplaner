import { useState } from 'react'
import { dateText, type ScoutPlayer } from '../../scouting/scout'
import { agoText, DEFAULT_STALE_WEEKS, STALE_WEEKS, staleScouts } from '../../scouting/scoutVideo'
import { inputClass } from '../ui'

const KEY = 'trainingsplaner.scoutStaleWeeks'
const SHOWN = 6

function loadWeeks(): number {
  try {
    const v = Number(localStorage.getItem(KEY))
    return (STALE_WEEKS as readonly number[]).includes(v) ? v : DEFAULT_STALE_WEEKS
  } catch {
    return DEFAULT_STALE_WEEKS
  }
}

/** "⏰ Lange nicht gesichtet": players still of interest nobody watched for weeks and with nothing planned. */
export function ScoutStale({ players, today, onOpen }: { players: ScoutPlayer[]; today: string; onOpen: (id: string) => void }) {
  const [weeks, setWeeks] = useState(loadWeeks)
  const [all, setAll] = useState(false)
  const list = staleScouts(players, today, weeks)
  const choose = (
    <select
      className={`${inputClass} !min-h-8 py-0 text-xs`}
      aria-label="Ab wie vielen Wochen erinnern"
      value={weeks}
      onChange={(e) => {
        const w = Number(e.target.value)
        setWeeks(w)
        try {
          localStorage.setItem(KEY, String(w))
        } catch {
          // storage blocked: the choice lasts until the page is closed
        }
      }}
    >
      {STALE_WEEKS.map((w) => (
        <option key={w} value={w}>
          ab {w} Wochen
        </option>
      ))}
    </select>
  )
  if (!list.length) return null
  const shown = all ? list : list.slice(0, SHOWN)
  return (
    <section aria-label="Lange nicht gesichtet" className="flex flex-col gap-2 rounded-xl border border-amber-700/50 bg-amber-950/20 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <b className="flex-1 text-sm text-amber-200">
          ⏰ Lange nicht gesichtet ({list.length})
        </b>
        {choose}
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {shown.map((s) => (
          <li key={s.player.id}>
            <button
              type="button"
              className="flex min-h-9 items-center gap-1 rounded-full bg-slate-800 px-3 text-sm text-slate-100 hover:bg-slate-700"
              title={s.last ? `zuletzt gesichtet am ${dateText(s.last)}` : 'noch keine Sichtung'}
              onClick={() => onOpen(s.player.id)}
            >
              <span className="font-semibold">{s.player.name}</span>
              <span className="text-xs text-slate-400">{s.last ? agoText(s.days) : 'noch nie'}</span>
            </button>
          </li>
        ))}
        {list.length > SHOWN && (
          <li>
            <button type="button" className="min-h-9 rounded-full px-3 text-sm text-slate-300 hover:bg-slate-800" onClick={() => setAll(!all)}>
              {all ? 'weniger' : `+ ${list.length - SHOWN} weitere`}
            </button>
          </li>
        )}
      </ul>
      <p className="text-xs text-slate-400">Nur Spieler ohne geplanten Termin, nicht „Zugesagt“ oder „Abgehakt“. Antippen öffnet den Spieler – dort „+ Sichtung“ oder im Reiter „Termine“ einplanen.</p>
    </section>
  )
}
