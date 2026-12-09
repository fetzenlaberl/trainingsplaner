import { useEffect, useState } from 'react'
import { useCloudRevision } from '../cloud/cloudSync'
import { listDayIntensities } from '../sessions/dayDb'
import {
  emptyFocus,
  loadInfo,
  MAX_THEME_LENGTH,
  MAX_WEEK_NOTES,
  mondayOf,
  SEASON_LENGTHS,
  seasonWeeks,
  WEEK_LOADS,
  weekSummary,
  type WeekFocus,
  type WeekLoad,
} from '../sessions/season'
import type { TrainingSession } from '../sessions/session'
import { addDays, isoWeek, kindInfo, MAX_INTENSITY, MIN_INTENSITY, toIsoDate, WEEKDAY_NAMES } from '../sessions/week'
import { listWeekFoci, saveWeekFocus } from '../sessions/weekDb'
import { buttonClass, inputClass } from './ui'

// Season planning: the focus of each week (theme, load, note) in the week view, and an overview
// of several weeks with their sessions.

const LENGTH_KEY = 'trainingsplaner.seasonWeeks'

function reportError(err: unknown) {
  console.error(err)
  window.alert('Der Wochenschwerpunkt konnte nicht gespeichert werden.')
}

/** Week foci by Monday, reloaded after a Google Drive sync; `change` stores one. */
function useWeekFoci() {
  const [foci, setFoci] = useState<Map<string, WeekFocus>>(new Map())
  const cloudRevision = useCloudRevision()
  useEffect(() => {
    let cancelled = false
    listWeekFoci().then(
      (list) => {
        if (!cancelled) setFoci(new Map(list.map((w) => [w.id, w])))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])
  function change(monday: string, edit: Partial<Omit<WeekFocus, 'id' | 'updatedAt'>>) {
    const focus: WeekFocus = { ...(foci.get(monday) ?? emptyFocus(monday)), ...edit, updatedAt: Date.now() }
    saveWeekFocus(focus).catch(reportError)
    setFoci((map) => new Map(map).set(monday, focus))
  }
  return { foci, change }
}

function formatDay(date: string): string {
  const [, m, d] = date.split('-')
  return `${d}.${m}.`
}

function LoadButtons({ value, onChange }: { value: WeekLoad | null; onChange: (load: WeekLoad | null) => void }) {
  return (
    <div role="group" aria-label="Belastung" className="flex gap-1">
      {WEEK_LOADS.map((l) => (
        <button
          key={l.key}
          type="button"
          aria-pressed={value === l.key}
          onClick={() => onChange(value === l.key ? null : l.key)}
          className={`min-h-9 rounded-md px-2.5 text-sm font-semibold ${value === l.key ? 'text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          style={value === l.key ? { backgroundColor: l.color } : undefined}
          title={`Belastung ${l.name} (nochmal tippen = keine Angabe)`}
        >
          {l.name}
        </button>
      ))}
    </div>
  )
}

/** Focus of one week (theme, load, note), above the days of the week view. */
export function WeekFocusBar({ monday }: { monday: string }) {
  const { foci, change } = useWeekFoci()
  const focus = foci.get(monday) ?? emptyFocus(monday)
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 p-2">
      <span className="text-sm font-semibold text-white">Schwerpunkt</span>
      <input
        className={`${inputClass} w-56`}
        aria-label="Thema der Woche"
        placeholder="Thema, z. B. Pressing"
        maxLength={MAX_THEME_LENGTH}
        value={focus.theme}
        onChange={(e) => change(monday, { theme: e.target.value })}
      />
      <span className="text-sm text-slate-400">Belastung</span>
      <LoadButtons value={focus.load} onChange={(load) => change(monday, { load })} />
      <input
        className={`${inputClass} min-w-48 flex-1`}
        aria-label="Notiz zur Woche"
        placeholder="Notiz zur Woche (optional)"
        maxLength={MAX_WEEK_NOTES}
        value={focus.notes}
        onChange={(e) => change(monday, { notes: e.target.value })}
      />
    </div>
  )
}

/** Color from green (light) to red (hard) for a day intensity, faint as a cell background. */
function intensityTint(value: number): string {
  const hue = 120 - ((value - MIN_INTENSITY) / (MAX_INTENSITY - MIN_INTENSITY)) * 120
  return `hsl(${hue} 60% 30% / 0.55)`
}

function loadLength(): number {
  const v = Number(localStorage.getItem(LENGTH_KEY))
  return SEASON_LENGTHS.includes(v) ? v : 8
}

interface SeasonViewProps {
  sessions: TrainingSession[]
  /** Opens the week view at the week of this Monday */
  onOpenWeek: (monday: string) => void
}

/** Overview of several weeks: focus (theme, load) and the sessions of each day. */
export function SeasonView({ sessions, onOpenWeek }: SeasonViewProps) {
  const [today] = useState(() => toIsoDate(new Date()))
  const [start, setStart] = useState(() => mondayOf(today))
  const [length, setLength] = useState(loadLength)
  const [intensities, setIntensities] = useState<Map<string, number>>(new Map())
  const { foci, change } = useWeekFoci()
  const cloudRevision = useCloudRevision()
  const weeks = seasonWeeks(start, length)
  const thisWeek = mondayOf(today)

  useEffect(() => {
    let cancelled = false
    listDayIntensities().then(
      (list) => {
        if (!cancelled) setIntensities(new Map(list.map((d) => [d.id, d.intensity])))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])

  function changeLength(value: number) {
    setLength(value)
    try {
      localStorage.setItem(LENGTH_KEY, String(value))
    } catch {
      // not remembered
    }
  }

  const last = weeks[weeks.length - 1]
  return (
    <div className="flex h-full flex-col gap-3 overflow-auto p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => setStart(addDays(start, -7 * length))}>
          ← Frühere
        </button>
        <button type="button" className={buttonClass} onClick={() => setStart(thisWeek)}>
          Ab heute
        </button>
        <button type="button" className={buttonClass} onClick={() => setStart(addDays(start, 7 * length))}>
          Spätere →
        </button>
        <label className="flex items-center gap-2 text-sm text-slate-400">
          Ab Woche
          <input type="date" className={inputClass} value={start} onChange={(e) => e.target.value && setStart(mondayOf(e.target.value))} />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-400">
          Wochen
          <select className={inputClass} value={length} onChange={(e) => changeLength(Number(e.target.value))}>
            {SEASON_LENGTHS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <h2 className="ml-2 text-base font-semibold text-white">
          KW {isoWeek(start)} – KW {isoWeek(last)} · {formatDay(start)}
          {start.slice(0, 4)} – {formatDay(addDays(last, 6))}
          {addDays(last, 6).slice(0, 4)}
        </h2>
      </div>

      <table className="w-full min-w-[60rem] border-separate border-spacing-y-1 text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th className="px-2 font-normal">Woche</th>
            <th className="px-2 font-normal">Thema</th>
            <th className="px-2 font-normal">Belastung</th>
            {WEEKDAY_NAMES.map((d) => (
              <th key={d} className="w-14 px-1 text-center font-normal">
                {d.slice(0, 2)}
              </th>
            ))}
            <th className="px-2 font-normal">Einheiten</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {weeks.map((monday) => {
            const focus = foci.get(monday) ?? emptyFocus(monday)
            const summary = weekSummary(sessions, monday)
            const current = monday === thisWeek
            return (
              <tr key={monday} className="bg-slate-900">
                <td className={`rounded-l-lg border-y border-l px-2 py-1.5 whitespace-nowrap ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                  <div className="font-semibold text-white">KW {isoWeek(monday)}</div>
                  <div className="text-xs text-slate-400">
                    {formatDay(monday)} – {formatDay(addDays(monday, 6))}
                  </div>
                </td>
                <td className={`border-y px-2 py-1.5 ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                  <input
                    className={`${inputClass} w-full min-w-40`}
                    aria-label={`Thema KW ${isoWeek(monday)}`}
                    placeholder="Thema"
                    maxLength={MAX_THEME_LENGTH}
                    value={focus.theme}
                    title={focus.notes || undefined}
                    onChange={(e) => change(monday, { theme: e.target.value })}
                  />
                </td>
                <td className={`border-y px-2 py-1.5 ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                  <select
                    className={`${inputClass} font-semibold`}
                    aria-label={`Belastung KW ${isoWeek(monday)}`}
                    value={focus.load ?? ''}
                    style={focus.load ? { backgroundColor: loadInfo(focus.load).color, color: '#fff' } : undefined}
                    onChange={(e) => change(monday, { load: (e.target.value || null) as WeekLoad | null })}
                  >
                    <option value="">–</option>
                    {WEEK_LOADS.map((l) => (
                      <option key={l.key} value={l.key}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </td>
                {summary.days.map((day) => {
                  const intensity = intensities.get(day.date)
                  return (
                    <td key={day.date} className={`border-y px-1 py-1.5 ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                      <div
                        className={`flex h-9 flex-wrap items-center justify-center gap-0.5 rounded ${day.date === today ? 'ring-1 ring-emerald-400' : ''}`}
                        style={intensity !== undefined ? { backgroundColor: intensityTint(intensity) } : undefined}
                        title={[day.kinds.map((k) => kindInfo(k).name).join(', '), intensity !== undefined ? `Intensität ${intensity}` : ''].filter(Boolean).join(' · ') || undefined}
                      >
                        {day.kinds.map((k, i) => (
                          <span key={i} className="h-3 w-3 rounded-sm" style={{ backgroundColor: kindInfo(k).color }} />
                        ))}
                      </div>
                    </td>
                  )
                })}
                <td className={`border-y px-2 py-1.5 whitespace-nowrap text-slate-300 ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                  {summary.sessions > 0 ? `${summary.sessions} · ${summary.minutes} min` : <span className="text-slate-500">–</span>}
                </td>
                <td className={`rounded-r-lg border-y border-r px-2 py-1.5 ${current ? 'border-emerald-500' : 'border-slate-700'}`}>
                  <button type="button" className={buttonClass} onClick={() => onOpenWeek(monday)} title="Diese Woche im Wochenplan öffnen">
                    Woche →
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-xs text-slate-400">
        Farbige Kästchen = Einheiten des Tages (Farbe nach Art), Hintergrund = Intensität des Tages. Thema und Belastung kannst du hier oder oben im Wochenplan eintragen.
      </p>
    </div>
  )
}
