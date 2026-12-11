import { useState } from 'react'
import { CATEGORIES } from '../model/serialize'
import {
  CONTENT_COLORS,
  CONTENT_KEYS,
  contentLabel,
  percent,
  TARGET_FLAG_TEXT,
  TARGET_TOLERANCE,
  targetFlag,
  targetSum,
  type ContentSummary,
  type StaleContent,
  type TargetFlag,
} from '../sessions/content'
import type { ContentTargets } from '../teams/team'
import { buttonClass, inputClass } from './ui'

const FLAG_STYLE: Record<TargetFlag, string> = {
  low: 'bg-rose-600/80 text-white',
  high: 'bg-amber-500/80 text-slate-950',
  ok: 'bg-emerald-700/70 text-white',
}

function dayMonth(date: string): string {
  return `${date.slice(8, 10)}.${date.slice(5, 7)}.`
}

/** Minutes and share per category; with targets also the wanted share (white mark) and too little / too much. */
export function CategoryRows({ summary, targets }: { summary: ContentSummary; targets: ContentTargets | null }) {
  const rows = CONTENT_KEYS.filter((k) => k !== 'none' || summary.byCategory.none > 0)
  const shares = rows.map((k) => percent(summary.byCategory[k], summary.minutes))
  const scale = Math.max(...shares, ...CATEGORIES.map((c) => targets?.[c] ?? 0), 1)
  return (
    <ul className="flex flex-col gap-1.5">
      {rows.map((k, i) => {
        const min = summary.byCategory[k]
        const share = shares[i]
        const target = k === 'none' ? undefined : targets?.[k]
        const flag = targets ? targetFlag(share, target) : null
        return (
          <li key={k} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: CONTENT_COLORS[k] }} />
            <span className={`flex min-w-0 flex-1 flex-col leading-tight sm:w-28 sm:flex-none ${min ? 'text-slate-100' : 'text-slate-500'}`}>
              {contentLabel(k)}
              {target !== undefined && <span className="text-[11px] text-slate-400">Soll {target} %</span>}
            </span>
            <div className="relative order-last h-3 w-full rounded-sm bg-slate-800 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1">
              <div className="h-full rounded-sm" style={{ width: `${(share / scale) * 100}%`, background: CONTENT_COLORS[k] }} />
              {target !== undefined && (
                <div className="absolute -top-1 -bottom-1 w-0.5 bg-white" style={{ left: `calc(${(target / scale) * 100}% - 1px)` }} title={`Soll ${target} %`} />
              )}
            </div>
            <span className="w-16 shrink-0 text-right text-slate-200 tabular-nums">{min} min</span>
            <span className="w-10 shrink-0 text-right text-xs text-slate-400 tabular-nums">{Math.round(share)} %</span>
            {targets && (
              <span className={`w-16 shrink-0 rounded px-1 py-0.5 text-center text-[11px] font-semibold ${flag ? FLAG_STYLE[flag] : ''}`}>
                {flag ? TARGET_FLAG_TEXT[flag] : ''}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** "Lange nicht trainiert": categories with a target that did not come up for a while. */
export function StaleHint({ stale }: { stale: StaleContent[] }) {
  if (stale.length === 0) return null
  return (
    <p className="rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
      <b>Lange nicht trainiert:</b>{' '}
      {stale
        .map((s) => `${contentLabel(s.category)} (${s.last ? `seit ${s.days} Tagen, zuletzt ${dayMonth(s.last)}` : 'noch nie'})`)
        .join(', ')}
    </p>
  )
}

/** Inputs for the wanted share per category (whole percent); the sum should be 100. */
export function TargetEditor({
  teamName,
  targets,
  onSave,
  onCancel,
}: {
  teamName: string
  targets: ContentTargets | null
  onSave: (targets: ContentTargets | null) => void
  onCancel: () => void
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(CATEGORIES.map((c) => [c, targets?.[c] ? String(targets[c]) : ''])),
  )
  const parsed: ContentTargets = {}
  for (const c of CATEGORIES) {
    const v = Number.parseInt(values[c], 10)
    if (Number.isFinite(v) && v > 0) parsed[c] = Math.min(100, v)
  }
  const sum = targetSum(parsed)
  const empty = Object.keys(parsed).length === 0

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-emerald-700/60 bg-slate-950/60 p-3">
      <p className="text-sm text-slate-300">
        Soll für <b className="text-white">{teamName}</b>: Anteil je Kategorie in Prozent. Abweichungen um mehr als {TARGET_TOLERANCE} Prozentpunkte werden
        markiert.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CATEGORIES.map((c) => (
          <label key={c} className="flex flex-col gap-1 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CONTENT_COLORS[c] }} />
              {contentLabel(c)}
            </span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={5}
                className={`${inputClass} w-20`}
                value={values[c]}
                onChange={(e) => setValues({ ...values, [c]: e.target.value })}
              />
              %
            </span>
          </label>
        ))}
      </div>
      <p className={`text-sm tabular-nums ${sum === 100 || empty ? 'text-slate-400' : 'text-amber-300'}`}>
        Summe {sum} %{!empty && sum !== 100 && ' – am besten genau 100 %'}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="flex min-h-10 items-center rounded-md bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-500" onClick={() => onSave(empty ? null : parsed)}>
          Speichern
        </button>
        <button type="button" className={buttonClass} onClick={onCancel}>
          Abbrechen
        </button>
        {targets && (
          <button type="button" className={`${buttonClass} ml-auto`} onClick={() => onSave(null)}>
            Soll entfernen
          </button>
        )}
      </div>
    </div>
  )
}
