import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { LibraryEntry } from '../library/library'
import { seriesProgress, sortSeries, type DrillSeries } from '../library/series'
import { listSeries } from '../library/seriesDb'
import { formatDate, type TrainingSession } from '../sessions/session'
import { todayIso } from '../store/drillHelpers'
import { buttonClass } from './ui'

/** What the session editor adds: the chosen steps' drills with the series' note. */
export interface SeriesPick {
  entry: LibraryEntry
  note: string
}

/**
 * "+ Reihe" in a session: choose a series, then the next step (suggested from the sessions so far)
 * or all steps.
 */
export function SeriesAddDialog({
  entries,
  sessions,
  session,
  onAdd,
  onClose,
}: {
  entries: LibraryEntry[]
  sessions: TrainingSession[]
  /** The session being planned (does not count for the suggestion) */
  session: TrainingSession
  onAdd: (picks: SeriesPick[]) => void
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

  const [all, setAll] = useState<DrillSeries[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [stepIndex, setStepIndex] = useState<number | null>(null)
  useEffect(() => {
    listSeries().then(
      (list) => setAll(sortSeries(list)),
      (err) => {
        console.error(err)
        setAll([])
      },
    )
  }, [])

  const byId = new Map(entries.map((e) => [e.id, e]))
  // The day of the session counts as "today" for the suggestion (planning ahead works too).
  const today = session.date || todayIso()
  const open = all?.find((s) => s.id === openId) ?? null
  const progress = open ? seriesProgress(open, sessions, today, session.id) : null
  const chosen = stepIndex ?? progress?.next ?? null

  const pick = (series: DrillSeries, index: number): SeriesPick | null => {
    const step = series.steps[index]
    const entry = step && byId.get(step.entryId)
    if (!entry) return null
    const head = `Reihe „${series.title || 'Ohne Namen'}“, Schritt ${index + 1}/${series.steps.length}`
    return { entry, note: step.note.trim() ? `${head}: ${step.note.trim()}` : head }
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
        aria-labelledby="series-add-title"
        className="flex max-h-full w-full max-w-xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="series-add-title" className="text-base font-semibold text-white">
          {open ? (
            <>
              <button type="button" className="mr-2 text-slate-400 hover:text-white" aria-label="Zurück zu allen Reihen" onClick={() => setOpenId(null)}>
                ←
              </button>
              {open.title || 'Ohne Namen'}
            </>
          ) : (
            'Reihe einfügen'
          )}
        </h2>
        <div className="-mx-3 flex min-h-0 flex-col gap-1.5 overflow-y-auto px-3">
          {all === null && <p className="text-sm text-slate-400">Wird geladen …</p>}
          {all?.length === 0 && <p className="text-sm text-slate-400">Noch keine Reihe. Reihen legst du in der Bibliothek unter „📚 Reihen“ an.</p>}
          {!open &&
            all?.map((s) => {
              const p = seriesProgress(s, sessions, today, session.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.steps.length === 0}
                  onClick={() => {
                    setOpenId(s.id)
                    setStepIndex(null)
                  }}
                  className="flex min-h-12 flex-col rounded-lg bg-slate-800 px-3 py-2 text-left hover:bg-slate-700 disabled:opacity-50"
                >
                  <span className="font-semibold text-white">{s.title || 'Ohne Namen'}</span>
                  <span className="text-xs text-slate-400">
                    {s.steps.length === 0
                      ? 'noch keine Schritte'
                      : p.next === null
                        ? `Reihe durch (${s.steps.length} Schritte)`
                        : `als Nächstes: Schritt ${p.next + 1}/${s.steps.length} · ${byId.get(s.steps[p.next].entryId)?.drill.title ?? 'Übung fehlt'}`}
                  </span>
                </button>
              )
            })}
          {open && progress && (
            <ol className="flex flex-col gap-1.5" role="radiogroup" aria-label="Schritt">
              {open.steps.map((step, i) => {
                const entry = byId.get(step.entryId)
                const p = progress.steps[i]
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={chosen === i}
                      disabled={!entry}
                      onClick={() => setStepIndex(i)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left ${
                        chosen === i ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      } disabled:opacity-50`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-950/40 text-sm font-bold">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{entry ? entry.drill.title || 'Ohne Titel' : 'Übung nicht mehr in der Bibliothek'}</span>
                        <span className="block truncate text-xs opacity-80">
                          {[
                            p.lastDate ? `zuletzt ${formatDate(p.lastDate)}` : 'noch nicht trainiert',
                            p.plannedDate ? `geplant ${formatDate(p.plannedDate)}` : '',
                            progress.next === i ? 'als Nächstes dran' : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          {open && (
            <>
              <button
                type="button"
                className={buttonClass}
                onClick={() => onAdd(open.steps.map((_, i) => pick(open, i)).filter((x): x is SeriesPick => x !== null))}
              >
                Alle Schritte einfügen
              </button>
              <button
                type="button"
                className={`${buttonClass} bg-emerald-700 text-white hover:bg-emerald-600`}
                disabled={chosen === null || !pick(open, chosen)}
                onClick={() => {
                  const p = chosen !== null ? pick(open, chosen) : null
                  if (p) onAdd([p])
                }}
              >
                {chosen === null ? 'Schritt wählen' : `Schritt ${chosen + 1} einfügen`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
