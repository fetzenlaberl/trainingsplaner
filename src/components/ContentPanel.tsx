import { useEffect, useState } from 'react'
import type { LibraryEntry } from '../library/library'
import {
  CONTENT_COLORS,
  CONTENT_KEYS,
  CONTENT_PERIODS,
  contentGaps,
  contentSessions,
  contentSummary,
  lastTrained,
  percent,
  periodRange,
  rangeWeeks,
  sessionTeams,
  staleContent,
  tagMinutes,
  weeklyContent,
  type ContentKey,
  type ContentPeriod,
} from '../sessions/content'
import { phaseInfo, type TrainingSession } from '../sessions/session'
import { isoWeek } from '../sessions/week'
import { todayIso } from '../store/drillHelpers'
import type { DateRange } from '../teams/seasonStats'
import { rangeText } from '../teams/seasonPdf'
import { fileNameFromTitle } from '../model/serialize'
import { listTeams, putTeam } from '../teams/teamDb'
import { withTargets, type ContentTargets, type Team } from '../teams/team'
import { CategoryRows, StaleHint, TargetEditor } from './ContentTargets'
import { ContentSuggestions, TagList } from './ContentSuggestions'
import { downloadBlob } from '../export/download'
import { buttonClass, inputClass } from './ui'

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
export function ContentPanel({
  sessions,
  entries,
  onSave,
}: {
  sessions: TrainingSession[]
  entries: LibraryEntry[]
  /** Stores a session changed by a suggestion */
  onSave: (session: TrainingSession) => void
}) {
  const [today] = useState(todayIso)
  const [period, setPeriod] = useState<ContentPeriod>(() => {
    const v = stored(PERIOD_KEY)
    return CONTENT_PERIODS.some((p) => p.key === v) ? (v as ContentPeriod) : '4w'
  })
  const [custom, setCustom] = useState<DateRange>(() => periodRange('4w', today))
  const [squads, setSquads] = useState<Team[]>([])
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let cancelled = false
    listTeams().then(
      (loaded) => {
        if (!cancelled) setSquads(loaded)
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [])
  // Team names from the sessions and the squads (a squad without sessions simply shows nothing).
  const teams = [...new Set([...sessionTeams(sessions), ...squads.map((t) => t.name.trim()).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'de'))
  const [teamChoice, setTeamChoice] = useState<string>(() => stored(TEAM_KEY) ?? '')
  // A remembered team that no longer appears anywhere falls back to all teams.
  const team = teams.includes(teamChoice) ? teamChoice : null
  // The targets belong to a squad: the chosen one, or the only one when all teams are shown.
  const squad = team
    ? (squads.find((t) => t.name.trim().toLocaleLowerCase('de') === team.toLocaleLowerCase('de')) ?? null)
    : squads.length === 1
      ? squads[0]
      : null
  const targets = squad?.contentTargets ?? null

  const range = period === 'custom' ? custom : periodRange(period, today)
  const chosen = contentSessions(sessions, range, team)
  const summary = contentSummary(chosen, entries)
  const weeks = rangeWeeks(range, today)
  const weekly = weeklyContent(chosen, entries, weeks)
  const phaseTotal = summary.byPhase.reduce((s, p) => s + p.minutes, 0)
  const stale = targets ? staleContent(targets, lastTrained(contentSessions(sessions, { from: '', to: today }, team), entries, today), today) : []
  const targetHint =
    squads.length === 0
      ? 'Für ein Soll zuerst unter „Mannschaft“ eine Mannschaft anlegen.'
      : team && !squad
        ? `„${team}“ gibt es nicht als Mannschaft – das Soll gehört zu einer Mannschaft.`
        : !squad
          ? 'Für Soll und Ist oben eine Mannschaft wählen.'
          : null
  const gaps = contentGaps(targets, summary, stale)
  const tags = tagMinutes(chosen, entries)
  const title = `Trainingsinhalte ${team ?? 'alle Mannschaften'}`

  function handleCsv() {
    void import('../sessions/contentExport').then(({ contentCsv }) =>
      downloadBlob(new Blob([contentCsv(summary, targets, tags)], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(title)}.csv`),
    )
  }

  async function handlePdf() {
    setBusy(true)
    try {
      const { exportContentPdf } = await import('../sessions/contentPdf')
      await exportContentPdf({ title, rangeLabel: rangeText(range), summary, targets, stale, weeks, weekly, tags })
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }

  function saveTargets(next: ContentTargets | null) {
    if (!squad) return
    const updated: Team = { ...squad, updatedAt: Date.now() }
    delete updated.contentTargets
    Object.assign(updated, withTargets(next))
    setSquads((list) => list.map((t) => (t.id === updated.id ? updated : t)))
    setEditing(false)
    putTeam(updated).catch((err) => {
      console.error(err)
      window.alert('Das Soll konnte nicht gespeichert werden.')
    })
  }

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
                setEditing(false)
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
          <div className="ml-auto flex gap-1.5">
            <button type="button" className={buttonClass} disabled={summary.sessions === 0} onClick={handleCsv}>
              CSV
            </button>
            <button type="button" className={buttonClass} disabled={busy || summary.sessions === 0} onClick={() => void handlePdf()}>
              {busy ? 'PDF …' : '📄 PDF'}
            </button>
          </div>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-white">Nach Kategorie</h3>
                {squad && !editing && (
                  <button type="button" className={buttonClass} onClick={() => setEditing(true)}>
                    🎯 {targets ? 'Soll ändern' : 'Soll festlegen'}
                  </button>
                )}
              </div>
              {editing && squad && (
                <TargetEditor key={squad.id} teamName={squad.name} targets={targets} onSave={saveTargets} onCancel={() => setEditing(false)} />
              )}
              <StaleHint stale={stale} />
              <CategoryRows summary={summary} targets={targets} />
              {targetHint && <p className="text-xs text-slate-500">{targetHint}</p>}
              {summary.byCategory.none > 0 && (
                <p className="text-xs text-slate-500">„ohne Kategorie“ = freie Blöcke und Übungen ohne Kategorie (in der Übung unter „Details“ einstellbar).</p>
              )}
            </section>

            <ContentSuggestions gaps={gaps} entries={entries} sessions={sessions} team={team} today={today} onSave={onSave} />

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
            <TagList tags={tags} />
          </>
        )}
        <p className="text-xs text-slate-500">
          Gezählt werden die Minuten der Blöcke in den Einheiten (ohne Spiele, Vorlagen und Pausen); die Kategorie kommt aus der Übung in der Bibliothek.
        </p>
      </div>
    </div>
  )
}
