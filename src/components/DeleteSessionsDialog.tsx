import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { filterSessionsForDelete } from '../sessions/sessionDelete'
import { totalMinutes, type TrainingSession } from '../sessions/session'
import { kindInfo, SESSION_KINDS, type SessionKind } from '../sessions/week'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

const formatDate = (date: string) => (date ? date.split('-').reverse().join('.') : 'ohne Datum')

/**
 * Deletes several sessions at once: choose a period, kinds and team, untick single sessions,
 * then delete. Templates are never offered here.
 */
export function DeleteSessionsDialog({
  sessions,
  from: initialFrom,
  to: initialTo,
  onDelete,
  onClose,
}: {
  sessions: TrainingSession[]
  /** First day shown (YYYY-MM-DD, empty = no limit) */
  from: string
  /** Last day shown (YYYY-MM-DD, empty = no limit) */
  to: string
  onDelete: (ids: string[]) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const [from, setFrom] = useState(initialFrom)
  const [to, setTo] = useState(initialTo)
  const [kinds, setKinds] = useState<SessionKind[]>(() => SESSION_KINDS.map((k) => k.key))
  const [team, setTeam] = useState<string | null>(null)
  /** Sessions the user unticked */
  const [kept, setKept] = useState<Set<string>>(new Set())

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

  const regular = sessions.filter((s) => !s.template)
  const teams = [...new Set(regular.map((s) => s.team.trim()))].sort((a, b) => a.localeCompare(b, 'de'))
  const kindsPresent = SESSION_KINDS.filter((k) => regular.some((s) => s.kind === k.key))
  const shown = filterSessionsForDelete(regular, { from, to, kinds, team })
  const chosen = shown.filter((s) => !kept.has(s.id))
  const withBlocks = chosen.filter((s) => s.blocks.length > 0).length

  function toggleKind(kind: SessionKind) {
    setKinds((list) => (list.includes(kind) ? list.filter((k) => k !== kind) : [...list, kind]))
  }

  function handleDelete() {
    const extra = withBlocks > 0 ? `\n\n${withBlocks} davon haben schon Blöcke (geplante Übungen).` : ''
    if (!window.confirm(`${chosen.length} Einheit${chosen.length === 1 ? '' : 'en'} wirklich löschen?${extra}`)) return
    onDelete(chosen.map((s) => s.id))
  }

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
        aria-labelledby="delete-sessions-title"
        className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="delete-sessions-title" className="text-base font-semibold text-white">
          🗑 Einheiten löschen
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Von
            <input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Bis
            <input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          {teams.length > 1 && (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Mannschaft
              <select
                className={inputClass}
                value={team ?? '\u0000all'}
                onChange={(e) => setTeam(e.target.value === '\u0000all' ? null : e.target.value)}
              >
                <option value={'\u0000all'}>Alle</option>
                {teams.map((t) => (
                  <option key={t} value={t}>
                    {t || 'ohne Mannschaft'}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {kindsPresent.length > 1 && (
          <div role="group" aria-label="Arten" className="flex flex-wrap gap-1">
            {kindsPresent.map((k) => (
              <button
                key={k.key}
                type="button"
                aria-pressed={kinds.includes(k.key)}
                onClick={() => toggleKind(k.key)}
                className={`flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm ${
                  kinds.includes(k.key) ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-500'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: k.color }} />
                {k.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>
            {chosen.length} von {shown.length} ausgewählt
          </span>
          <button type="button" className="underline hover:text-white" onClick={() => setKept(new Set())}>
            alle
          </button>
          <button type="button" className="underline hover:text-white" onClick={() => setKept(new Set(shown.map((s) => s.id)))}>
            keine
          </button>
        </div>
        <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto pr-1">
          {shown.length === 0 && <li className="p-2 text-sm text-slate-400">Keine Einheiten in diesem Zeitraum.</li>}
          {shown.map((s) => (
            <li key={s.id}>
              <label
                className={`flex items-center gap-2 rounded-lg border-l-4 bg-slate-800/60 p-1.5 text-sm text-slate-200 ${
                  kept.has(s.id) ? 'opacity-50' : ''
                }`}
                style={{ borderLeftColor: kindInfo(s.kind).color }}
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-red-500"
                  checked={!kept.has(s.id)}
                  onChange={(e) =>
                    setKept((set) => {
                      const next = new Set(set)
                      if (e.target.checked) next.delete(s.id)
                      else next.add(s.id)
                      return next
                    })
                  }
                />
                <span className="w-24 shrink-0 text-xs text-slate-400">
                  {formatDate(s.date)} {s.startTime}
                </span>
                <span className="flex-1 break-words">{s.title || 'Ohne Titel'}</span>
                {s.blocks.length > 0 && (
                  <span className="text-xs text-amber-300">
                    {s.blocks.length} Blöcke · {totalMinutes(s)} min
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            disabled={chosen.length === 0}
            className={`${dangerButtonClass} bg-red-800`}
            onClick={handleDelete}
          >
            {chosen.length} löschen
          </button>
        </div>
      </div>
    </div>
  )
}
