import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { shortDay, type HomeProgram } from '../teams/homeProgram'
import type { PlanRow } from '../teams/homePlanImport'
import { dateText } from '../teams/match'
import { buttonClass } from './ui'

/** Preview of a plan read from a CSV or PDF file: tick the units to take into the programme. */
export function HomePlanDialog({ rows, program, onClose, onTake }: { rows: PlanRow[]; program: HomeProgram; onClose: () => void; onTake: (rows: PlanRow[]) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const existing = new Set((program.units ?? []).map((u) => `${u.date}|${u.title.trim().toLocaleLowerCase('de')}`))
  const fresh = rows.filter((r) => !existing.has(`${r.date}|${r.title.toLocaleLowerCase('de')}`))
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(fresh.flatMap((r, i) => (r.suggested ? [i] : []))))
  const [all, setAll] = useState(() => !fresh.some((r) => r.suggested))
  const picked = fresh.filter((_, i) => chosen.has(i))
  const first = picked.reduce((m, r) => (r.date < m ? r.date : m), program.from)
  const last = picked.reduce((m, r) => (r.date > m ? r.date : m), program.to)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggle = (i: number) =>
    setChosen((set) => {
      const next = new Set(set)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-plan-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="home-plan-title" className="text-base font-semibold text-white">
          Plan einlesen
        </h2>
        {fresh.length === 0 ? (
          <p className="text-sm text-slate-300">
            {rows.length ? 'Alle Einheiten aus der Datei sind schon im Heimprogramm.' : 'In der Datei wurden keine Einheiten mit Datum gefunden. Eine CSV braucht die Spalten Datum, Titel und (optional) Inhalt.'}
          </p>
        ) : (
          <>
            <p className="text-xs text-slate-400">
              {fresh.length} Einträge mit Datum gefunden. Vorgewählt sind solche, die nach Heimprogramm aussehen (A/B + Kraft, DP1, Heimprogramm …).
            </p>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={all} onChange={(e) => setAll(e.target.checked)} />
              alle Einträge zeigen (auch Training, Spiele, freie Tage)
            </label>
            <div className="-mx-2 flex min-h-0 flex-col gap-1 overflow-y-auto px-2">
              {fresh.map((r, i) =>
                all || r.suggested || chosen.has(i) ? (
                  <label key={i} className="flex min-h-11 items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-slate-200">
                    <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={chosen.has(i)} onChange={() => toggle(i)} />
                    <span className="w-24 shrink-0 text-slate-400 tabular-nums">
                      {shortDay(r.date)}
                      {r.date.slice(0, 4) !== program.from.slice(0, 4) && <span className="text-xs"> {r.date.slice(0, 4)}</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.title}</span>
                      {r.content && <span className="block truncate text-xs text-slate-400">{r.content}</span>}
                    </span>
                  </label>
                ) : null,
              )}
            </div>
            {(first < program.from || last > program.to) && (
              <p className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-xs text-amber-200">
                Der Zeitraum wird auf {dateText(first)} – {dateText(last)} erweitert.
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          {fresh.length > 0 && (
            <button type="button" className={`${buttonClass} !bg-emerald-700 hover:!bg-emerald-600`} disabled={picked.length === 0} onClick={() => onTake(picked)}>
              {picked.length} übernehmen
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
