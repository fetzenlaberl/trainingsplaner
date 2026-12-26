import { useEffect, useState } from 'react'
import type { Attendance } from '../teams/attendance'
import { listAttendanceMarked } from '../teams/attendanceDb'
import { listHomePrograms } from '../teams/homeProgramDb'
import { homeEntries, type HomeEntry } from '../teams/homeProgram'
import { isPlayed, type Match } from '../teams/match'
import { todayIso } from '../store/drillHelpers'
import { listMatches } from '../teams/matchDb'
import type { Team } from '../teams/team'
import {
  attendanceText,
  homeText,
  soloText,
  cardsText,
  defaultDescending,
  inRange,
  playerSeasonRows,
  presetRange,
  RANGE_PRESETS,
  seasonCsv,
  SORT_COLUMNS,
  sortRows,
  teamRecord,
  type DateRange,
  type RangePreset,
  type SortKey,
  markPairText,
} from '../teams/seasonStats'
import { markColor, markText } from '../teams/performance'
import { exportSeasonPdf, rangeText } from '../teams/seasonPdf'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { buttonClass, inputClass } from './ui'
import { TagSeasonSection } from './tagging/TagSeason'
import { SeasonComparePanel } from './SeasonComparePanel'
import { MarkGridSection } from './MarkGridSection'
import { tagSeasonComparison, tagSeasonCsvLines, tagSeasonRows } from '../teams/tagSeason'
import { useCloudRevision } from '../cloud/cloudSync'

// "Auswertung" of a squad: team record and a sortable table per player over a date range.

function tagPdfData(team: Team, matches: Match[]) {
  const c = tagSeasonComparison(matches)
  return { matches: c.matches, comparison: c.rows, players: tagSeasonRows(team, matches) }
}

