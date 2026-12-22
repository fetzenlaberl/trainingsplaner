import { useEffect, useState } from 'react'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { listSessions } from '../sessions/sessionDb'
import { addDays, isoWeek } from '../sessions/week'
import { todayIso } from '../store/drillHelpers'
import type { Attendance } from '../teams/attendance'
import { listAttendance } from '../teams/attendanceDb'
import {
  FLAG_TEXT,
  lastWeeks,
  LOAD_SORTS,
  loadCsv,
  loadEntries,
  loadTrend,
  playerLoadRows,
  sortLoadRows,
  teamWeekLoads,
  type LoadEntry,
  type LoadFlag,
  type LoadSort,
} from '../teams/load'
import { listMatches } from '../teams/matchDb'
import { playerLabel, type Team } from '../teams/team'
import { buttonClass, inputClass } from './ui'
import { useCloudRevision } from '../cloud/cloudSync'

const WEEKS = 8
const SORT_KEY = 'trainingsplaner.loadSort'

const FLAG_STYLE: Record<LoadFlag, string> = {
  high: 'bg-rose-600/80 text-white',
  low: 'bg-sky-700/80 text-white',
  ok: 'bg-emerald-700/70 text-white',
  unknown: 'bg-slate-700 text-slate-300',
}

function storedSort(): LoadSort {
  try {
    const v = localStorage.getItem(SORT_KEY)
    return LOAD_SORTS.some((s) => s.key === v) ? (v as LoadSort) : 'flag'
  } catch {
    return 'flag'
  }
}

/** Bars of the weekly values, oldest left, the chosen week highlighted. */
function Bars({ values, height, labels }: { values: number[]; height: string; labels?: string[] }) {
  const max = Math.max(...values, 1)
  return (
    <div className={`flex items-end gap-1 ${height}`}>
      {values.map((v, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5" title={`${labels?.[i] ?? ''} ${v} AU`}>
          {labels && <span className="text-[10px] text-slate-400 tabular-nums">{v || ''}</span>}
          <div
            className={`w-full rounded-t-sm ${i === values.length - 1 ? 'bg-emerald-500' : 'bg-slate-500'}`}
            style={{ height: `${Math.max(v ? 4 : 0, (v / max) * 100)}%` }}
          />
          {labels && <span className="text-[10px] text-slate-500">{labels[i]}</span>}
        </div>
      ))}
    </div>
  )
}

/**
 * "Belastung" of a team: team load of the last 8 weeks and, per player, this week compared with
 * the four weeks before. Load = exertion × minutes from attendance and match reports.
 */
export function LoadPanel({ team }: { team: Team }) {
  const [entries, setEntries] = useState<LoadEntry[] | null>(null)
  const [anchor, setAnchor] = useState(todayIso)
  const [sort, setSort] = useState<LoadSort>(storedSort)
  const [busy, setBusy] = useState(false)
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    Promise.all([listAttendance(), listSessions(), listMatches()]).then(
      ([attendance, sessions, matches]) => {
        if (cancelled) return
        const ours = (a: Attendance) => a.teamId === team.id
        setEntries(loadEntries(attendance.filter(ours), sessions, matches.filter((m) => m.teamId === team.id)))
      },
      (err) => {
        console.error(err)
        if (!cancelled) setEntries([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])

  if (!entries) return <p className="text-sm text-slate-400">Wird geladen …</p>

  const weeks = lastWeeks(anchor, WEEKS)
  const labels = weeks.map((w) => `KW${isoWeek(w)}`)
  const teamSeries = teamWeekLoads(entries, weeks)
  const teamTrend = loadTrend(teamSeries)
  const rows = sortLoadRows(playerLoadRows(team.players, entries, weeks), sort)
  const week = weeks.at(-1)!
  const weekText = `KW ${isoWeek(week)} (${week.slice(8, 10)}.${week.slice(5, 7)}. – ${addDays(week, 6).slice(8, 10)}.${addDays(week, 6).slice(5, 7)}.)`

  async function handlePdf() {
    setBusy(true)
    try {
      const { exportLoadPdf } = await import('../teams/loadPdf')
      await exportLoadPdf(team.name, weeks, teamSeries, rows)
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => setAnchor(addDays(anchor, -7))} aria-label="Woche davor">
          ←
        </button>
        <h2 className="text-base font-semibold text-white">{weekText}</h2>
        <button type="button" className={buttonClass} onClick={() => setAnchor(addDays(anchor, 7))} aria-label="Woche danach">
          →
        </button>
        <button type="button" className={buttonClass} onClick={() => setAnchor(todayIso())}>
          Diese Woche
        </button>
        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            className={buttonClass}
            onClick={() => downloadBlob(new Blob([loadCsv(rows, weeks)], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(`Belastung ${team.name}`)}.csv`)}
          >
            CSV
          </button>
          <button type="button" className={buttonClass} disabled={busy} onClick={() => void handlePdf()}>
            {busy ? 'PDF …' : '📄 PDF'}
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="font-semibold text-white">Mannschaft</h3>
          <span className="text-sm text-slate-400">
            Schnitt je Spieler: {teamTrend.current} AU diese Woche
            {teamTrend.average !== null && ` · 4 Wochen davor ${teamTrend.average} AU`}
          </span>
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${FLAG_STYLE[teamTrend.flag]}`}>{FLAG_TEXT[teamTrend.flag]}</span>
        </div>
        <Bars values={teamSeries} height="h-32" labels={labels} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-white">Spieler</h3>
        <select
          className={inputClass}
          aria-label="Sortieren"
          value={sort}
          onChange={(e) => {
            const v = e.target.value as LoadSort
            setSort(v)
            try {
              localStorage.setItem(SORT_KEY, v)
            } catch {
              // Not remembered; still sorted now.
            }
          }}
        >
          {LOAD_SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {rows.length === 0 && <p className="text-sm text-slate-400">Noch keine Spieler im Kader.</p>}
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.player.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
            <span className="min-w-32 flex-1 font-semibold text-slate-100">{playerLabel(r.player) || 'Ohne Namen'}</span>
            <div className="w-28">
              <Bars values={r.weeks} height="h-7" />
            </div>
            <span className="w-24 text-right text-sm text-slate-200 tabular-nums">{r.trend.current} AU</span>
            <span className="w-28 text-right text-xs text-slate-400 tabular-nums">
              {r.trend.average === null ? '–' : `Schnitt ${r.trend.average}`}
              {r.trend.ratio !== null && ` · ×${r.trend.ratio.toLocaleString('de')}`}
            </span>
            <span className={`w-28 rounded px-2 py-0.5 text-center text-xs font-semibold ${FLAG_STYLE[r.trend.flag]}`}>{FLAG_TEXT[r.trend.flag]}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">
        Belastung = Anstrengung (1–10) × Minuten, aus der Anwesenheit der Einheiten und den Spielberichten. „Steigt schnell“ = mehr als das 1,3-Fache des
        Schnitts der 4 Wochen davor, „wenig“ = unter dem 0,8-Fachen. Ein Hinweis, keine Diagnose – im Zweifel mit dem Spieler sprechen.
      </p>
    </div>
  )
}
