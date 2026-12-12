import { useState } from 'react'
import { MARK_LEVELS } from '../../teams/performance'
import { POSITIONS, type Position } from '../../teams/team'
import { linesOf, MARK_NAMES, MAX_MARK } from '../../scouting/scout'
import { inputClass } from '../ui'

const colorOf = (mark: number) => MARK_LEVELS.find((l) => l.mark === mark)?.color ?? '#94a3b8'
const posName = (code: Position) => POSITIONS.find((p) => p.code === code)?.name ?? code

/** Buttons 1–5 in the mark colours; tapping the chosen mark again clears it. */
export function MarkButtons({ value, onChange, label }: { value: number; onChange: (mark: number) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {Array.from({ length: MAX_MARK }, (_, i) => i + 1).map((m) => {
        const on = value === m
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={on}
            title={MARK_NAMES[m]}
            onClick={() => onChange(on ? 0 : m)}
            className={`h-9 w-9 rounded-md text-sm font-semibold ${on ? 'text-white ring-2 ring-white/70' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
            style={on ? { backgroundColor: colorOf(m) } : undefined}
          >
            {m}
          </button>
        )
      })}
    </div>
  )
}

/** Small coloured badge of a mark or an average. */
export function MarkBadge({ value, title }: { value: number | null; title?: string }) {
  if (value === null || value === 0) return <span className="text-xs text-slate-500">–</span>
  return (
    <span title={title} className="inline-flex min-w-8 justify-center rounded px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums" style={{ backgroundColor: colorOf(Math.round(value)) }}>
      {Number.isInteger(value) ? value : value.toFixed(1).replace('.', ',')}
    </span>
  )
}

/** Rows of the pitch from the attack down to the goal. */
const PITCH_ROWS: Position[][] = [['ST'], ['LA', 'ZOM', 'RA'], ['LM', 'ZM', 'RM'], ['ZDM'], ['LV', 'IV', 'RV'], ['TW']]

/** Positions on a small pitch; the first chosen is the main position (★). */
export function PositionPicker({ value, onChange }: { value: Position[]; onChange: (list: Position[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-emerald-900 bg-emerald-950/60 p-2" role="group" aria-label="Positionen">
      {PITCH_ROWS.map((row, i) => (
        <div key={i} className="flex justify-around gap-1">
          {row.map((code) => {
            const k = value.indexOf(code)
            return (
              <button
                key={code}
                type="button"
                aria-pressed={k >= 0}
                title={posName(code)}
                onClick={() => onChange(k >= 0 ? value.filter((c) => c !== code) : [...value, code])}
                className={`min-h-9 min-w-12 rounded-full px-2 text-xs font-semibold ${k === 0 ? 'bg-amber-400 text-slate-900' : k > 0 ? 'bg-emerald-500 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'}`}
              >
                {k === 0 ? '★ ' : ''}
                {code}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Text area for a list (one entry per line); keeps the typed text, saves the clean list. */
export function LinesField({ value, onChange, label, placeholder }: { value: string[]; onChange: (list: string[]) => void; label: string; placeholder: string }) {
  const [text, setText] = useState(value.join('\n'))
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {label}
      <textarea
        className={`${inputClass} min-h-24 py-2 text-sm`}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value)
          onChange(linesOf(e.target.value))
        }}
      />
    </label>
  )
}