export function SeasonStatsPanel({ team }: { team: Team }) {
  const [data, setData] = useState<{ matches: Match[]; attendance: Attendance[]; home: HomeEntry[] } | null>(null)
  const cloudRevision = useCloudRevision()
  const [preset, setPreset] = useState<RangePreset>('season')
  const [custom, setCustom] = useState<DateRange>(() => presetRange('season', todayIso()))
  const [comparing, setComparing] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'number', descending: false })

  useEffect(() => {
    let cancelled = false
    Promise.all([listMatches(), listAttendanceMarked(), listHomePrograms()]).then(
      ([matches, attendance, programs]) => {
        if (!cancelled)
          setData({
            matches: matches.filter((m) => m.teamId === team.id),
            attendance: attendance.filter((a) => a.teamId === team.id),
            home: homeEntries(programs.filter((p) => p.teamId === team.id)),
          })
      },
      (err) => {
        console.error(err)
        if (!cancelled) setData({ matches: [], attendance: [], home: [] })
      },
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])

  if (!data) return <p className="text-sm text-slate-400">Wird geladen …</p>

  if (comparing)
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">⚖ Zwei Zeiträume vergleichen</h2>
          <button type="button" className={buttonClass} onClick={() => setComparing(false)}>
            ‹ Zurück
          </button>
        </div>
        <SeasonComparePanel team={team} matches={data.matches} attendance={data.attendance} today={todayIso()} />
      </div>
    )

  const range = preset === 'custom' ? custom : presetRange(preset, todayIso())
  const today = todayIso()
  const inside = data.matches.filter((m) => inRange(m.date, range))
  const matches = inside.filter((m) => isPlayed(m, today))
  const planned = inside.length - matches.length
  const attendance = data.attendance.filter((a) => inRange(a.date, range))
  const record = teamRecord(matches)
  const home = data.home.filter((e) => inRange(e.date, range))
  const rows = sortRows(playerSeasonRows(team, matches, attendance, home, { range, today }), sort.key, sort.descending)

  function chooseSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, descending: !s.descending } : { key, descending: defaultDescending(key) }))
  }

  function handleCsv() {
    downloadBlob(new Blob([seasonCsv(rows, tagSeasonCsvLines(tagSeasonRows(team, matches)))], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(`Auswertung ${team.name}`)}.csv`)
  }

  function handlePdf() {
    exportSeasonPdf(team.name, range, record, attendance.filter((a) => !a.solo).length, rows, tagPdfData(team, matches)).catch((err) => {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    })
  }

  const num = 'px-2 py-1.5 text-right tabular-nums'
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <div role="group" aria-label="Zeitraum" className="flex gap-1 rounded-lg bg-slate-800 p-1">
          {RANGE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={preset === p.key}
              onClick={() => {
                if (p.key === 'custom' && preset !== 'custom') setCustom(range)
                setPreset(p.key)
              }}
              className={`min-h-8 rounded-md px-3 text-sm ${preset === p.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
            >
              {p.name}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Von
              <input type="date" className={inputClass} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              Bis
              <input type="date" className={inputClass} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
            </label>
          </>
        )}
        <span className="pb-2 text-sm text-slate-400">{rangeText(range)}</span>
        <span className="flex-1" />
        <button type="button" className={buttonClass} onClick={() => setComparing(true)} title="Zwei Zeiträume nebeneinander, z. B. Herbst und Frühjahr">
          ⚖ Vergleichen
        </button>
        <button type="button" className={buttonClass} onClick={handlePdf}>
          PDF
        </button>
        <button type="button" className={buttonClass} onClick={handleCsv} title="Tabelle für Excel (CSV)">
          CSV (Excel)
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Spiele', String(record.games)],
          ['Bilanz S / U / N', `${record.wins} / ${record.draws} / ${record.losses}`],
          ['Tore', `${record.goalsFor}:${record.goalsAgainst}`],
          ['Trainings mit Anwesenheit', String(attendance.filter((a) => !a.solo).length)],
          ...(attendance.some((a) => a.solo) ? [['HP-Einheiten (Einzel)', String(attendance.filter((a) => a.solo).length)]] : []),
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {planned > 0 && <p className="text-sm text-slate-400">{planned === 1 ? '1 geplantes Spiel zählt' : `${planned} geplante Spiele zählen`} noch nicht mit.</p>}

      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Der Kader ist leer.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
          <table className="w-full text-sm text-slate-200">
            <thead className="text-xs text-slate-400">
              <tr>
                {SORT_COLUMNS.map((c) => (
                  <th key={c.key} aria-sort={sort.key === c.key ? (sort.descending ? 'descending' : 'ascending') : 'none'} className={c.key === 'name' ? 'text-left' : 'text-right'}>
                    <button type="button" title={`${c.title} – antippen sortiert`} onClick={() => chooseSort(c.key)} className={`min-h-9 w-full px-2 font-semibold hover:text-white ${c.key === 'name' ? 'text-left' : 'text-right'} ${sort.key === c.key ? 'text-white' : ''}`}>
                      {c.name}
                      {sort.key === c.key ? (sort.descending ? ' ▾' : ' ▴') : ''}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.playerId} className="border-t border-slate-800">
                  <td className={`${num} font-semibold text-slate-400`}>{r.number}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    {r.name || 'Ohne Namen'}
                    {!r.inSquad && <span className="ml-1 text-xs text-slate-400">(nicht mehr im Kader)</span>}
                  </td>
                  <td className={num} title={r.trainings ? `${r.present} da · ${r.excused} entschuldigt · ${r.absent} fehlt · ${r.injured} verletzt` : 'Keine Anwesenheit eingetragen'}>
                    {attendanceText(r)}
                  </td>
                  <td className={num} title={r.soloTrainings ? 'Heimprogramm-Einheiten (Einzeltraining) aus dem Planer' : 'Keine Heimprogramm-Einheit eingetragen'}>
                    {soloText(r)}
                  </td>
                  <td className={num} title={r.homeRecorded ? `Heimprogramm: ${homeText(r)} – ${r.homeDone} gemacht · ${r.homePartial} teilweise · ${r.homeMissed} nicht gemacht` : 'Kein Heimprogramm eingetragen'}>
                    {r.homePct === null ? '–' : `${r.homePct} %`}
                  </td>
                  <td
                    className={num}
                    title={
                      r.matchMarks || r.trainingMarks
                        ? `Leistungsnote: Spiele ${r.matchMarks ? `Ø ${markText(r.matchMark)} (${r.matchMarks})` : '–'} · Trainings ${r.trainingMarks ? `Ø ${markText(r.trainingMark)} (${r.trainingMarks})` : '–'}${r.homeMark !== null ? ` · Heimprogramm Ø ${markText(r.homeMark)}` : ''}`
                        : 'Noch nicht bewertet'
                    }
                  >
                    <span style={r.matchMark !== null ? { color: markColor(r.matchMark) } : undefined}>{markPairText(r)}</span>
                    {r.motmMatches + r.motmTrainings > 0 && (
                      <span className="ml-1 text-amber-300" title={`Man of the Match: ${r.motmMatches}× im Spiel, ${r.motmTrainings}× im Training`}>
                        🏆{r.motmMatches + r.motmTrainings}
                      </span>
                    )}
                  </td>
                  <td className={`${num} ${r.absenceDays ? 'text-violet-300' : ''}`} title="Ausfalltage laut Kader im Zeitraum bis heute">
                    {r.absenceDays ? `${r.absenceDays} T.` : ''}
                  </td>
                  <td className={num}>{r.appearances}</td>
                  <td className={num}>{r.starts}</td>
                  <td className={num}>
                    {r.minutes}
                    {r.unknownMinutes > 0 && <span title="In mindestens einem Spiel fehlt bei einem Wechsel oder Platzverweis die Minute">*</span>}
                  </td>
                  <td className={num} title={r.possibleMinutes ? `${r.minutes} von ${r.possibleMinutes} möglichen Minuten` : 'In keiner Aufstellung'}>
                    {r.playPct === null ? '–' : `${r.playPct} %`}
                  </td>
                  <td className={num}>{r.goals || ''}</td>
                  <td className={num}>{r.assists || ''}</td>
                  <td className={num} title="Gelb / Gelb-Rot / Rot">
                    {cardsText(r)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MarkGridSection team={team} matches={matches} attendance={attendance} rangeLabel={rangeText(range)} />
      <TagSeasonSection team={team} matches={matches} />
      <p className="text-xs text-slate-400">
        Training = „da“ von allen eingetragenen Trainings (Anwesenheit in den Einheiten). Heim = Heimprogramm (gemacht, „teilweise“ zählt halb, von allen eingetragenen Wochen). Note = Schnitt der Leistungsnoten 0–5 aus Spielen / Trainings („⭐ Bewertung“; 5 sehr gut … 1 Totalversager, 0 = nicht eingesetzt zählt nicht), 🏆 = wie oft Man of the Match. Ausfall = Tage verletzt, krank, Urlaub … laut Kader im Zeitraum bis heute. Spielzeit = Minuten von den möglichen Minuten der Spiele, in deren Aufstellung der Spieler stand. Minuten aus den Spielberichten; * = bei einem Wechsel oder Platzverweis fehlt die Minute. Karten: Gelb / Gelb-Rot / Rot. Alles bleibt auf diesem Gerät.
      </p>
    </div>
  )
}
