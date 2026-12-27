import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { listSessions, putSession } from '../sessions/sessionDb'
import type { TrainingSession } from '../sessions/session'
import { MAX_UNITS, shortDay, unitFromSession, withUnits, type HomeProgram, type HomeUnit } from '../teams/homeProgram'
import { compareUnits, sessionFromUnit, unitFromSessionKeep, type CompareRow, type CompareState } from '../teams/homeUnitCompare'
import { createId } from '../teams/match'
import { buttonClass } from './ui'

const STATE_TEXT: Record<CompareState, { label: string; color: string }> = {
  same: { label: '✓ gleich', color: 'text-emerald-400' },
  differs: { label: '≠ unterschiedlich', color: 'text-amber-300' },
  gone: { label: '⚠ Einheit im Planer fehlt', color: 'text-red-400' },
  match: { label: '≈ passende Einheit gefunden', color: 'text-sky-300' },
  none: { label: '– keine Einheit im Planer', color: 'text-slate-400' },
}
const FIELD = { title: 'Titel', date: 'Tag', content: 'Ziel/Notizen' } as const

/**
 * Compares the units of a home programme with the sessions of the planner: shows what matches,
 * what differs or is missing, and takes title, day, goal and notes from one side to the other.
 */
export function HomeUnitsCompareDialog({ program, onChange, onClose }: { program: HomeProgram; onChange: (p: HomeProgram) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null)
  const [error, setError] = useState('')
  const result = useMemo(() => (sessions ? compareUnits(program, sessions) : null), [program, sessions])
  const units = program.units ?? []

  useEffect(() => {
    listSessions().then(setSessions, (err) => {
      console.error(err)
      setSessions([])
      setError('Die Einheiten konnten nicht geladen werden.')
    })
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const setUnits = (next: HomeUnit[]) => onChange(withUnits(program, next, Date.now()))
  const replaceUnit = (unit: HomeUnit) => setUnits(units.map((u) => (u.id === unit.id ? unit : u)))

  /** Planner → programme */
  const fromPlanner = (row: CompareRow) => row.session && replaceUnit(unitFromSessionKeep(row.unit, row.session))
  /** Programme → planner */
  async function toPlanner(row: CompareRow) {
    if (!row.session) return
    const next = sessionFromUnit(row.session, row.unit, Date.now())
    try {
      await putSession(next)
      setSessions((all) => (all ?? []).map((s) => (s.id === next.id ? next : s)))
      if (row.unit.sessionId !== next.id) replaceUnit({ ...row.unit, sessionId: next.id })
    } catch (err) {
      console.error(err)
      setError('Die Einheit konnte nicht gespeichert werden.')
    }
  }
  const unlink = (row: CompareRow) => {
    const { sessionId: _gone, ...rest } = row.unit
    void _gone
    replaceUnit(rest)
  }
  const addMissing = (s: TrainingSession) => units.length < MAX_UNITS && setUnits([...units, unitFromSession(s, createId('unit'))])

  const differing = result?.rows.filter((r) => r.state === 'differs' || (r.state === 'match' && r.diff.length)).length ?? 0
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="home-compare-title" className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 id="home-compare-title" className="text-base font-semibold text-white">
          Mit Einheiten abgleichen
        </h2>
        <p className="text-xs text-slate-400">
          Jede Einheit des Heimprogramms wird mit der Einheit im Planer verglichen (verknüpft oder gleicher Tag und Titel). „← Planer“ übernimmt Titel, Tag, Ziel und Notizen aus dem Planer, „Planer →“ schreibt sie dorthin.
        </p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="-mx-2 flex min-h-0 flex-col gap-2 overflow-y-auto px-2">
          {result === null && <p className="text-sm text-slate-400">Wird geladen …</p>}
          {result && result.rows.length === 0 && <p className="text-sm text-slate-400">Das Heimprogramm hat noch keine Einheiten.</p>}
          {result && result.rows.length > 0 && (
            <p className="text-sm text-slate-300">
              {result.rows.filter((r) => r.state === 'same').length} von {result.rows.length} gleich
              {differing ? `, ${differing} unterschiedlich` : ''}
              {result.missing.length ? `, ${result.missing.length} im Planer ohne Einheit` : ''}.
            </p>
          )}
          {result?.rows.map((row) => {
            const info = STATE_TEXT[row.state]
            const canSync = !!row.session && (row.state === 'differs' || row.state === 'match')
            return (
              <div key={row.unit.id} className="flex flex-col gap-1 rounded-lg bg-slate-800 px-3 py-2 text-sm">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="w-20 shrink-0 text-slate-400 tabular-nums">{shortDay(row.unit.date)}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{row.unit.title || 'Ohne Titel'}</span>
                  <span className={`text-xs ${info.color}`}>{info.label}</span>
                </div>
                {row.session && row.diff.length > 0 && (
                  <div className="flex flex-col gap-0.5 text-xs text-slate-400">
                    {row.diff.map((f) => (
                      <span key={f}>
                        {FIELD[f]}: Heimprogramm „{f === 'date' ? shortDay(row.unit.date) : (row.unit[f] || '–').slice(0, 60)}“ · Planer „{f === 'date' ? shortDay(row.session!.date) : (f === 'title' ? row.session!.title : unitFromSessionKeep(row.unit, row.session!).content || '–').slice(0, 60)}“
                      </span>
                    ))}
                  </div>
                )}
                {(canSync || row.state === 'gone') && (
                  <div className="flex flex-wrap justify-end gap-2">
                    {canSync && (
                      <>
                        <button type="button" className={buttonClass} onClick={() => fromPlanner(row)}>
                          ← Planer
                        </button>
                        <button type="button" className={buttonClass} onClick={() => void toPlanner(row)}>
                          Planer →
                        </button>
                      </>
                    )}
                    {row.state === 'match' && !row.diff.length && (
                      <button type="button" className={buttonClass} onClick={() => fromPlanner(row)}>
                        Verknüpfen
                      </button>
                    )}
                    {row.state === 'gone' && (
                      <button type="button" className={buttonClass} onClick={() => unlink(row)}>
                        Verknüpfung lösen
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          {result && result.missing.length > 0 && (
            <>
              <h3 className="mt-2 text-sm font-semibold text-white">Im Planer, aber nicht im Heimprogramm</h3>
              {result.missing.map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm">
                  <span className="w-20 shrink-0 text-slate-400 tabular-nums">{shortDay(s.date)}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">{s.title || 'Ohne Titel'}</span>
                  <button type="button" className={buttonClass} disabled={units.length >= MAX_UNITS} onClick={() => addMissing(s)}>
                    + als Einheit
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
        <div className="flex justify-end">
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
