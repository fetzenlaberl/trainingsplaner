import { useState } from 'react'
import type { LibraryEntry } from '../library/library'
import {
  CONTENT_COLORS,
  CONTENT_KEYS,
  CONTENT_PERIODS,
  contentLabel,
  contentSessions,
  contentSummary,
  percent,
  periodRange,
  rangeWeeks,
  sessionTeams,
  weeklyContent,
  type ContentKey,
  type ContentPeriod,
} from '../sessions/content'
import { phaseInfo, type TrainingSession } from '../sessions/session'
import { isoWeek } from '../sessions/week'
import { todayIso } from '../store/drillHelpers'
import type { DateRange } from '../teams/seasonStats'
import { rangeText } from '../teams/seasonPdf'
import { inputClass } from './ui'

const PERIOD_KEY = 'trainingsplaner.contentPeriod'
const TEAM_KEY = 'trainingsplaner.contentTeam'

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Not remembered; still used now.
  }
}

function minutesText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Stacked weekly columns: minutes per category, oldest week left. */
function WeekColumns({ weeks, values }: { weeks: string[]; values: Record<ContentKey, number>[] }) {
  const totals = values.map((v) => CONTENT_KEYS.reduce((s, k) => s + v[k], 0))
  const max = Math.max(...totals, 1)
  return (
    <div className="flex h-36 items-end gap-1">
      {weeks.map((w, i) => (
        <div key={w} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5" title={`KW${isoWeek(w)}: ${totals[i]} min`}>
          <span className="text-[10px] text-slate-400 tabular-nums">{totals[i] || ''}</span>
          <div className="flex w-full flex-col-reverse overflow-hidden rounded-t-sm" style={{ height: `${(totals[i] / max) * 100}%` }}>
            {CONTENT_KEYS.filter((k) => values[i][k]).map((k) => (
              <div key={k} style={{ height: `${(values[i][k] / totals[i]) * 100}%`, background: CONTENT_COLORS[k] }} />
            ))}
          </div>
          <span className="text-[10px] text-slate-500">{weeks.length > 12 && i % 2 ? '' : `KW${isoWeek(w)}`}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * "Inhalte": what was trained in a period – minutes per drill category and session phase, from
 * the blocks of the sessions (matches and templates do not count).
 */
export function ContentPanel({ sessions, entries }: { sessions: TrainingSession[]; entries: LibraryEntry[] }) {
  const [today] = useState(todayIso)
  const [period, setPeriod] = useState<ContentPeriod>(() => {
    const v = stored(PERIOD_KEY)
    return CONTENT_PERIODS.some((p) => p.key === v) ? (v as ContentPeriod) : '4w'
  })
  const [custom, setCustom] = useState<DateRange>(() => periodRange('4w', today))
  const teams = sessionTeams(sessions)
  const [teamChoice, setTeamChoice] = useState<string>(() => stored(TEAM_KEY) ?? '')
  // A remembered team that no longer appears in any session falls back to all teams.
  const team = teams.includes(teamChoice) ? teamChoice : null

  const range = period === 'custom' ? custom : periodRange(period, today)
  const chosen = contentSessions(sessions, range, team)
  const summary = contentSummary(chosen, entries)
  const weeks = rangeWeeks(range, today)
  const weekly = weeklyContent(chosen, entries, weeks)
  const phaseTotal = summary.byPhase.reduce((s, p) => s + p.minutes, 0)
  const maxCategory = Math.max(...CONTENT_KEYS.map((k) => summary.byCategory[k]), 1)
  const rows = CONTENT_KEYS.filter((k) => k !== 'none' || summary.byCategory.none > 0)

  return (
    <div className="h-full overflow-y-auto p-3">
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div role="group" aria-label="Zeitraum" className="flex gap-1 rounded-lg bg-slate-800 p-1">
            {CONTENT_PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={period === p.key}
                onClick={() => {
                  if (p.key === 'custom' && period !== 'custom') setCustom(range)
                  setPeriod(p.key)
                  remember(PERIOD_KEY, p.key)
                }}
                className={`min-h-8 rounded-md px-3 text-sm ${period === p.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
              >
                {p.name}
              </button>
            ))}
          </div>
          {teams.length > 0 && (
            <select
              className={inputClass}
              aria-label="Mannschaft"
              value={team ?? ''}
              onChange={(e) => {
                setTeamChoice(e.target.value)
                remember(TEAM_KEY, e.target.value)
              }}
            >
              <option value="">Alle Mannschaften</option>
              {teams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
        </div>
        {period === 'custom' && (
          <div className="flex flex-wrap gap-2">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Von
              <input type="date" className={inputClass} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Bis
              <input type="date" className={inputClass} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </label>
          </div>
        )}

        <section className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-300">
          <span className="w-full text-xs text-slate-500">{rangeText(range)}</span>
          <span>
            <b className="text-lg text-white tabular-nums">{summary.sessions}</b> Einheiten
          </span>
          <span>
            <b className="text-lg text-white tabular-nums">{minutesText(summary.minutes)}</b> Inhalte
          </span>
          {summary.sessions > 0 && (
            <span>
              Ø <b className="text-lg text-white tabular-nums">{Math.round(summary.minutes / summary.sessions)}</b> min je Einheit
            </span>
          )}
        </section>

        {summary.sessions === 0 ? (
          <p className="text-sm text-slate-400">Keine Einheiten in diesem Zeitraum{team ? ` für ${team}` : ''}.</p>
        ) : (
          <>
            <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
              <h3 className="font-semibold text-white">Nach Kategorie</h3>
              <ul className="flex flex-col gap-1.5">
                {rows.map((k) => {
                  const min = summary.byCategory[k]
                  return (
                    <li key={k} className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: CONTENT_COLORS[k] }} />
                      <span className={`w-28 shrink-0 ${min ? 'text-slate-100' : 'text-slate-500'}`}>{contentLabel(k)}</span>
                      <div className="h-3 min-w-0 flex-1 rounded-sm bg-slate-800">
                        <div className="h-full rounded-sm" style={{ width: `${(min / maxCategory) * 100}%`, background: CONTENT_COLORS[k] }} />
                      </div>
                      <span className="w-16 shrink-0 text-right text-slate-200 tabular-nums">{min} min</span>
                      <span className="w-10 shrink-0 text-right text-xs text-slate-400 tabular-nums">{Math.round(percent(min, summary.minutes))} %</span>
                    </li>
                  )
                })}
              </ul>
              {summary.byCategory.none > 0 && (
                <p className="text-xs text-slate-500">„ohne Kategorie“ = freie Blöcke und Übungen ohne Kategorie (in der Übung unter „Details“ einstellbar).</p>
              )}
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
              <h3 className="font-semibold text-white">Nach Phase</h3>
              <div className="flex h-4 overflow-hidden rounded-sm">
                {summary.byPhase.map((p) => (
                  <div
                    key={p.key}
                    title={`${p.key === 'none' ? 'ohne Phase' : phaseInfo(p.key).name}: ${p.minutes} min`}
                    style={{ width: `${percent(p.minutes, phaseTotal)}%`, background: p.key === 'none' ? '#cbd5e1' : phaseInfo(p.key).color }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                {summary.byPhase.map((p) => (
                  <span key={p.key} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.key === 'none' ? '#cbd5e1' : phaseInfo(p.key).color }} />
                    {p.key === 'none' ? 'ohne Phase' : phaseInfo(p.key).name} {p.minutes} min ({Math.round(percent(p.minutes, phaseTotal))} %)
                  </span>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
              <h3 className="font-semibold text-white">Je Woche</h3>
              <WeekColumns weeks={weeks} values={weekly} />
            </section>
          </>
        )}
        <p className="text-xs text-slate-500">
          Gezählt werden die Minuten der Blöcke in den Einheiten (ohne Spiele, Vorlagen und Pausen); die Kategorie kommt aus der Übung in der Bibliothek.
        </p>
      </div>
    </div>
  )
}
