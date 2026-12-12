import { useState } from 'react'
import { createId } from '../../teams/match'
import { MARK_LEVELS } from '../../teams/performance'
import type { Position } from '../../teams/team'
import {
  AREAS,
  createReport,
  dateText,
  daysBetween,
  MAX_REPORTS,
  positionName,
  reportSummary,
  SCOUT_POSITIONS,
  sortedReports,
  type ScoutPlayer,
  type ScoutReport,
} from '../../scouting/scout'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { MarkBadge, MarkButtons } from './ScoutParts'

const field = 'flex flex-col gap-1 text-xs text-slate-400'
const colorOf = (mark: number) => MARK_LEVELS.find((l) => l.mark === Math.round(mark))?.color ?? '#94a3b8'

/** Form of one observation (new or edited). */
export function ReportForm({ report, player, onSave, onCancel, saveLabel = 'Speichern' }: { report: ScoutReport; player: ScoutPlayer | null; onSave: (r: ScoutReport) => void; onCancel: () => void; saveLabel?: string }) {
  const [r, setR] = useState(report)
  const set = (c: Partial<ScoutReport>) => setR({ ...r, ...c })
  const own = player?.positions ?? []
  const others = SCOUT_POSITIONS.filter((p) => !own.includes(p))
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({ ...r, match: r.match.trim(), notes: r.notes.trim(), observer: r.observer.trim() })
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
        <label className={field}>
          Datum
          <input className={inputClass} type="date" required value={r.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
        </label>
        <label className={field}>
          Spiel / Anlass
          <input className={inputClass} maxLength={120} placeholder="z. B. SV Nordtal U19 – FC Süd 2:1" value={r.match} onChange={(e) => set({ match: e.target.value })} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className={field}>
          Gesehen (Minuten)
          <input
            className={inputClass}
            type="number"
            min={0}
            max={150}
            inputMode="numeric"
            value={r.minutes ?? ''}
            onChange={(e) => {
              const v = Number.parseInt(e.target.value, 10)
              set({ minutes: Number.isInteger(v) && v >= 0 && v <= 150 ? v : null })
            }}
          />
        </label>
        <label className={field}>
          Gespielt als
          <select className={inputClass} value={r.position ?? ''} onChange={(e) => set({ position: (e.target.value || null) as Position | null })}>
            <option value="">–</option>
            {[...own, ...others].map((c) => (
              <option key={c} value={c}>
                {c} – {positionName(c)}
              </option>
            ))}
          </select>
        </label>
        <label className={`${field} col-span-2 sm:col-span-1`}>
          Beobachtet von
          <input className={inputClass} maxLength={60} placeholder="leer = ich" value={r.observer} onChange={(e) => set({ observer: e.target.value })} />
        </label>
      </div>
      <div className={field}>
        Gesamteindruck
        <MarkButtons label="Gesamteindruck" value={r.mark} onChange={(mark) => set({ mark })} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {AREAS.map((a) => (
          <div key={a.key} className="grid grid-cols-[1fr_auto] items-center gap-2">
            <span className="text-sm text-slate-300">{a.name}</span>
            <MarkButtons
              label={`${a.name} in diesem Spiel`}
              value={r.areas[a.key] ?? 0}
              onChange={(m) => {
                const areas = { ...r.areas }
                if (m) areas[a.key] = m
                else delete areas[a.key]
                set({ areas })
              }}
            />
          </div>
        ))}
      </div>
      <label className={field}>
        Notizen (Szenen, Auffälligkeiten)
        <textarea className={`${inputClass} min-h-24 py-2 text-sm`} maxLength={4000} value={r.notes} onChange={(e) => set({ notes: e.target.value })} />
      </label>
      <div className="flex gap-2">
        <button type="submit" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}>
          {saveLabel}
        </button>
        <button type="button" className={buttonClass} onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}

/** Marks of the reports over time: one line, dots in the mark colour, value on hover/focus. */
function Trend({ marks }: { marks: { date: string; mark: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  if (marks.length < 2) return null
  const W = 300
  const H = 90
  const pad = { l: 22, r: 10, t: 10, b: 18 }
  const x = (i: number) => pad.l + (i / (marks.length - 1)) * (W - pad.l - pad.r)
  const y = (m: number) => pad.t + ((5 - m) / 4) * (H - pad.t - pad.b)
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label="Verlauf der Noten aus den Sichtungen" onPointerLeave={() => setHover(null)}>
        {[1, 3, 5].map((m) => (
          <g key={m}>
            <line x1={pad.l} x2={W - pad.r} y1={y(m)} y2={y(m)} stroke="#1e293b" strokeWidth={1} />
            <text x={pad.l - 6} y={y(m) + 4} textAnchor="end" fontSize={10} fill="#94a3b8">
              {m}
            </text>
          </g>
        ))}
        <path d={marks.map((m, i) => `${i ? 'L' : 'M'}${x(i)} ${y(m.mark)}`).join(' ')} fill="none" stroke="#64748b" strokeWidth={2} strokeLinejoin="round" />
        {marks.map((m, i) => (
          <g key={i} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} tabIndex={0} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
            <circle cx={x(i)} cy={y(m.mark)} r={12} fill="transparent" />
            <circle cx={x(i)} cy={y(m.mark)} r={hover === i ? 6 : 4.5} fill={colorOf(m.mark)} stroke="#0f172a" strokeWidth={2} />
          </g>
        ))}
        <text x={pad.l} y={H - 4} fontSize={10} fill="#94a3b8">
          {dateText(marks[0].date)}
        </text>
        <text x={W - pad.r} y={H - 4} textAnchor="end" fontSize={10} fill="#94a3b8">
          {dateText(marks[marks.length - 1].date)}
        </text>
      </svg>
      {hover !== null && (
        <p role="status" className="text-xs text-slate-300">
          {dateText(marks[hover].date)}: Note {marks[hover].mark}
        </p>
      )}
    </div>
  )
}

