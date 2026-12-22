import { useEffect, useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { todayIso } from '../store/drillHelpers'
import {
  ABSENCE_KINDS,
  coversDay,
  createAbsence,
  endAbsence,
  MAX_ABSENCES,
  removeAbsence,
  sortedAbsences,
  updateAbsence,
  type Absence,
  type AbsenceKind,
} from '../teams/absence'
import { playerLabel, type TeamPlayer } from '../teams/team'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

/** Absences of one player: kind, from, until (or open) and a short note. Saved with the squad straight away. */
export function AbsenceDialog({
  player,
  onChange,
  onClose,
}: {
  player: TeamPlayer
  onChange: (absences: Absence[]) => void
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

  const absences = player.absences ?? []
  const today = todayIso()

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
        aria-labelledby="absence-title"
        className="flex max-h-full w-full max-w-2xl flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="absence-title" className="text-base font-semibold text-white">
            {playerLabel(player) || 'Spieler'} <span className="font-normal text-slate-400">· Ausfälle</span>
          </h2>
          <button
            type="button"
            className={buttonClass}
            disabled={absences.length >= MAX_ABSENCES}
            onClick={() => onChange([...absences, createAbsence(today)])}
          >
            + Ausfall
          </button>
        </div>
        <div className="-mx-3 flex min-h-0 flex-col gap-2 overflow-y-auto px-3">
          {absences.length === 0 && (
            <p className="text-sm text-slate-400">Kein Ausfall eingetragen. Mit „+ Ausfall“ ab heute eintragen.</p>
          )}
          {sortedAbsences(absences).map((absence) => {
            const now = coversDay(absence, today)
            const past = absence.until !== null && absence.until < today
            return (
              <div
                key={absence.id}
                className={`flex flex-wrap items-center gap-1.5 rounded-lg border p-2 ${
                  now ? 'border-violet-600/70 bg-violet-900/20' : past ? 'border-slate-700 bg-slate-800/20 opacity-75' : 'border-slate-700 bg-slate-800/40'
                }`}
              >
                <select
                  className={inputClass}
                  aria-label="Art"
                  value={absence.kind}
                  onChange={(e) => onChange(updateAbsence(absences, absence.id, { kind: e.target.value as AbsenceKind }))}
                >
                  {ABSENCE_KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.icon} {k.name}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1 text-xs text-slate-400">
                  von
                  <input
                    type="date"
                    className={inputClass}
                    aria-label="Von"
                    value={absence.from}
                    onChange={(e) => e.target.value && onChange(updateAbsence(absences, absence.id, { from: e.target.value }))}
                  />
                </label>
                <label className="flex items-center gap-1 text-xs text-slate-400">
                  bis
                  <input
                    type="date"
                    className={inputClass}
                    aria-label="Bis"
                    value={absence.until ?? ''}
                    min={absence.from}
                    onChange={(e) => onChange(updateAbsence(absences, absence.id, { until: e.target.value || null }))}
                  />
                </label>
                {absence.until === null && <span className="text-xs text-violet-300">offen</span>}
                <input
                  className={`${inputClass} min-w-32 flex-1`}
                  aria-label="Notiz"
                  placeholder="Notiz, z. B. Knöchel"
                  maxLength={200}
                  value={absence.note}
                  onChange={(e) => onChange(updateAbsence(absences, absence.id, { note: e.target.value }))}
                />
                {now && (
                  <button
                    type="button"
                    className={`${buttonClass} text-emerald-300`}
                    title="Ausfall endet gestern – ab heute wieder dabei"
                    onClick={() => onChange(endAbsence(absences, absence.id, today))}
                  >
                    Wieder fit
                  </button>
                )}
                <button
                  type="button"
                  className={dangerButtonClass}
                  aria-label="Ausfall löschen"
                  title="Ausfall löschen"
                  onClick={() => onChange(removeAbsence(absences, absence.id))}
                >
                  <TrashIcon />
                </button>
              </div>
            )
          })}
        </div>
        <p className="text-xs text-slate-500">
          Wird mit dem Kader über Google Drive abgeglichen (wenn verbunden). Notiz kurz und sachlich halten (keine Diagnosen).
        </p>
        <div className="flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
