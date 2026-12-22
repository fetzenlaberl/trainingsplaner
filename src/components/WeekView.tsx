import { listAttendance } from '../teams/attendanceDb'
import type { Attendance } from '../teams/attendance'
import { dayLoad, loadEntries } from '../teams/load'
import { CalendarButton } from './CalendarButton'
import { matchEvent, sessionEvent } from '../export/calendar'
import type { Match } from '../teams/match'
import { listMatches } from '../teams/matchDb'
import { listTeams } from '../teams/teamDb'
import { useEffect, useState } from 'react'
import { totalMinutes, type TrainingSession } from '../sessions/session'
import { listDayIntensities, setDayIntensity } from '../sessions/dayDb'
import { useCloudRevision } from '../cloud/cloudSync'
import {
  addDays,
  isoWeek,
  kindInfo,
  MAX_INTENSITY,
  MIN_INTENSITY,
  SESSION_KINDS,
  sessionsOnDay,
  toIsoDate,
  WEEKDAY_NAMES,
  weekDays,
} from '../sessions/week'
import { loadLastImport, saveLastImport } from '../sessions/planImportSettings'
import { PlanImportDialog } from './PlanImportDialog'
import { DeleteSessionsDialog } from './DeleteSessionsDialog'
import type { ImportResult } from '../sessions/planImport'
import { WeekFocusBar } from './SeasonView'
import { buttonClass } from './ui'

interface WeekViewProps {
  sessions: TrainingSession[]
  onOpen: (sessionId: string) => void
  onCreate: (date: string) => void
  /** Stores new or changed sessions (same id = replaced); without it there is no plan import (phone) */
  onImport?: (sessions: TrainingSession[]) => void
  /** Deletes sessions (import updates, taking back the last import, "Einheiten löschen") */
  onDeleteMany?: (ids: string[]) => void
  /** Week shown first (any day of it); default today */
  startDate?: string
  /** Copies the sessions of the week `from` to the week `to` (Mondays); returns how many. Without it there is no copying (phone) */
  onCopyWeek?: (from: string, to: string) => number
}

function formatDay(date: string): string {
  const [, m, d] = date.split('-')
  return `${d}.${m}.`
}

/** Color from green (light) over yellow to red (hard) for an intensity of 1–10. */
function intensityColor(value: number): string {
  const hue = 120 - ((value - MIN_INTENSITY) / (MAX_INTENSITY - MIN_INTENSITY)) * 120
  return `hsl(${hue} 70% 40%)`
}