/** "Sichtungsberichte" inside a player: summary, trend, list, new/edit. */
export function ScoutReports({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const [editing, setEditing] = useState<ScoutReport | null>(null)
  const reports = sortedReports(player)
  const sum = reportSummary(player)
  const full = reports.length >= MAX_REPORTS

  function store(r: ScoutReport) {
    const rest = (player.reports ?? []).filter((x) => x.id !== r.id)
    onChange({ ...player, reports: [...rest, r], updatedAt: Date.now() })
    setEditing(null)
  }

  function remove(r: ScoutReport) {
    if (!window.confirm(`Sichtung vom ${dateText(r.date)} löschen?`)) return
    const rest = (player.reports ?? []).filter((x) => x.id !== r.id)
    const next = { ...player, updatedAt: Date.now() }
    if (rest.length) next.reports = rest
    else delete next.reports
    onChange(next)
  }

  return (
    <section aria-label="Sichtungsberichte" className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">Sichtungsberichte</h3>
        {!editing && (
          <button type="button" className={buttonClass} disabled={full} onClick={() => setEditing(createReport(createId('rep'), today, player.positions[0] ?? null))}>
            + Sichtung
          </button>
        )}
      </div>
      {sum.count > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
          <span>
            {sum.count}× gesehen{sum.minutes ? ` · ${sum.minutes} Min.` : ''}
          </span>
          <span className="flex items-center gap-1">
            Ø Note <MarkBadge value={sum.average} />
          </span>
          {sum.last && (
            <span>
              zuletzt {dateText(sum.last)}
              {daysBetween(sum.last, today) >= 0 && ` (vor ${daysBetween(sum.last, today)} Tag${daysBetween(sum.last, today) === 1 ? '' : 'en'})`}
            </span>
          )}
          {AREAS.filter((a) => sum.areas[a.key] !== undefined).map((a) => (
            <span key={a.key} className="flex items-center gap-1 text-xs">
              {a.name} <MarkBadge value={sum.areas[a.key]!} />
            </span>
          ))}
        </div>
      )}
      <Trend marks={sum.marks} />
      {editing && (
        <div className="rounded-lg border border-emerald-800 bg-slate-950/60 p-3">
          <ReportForm report={editing} player={player} onSave={store} onCancel={() => setEditing(null)} />
        </div>
      )}
      {reports.length === 0 && !editing ? (
        <p className="text-sm text-slate-400">Noch keine Sichtung. Nach jedem Spiel, in dem du ihn gesehen hast, kurz Note und Eindruck festhalten – daraus entsteht der Verlauf.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {reports.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-lg bg-slate-950/50 p-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <MarkBadge value={r.mark || null} title="Gesamteindruck" />
                <span className="font-semibold text-slate-100">{dateText(r.date)}</span>
                <span className="min-w-0 flex-1 break-words text-slate-300">{r.match || '–'}</span>
                <button type="button" className="rounded px-2 py-1 text-xs text-slate-300 hover:bg-slate-800" onClick={() => setEditing(r)}>
                  ✎ Ändern
                </button>
                <button type="button" className={`${dangerButtonClass} !min-h-0 !px-2 !py-1 text-xs`} aria-label={`Sichtung vom ${dateText(r.date)} löschen`} onClick={() => remove(r)}>
                  🗑
                </button>
              </div>
              <p className="flex flex-wrap gap-x-3 text-xs text-slate-400">
                {r.position && <span>als {r.position}</span>}
                {r.minutes !== null && <span>{r.minutes} Min.</span>}
                {AREAS.filter((a) => r.areas[a.key]).map((a) => (
                  <span key={a.key}>
                    {a.name} {r.areas[a.key]}
                  </span>
                ))}
                {r.observer && <span>👁 {r.observer}</span>}
              </p>
              {r.notes && <p className="text-sm whitespace-pre-line text-slate-300">{r.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