/** Week overview: sessions per day as colored cards and the intensity of each day. */
export function WeekView({ sessions, onOpen, onCreate, onImport, onDeleteMany, startDate, onCopyWeek }: WeekViewProps) {
  // Determined once when the view opens.
  const [today] = useState(() => toIsoDate(new Date()))
  const [anchor, setAnchor] = useState(startDate ?? today)
  const [intensities, setIntensities] = useState<Map<string, number>>(new Map())
  const cloudRevision = useCloudRevision()
  const days = weekDays(anchor)
  const [importing, setImporting] = useState(false)
  const [copying, setCopying] = useState(false)
  const [deleting, setDeleting] = useState(false)
  /** Sessions removed with "Einheiten löschen", for taking it back while the page is open */
  const [lastDeleted, setLastDeleted] = useState<TrainingSession[]>([])
  const [lastImport, setLastImport] = useState(loadLastImport)
  const [matches, setMatches] = useState<{ match: Match; teamName: string }[]>([])
  const [attendances, setAttendances] = useState<Attendance[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all([listMatches(), listTeams(), listAttendance()]).then(
      ([all, teams, attendance]) => {
        if (cancelled) return
        setAttendances(attendance)
        const names = new Map(teams.map((t) => [t.id, t.name]))
        setMatches(all.filter((m) => names.has(m.teamId)).map((match) => ({ match, teamName: names.get(match.teamId)! })))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])

  // Measured load (exertion × minutes) of the shown days, all teams together.
  const entries = loadEntries(
    attendances,
    sessions,
    matches.map((m) => m.match),
  )

  /** Sessions and matches of the shown week as calendar events. */
  function weekEvents() {
    const inWeek = (date: string) => date >= days[0] && date <= days[6]
    return [
      ...sessions.filter((s) => !s.template && inWeek(s.date)).map(sessionEvent),
      ...matches.filter(({ match }) => inWeek(match.date)).map(({ match, teamName }) => matchEvent(match, teamName)),
    ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  }
  // Only sessions of the last import that still exist can be taken back.
  const undoIds = lastImport.added.filter((id) => sessions.some((s) => s.id === id))
  const undoCount = undoIds.length + lastImport.previous.length

  function handleImport(result: ImportResult) {
    const byId = new Map(sessions.map((s) => [s.id, s]))
    const previous = [...result.updated.map((s) => s.id), ...result.removed].flatMap((id) => byId.get(id) ?? [])
    const changed = [...result.added, ...result.updated]
    if (changed.length > 0) onImport?.(changed)
    if (result.removed.length > 0) onDeleteMany?.(result.removed)
    const last = { added: result.added.map((s) => s.id), previous }
    saveLastImport(last)
    setLastImport(last)
    setImporting(false)
    const first = changed.map((s) => s.date).sort()[0]
    if (first) setAnchor(first)
  }

  function handleUndoImport() {
    const parts = [
      undoIds.length > 0 && `${undoIds.length} neue Termine wieder entfernen`,
      lastImport.previous.length > 0 && `${lastImport.previous.length} geänderte oder entfernte Termine zurückholen`,
    ].filter(Boolean)
    if (!window.confirm(`Letzten Import rückgängig machen: ${parts.join(' und ')}?`)) return
    if (undoIds.length > 0) onDeleteMany?.(undoIds)
    if (lastImport.previous.length > 0) onImport?.(lastImport.previous)
    saveLastImport({ added: [], previous: [] })
    setLastImport({ added: [], previous: [] })
  }

  function handleDelete(ids: string[]) {
    const remove = new Set(ids)
    setLastDeleted(sessions.filter((s) => remove.has(s.id)))
    onDeleteMany?.(ids)
    setDeleting(false)
  }

  function handleUndoDelete() {
    onImport?.(lastDeleted)
    setLastDeleted([])
  }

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

  function changeIntensity(date: string, value: number | null) {
    setIntensities((map) => {
      const next = new Map(map)
      if (value === null) next.delete(date)
      else next.set(date, value)
      return next
    })
    setDayIntensity(date, value).catch((err) => {
      console.error(err)
      window.alert('Die Intensität konnte nicht gespeichert werden.')
    })
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-auto p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => setAnchor(addDays(anchor, -7))}>
          ← Vorherige
        </button>
        <button type="button" className={buttonClass} onClick={() => setAnchor(today)}>
          Heute
        </button>
        <button type="button" className={buttonClass} onClick={() => setAnchor(addDays(anchor, 7))}>
          Nächste →
        </button>
        <h2 className="ml-2 text-base font-semibold text-white">
          KW {isoWeek(days[0])} · {formatDay(days[0])} – {formatDay(days[6])}
          {days[6].slice(0, 4)}
        </h2>
        {onImport && (
          <button type="button" className={buttonClass} onClick={() => setImporting(true)}>
            📥 Plan importieren
          </button>
        )}
        {onCopyWeek && (
          <button type="button" className={buttonClass} onClick={() => setCopying(true)} title="Alle Einheiten dieser Woche in eine andere Woche kopieren">
            ⧉ Woche kopieren …
          </button>
        )}
        <CalendarButton
          events={weekEvents}
          fileName={`Woche KW${isoWeek(days[0])}.ics`}
          label="📅 Woche exportieren"
          title="Alle Einheiten und Spiele dieser Woche als Kalender-Datei (.ics) – für Google-, Apple- oder Outlook-Kalender"
        />
        {onImport && onDeleteMany && undoCount > 0 && (
          <button
            type="button"
            className={buttonClass}
            onClick={handleUndoImport}
            title="Neue Termine des letzten Imports entfernen, geänderte und entfernte wiederherstellen"
          >
            ↶ Import rückgängig ({undoCount})
          </button>
        )}
        {onDeleteMany && (
          <button
            type="button"
            className={buttonClass}
            onClick={() => setDeleting(true)}
            title="Mehrere Einheiten auf einmal löschen (Woche, Zeitraum, Art, Mannschaft)"
          >
            🗑 Einheiten löschen …
          </button>
        )}
        {onImport && lastDeleted.length > 0 && (
          <button type="button" className={buttonClass} onClick={handleUndoDelete} title="Die eben gelöschten Einheiten wiederherstellen">
            ↶ Löschen rückgängig ({lastDeleted.length})
          </button>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {SESSION_KINDS.map((k) => (
            <span key={k.key} className="flex items-center gap-1 text-xs text-slate-400">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: k.color }} />
              {k.name}
            </span>
          ))}
        </div>
      </div>

      <WeekFocusBar monday={days[0]} />

      <div className="grid min-w-[56rem] grid-cols-7 gap-2">
        {days.map((date, i) => {
          const daySessions = sessionsOnDay(sessions, date)
          const intensity = intensities.get(date) ?? null
          return (
            <div
              key={date}
              className={`flex min-h-64 flex-col gap-2 rounded-xl border bg-slate-900 p-2 ${
                date === today ? 'border-emerald-500' : 'border-slate-700'
              }`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-white">{WEEKDAY_NAMES[i]}</span>
                <span className="text-xs text-slate-400">{formatDay(date)}</span>
              </div>

              <div className="flex flex-1 flex-col gap-1.5">
                {daySessions.map((s) => {
                  const kind = kindInfo(s.kind)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpen(s.id)}
                      title={`${kind.name} öffnen`}
                      className="flex flex-col rounded-lg px-2 py-1.5 text-left text-white shadow hover:brightness-110"
                      style={{ backgroundColor: kind.color }}
                    >
                      <span className="text-xs font-semibold opacity-90">
                        {s.startTime || '–'} · {kind.name}
                      </span>
                      <span className="text-sm font-medium break-words">{s.title || 'Ohne Titel'}</span>
                      {s.blocks.length > 0 && <span className="text-xs opacity-80">{totalMinutes(s)} min</span>}
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={() => onCreate(date)}
                  className="rounded-lg border border-dashed border-slate-600 py-1.5 text-sm text-slate-400 hover:border-slate-400 hover:text-slate-200"
                >
                  + Einheit
                </button>
              </div>

              <label className="flex flex-col gap-1 text-xs text-slate-400">
                Intensität
                <select
                  className="min-h-9 rounded-md border border-slate-600 px-1 text-sm font-semibold text-white"
                  style={{ backgroundColor: intensity === null ? 'var(--color-slate-800)' : intensityColor(intensity) }}
                  value={intensity ?? ''}
                  onChange={(e) => changeIntensity(date, e.target.value === '' ? null : Number(e.target.value))}
                >
                  <option value="">Ruhetag / –</option>
                  {Array.from({ length: MAX_INTENSITY }, (_, n) => n + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {dayLoad(entries, date) > 0 && (
                <p className="text-xs text-slate-400" title="Gemessene Belastung: Anstrengung × Minuten, Schnitt der Spieler (aus Anwesenheit und Spielberichten)">
                  Gemessen: <span className="font-semibold text-slate-200">{dayLoad(entries, date)}</span> AU
                </p>
              )}
            </div>
          )
        })}
      </div>
      {copying && onCopyWeek && (
        <CopyWeekDialog
          from={days[0]}
          count={days.reduce((n, d) => n + sessionsOnDay(sessions, d).length, 0)}
          intensities={days.flatMap((d, i) => (intensities.has(d) ? [{ day: i, value: intensities.get(d)! }] : []))}
          onClose={() => setCopying(false)}
          onCopy={(to, withIntensities) => {
            const n = onCopyWeek(days[0], to)
            if (withIntensities) weekDays(to).forEach((d, i) => intensities.has(days[i]) && changeIntensity(d, intensities.get(days[i])!))
            setCopying(false)
            setAnchor(to)
            if (n === 0 && !withIntensities) window.alert('In dieser Woche gibt es keine Einheiten zum Kopieren.')
          }}
        />
      )}
      {deleting && (
        <DeleteSessionsDialog
          sessions={sessions}
          from={days[0]}
          to={days[6]}
          onDelete={handleDelete}
          onClose={() => setDeleting(false)}
        />
      )}
      {importing && (
        <PlanImportDialog existing={sessions} onTake={handleImport} onClose={() => setImporting(false)} />
      )}
    </div>
  )
}

interface CopyWeekDialogProps {
  /** Monday of the week being copied */
  from: string
  count: number
  intensities: { day: number; value: number }[]
  onClose: () => void
  onCopy: (to: string, withIntensities: boolean) => void
}

/** Choose the week the sessions (and optionally the day intensities) are copied to. */
function CopyWeekDialog({ from, count, intensities, onClose, onCopy }: CopyWeekDialogProps) {
  const [to, setTo] = useState(() => addDays(from, 7))
  const [withIntensities, setWithIntensities] = useState(intensities.length > 0)
  const target = weekDays(to)[0]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Woche kopieren" className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-slate-600 bg-slate-900 p-5 shadow-2xl">
        <h2 className="text-lg font-semibold text-white">Woche kopieren</h2>
        <p className="text-sm text-slate-400">
          {count} Einheit{count === 1 ? '' : 'en'} der KW {isoWeek(from)} werden an denselben Wochentagen in die gewählte Woche kopiert (mit allen Blöcken). Was dort schon steht, bleibt.
        </p>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          In die Woche vom
          <input type="date" className="min-h-10 rounded-md border border-slate-600 bg-slate-800 px-2 text-white" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
          <span className="text-slate-400">KW {isoWeek(target)}</span>
        </label>
        {intensities.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={withIntensities} onChange={(e) => setWithIntensities(e.target.checked)} />
            Intensitäten der Tage mitkopieren
          </label>
        )}
        {target === from && <p className="text-sm text-amber-300">Das ist dieselbe Woche.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            disabled={target === from || (count === 0 && !withIntensities)}
            onClick={() => onCopy(target, withIntensities)}
          >
            Kopieren
          </button>
        </div>
      </div>
    </div>
  )
}
