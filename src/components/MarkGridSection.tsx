import { useEffect, useState } from 'react'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { useJumpStore } from '../search/jumpStore'
import { listSessions } from '../sessions/sessionDb'
import { useViewStore } from '../store/viewStore'
import type { Attendance } from '../teams/attendance'
import { cellText, FORM_COUNT, GRID_SORTS, GRID_SOURCES, markGrid, markGridCsv, sortGridRows, type GridColumn, type GridSort, type GridSource } from '../teams/markGrid'
import { exportMarkGridPdf } from '../teams/markGridPdf'
import type { Match } from '../teams/match'
import { MARK_LEVELS, markColor, markText, NOT_PLAYED } from '../teams/performance'
import type { Team } from '../teams/team'
import { buttonClass } from './ui'

/** Dark text on the light colours (yellow, grey), white on the others. */
const textOn = (n: number) => (Math.round(n) === 3 || n === NOT_PLAYED ? '#0f172a' : '#ffffff')

function Toggle<K extends string>({ label, options, value, onChange }: { label: string; options: { key: K; name: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg bg-slate-800 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-8 rounded-md px-2.5 text-sm ${value === o.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
        >
          {o.name}
        </button>
      ))}
    </div>
  )
}

/**
 * "🎨 Notenübersicht" in the evaluation: players × rated matches/trainings with coloured marks,
 * 🏆, average and form. A column heading opens the match or the session.
 */
export function MarkGridSection({ team, matches, attendance, rangeLabel }: { team: Team; matches: Match[]; attendance: Attendance[]; rangeLabel: string }) {
  const [source, setSource] = useState<GridSource>('matches')
  const [sort, setSort] = useState<GridSort>('number')
  const [titles, setTitles] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    listSessions().then(
      (list) => {
        if (!cancelled) setTitles(Object.fromEntries(list.map((s) => [s.id, s.title])))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [])

  const grid = markGrid(team, matches, attendance, source, titles)
  const rows = sortGridRows(grid.rows, sort)

  function open(c: GridColumn) {
    if (c.kind === 'match') {
      useJumpStore.getState().jump({ kind: 'match', id: c.id, teamId: team.id })
    } else {
      useJumpStore.getState().jump({ kind: 'session', id: c.id })
      useViewStore.getState().setView('sessions')
    }
  }

  function handlePdf() {
    exportMarkGridPdf(team.name, rangeLabel, source, { columns: grid.columns, rows }).catch((err) => {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    })
  }

  function handleCsv() {
    downloadBlob(new Blob([markGridCsv({ columns: grid.columns, rows })], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(`Notenuebersicht ${team.name}`)}.csv`)
  }

  const sticky = 'sticky left-0 z-10 bg-slate-900'
  return (
    <section aria-label="Notenübersicht" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-white">🎨 Notenübersicht</h3>
        <Toggle label="Welche Bewertungen" options={GRID_SOURCES} value={source} onChange={setSource} />
        <Toggle label="Sortieren" options={GRID_SORTS} value={sort} onChange={setSort} />
        <span className="flex-1" />
        <button type="button" className={buttonClass} onClick={handlePdf} disabled={grid.columns.length === 0}>
          PDF
        </button>
        <button type="button" className={buttonClass} onClick={handleCsv} disabled={grid.columns.length === 0} title="Tabelle für Excel (CSV)">
          CSV (Excel)
        </button>
      </div>
      {grid.columns.length === 0 ? (
        <p className="text-sm text-slate-400">
          Im Zeitraum gibt es noch keine Bewertungen{source === 'matches' ? ' aus Spielen' : source === 'trainings' ? ' aus Trainings' : ''}. Noten vergibst du im Spielbericht oder in der Anwesenheit einer Einheit („⭐ Bewertung“ oder „⚡ Schnell bewerten“).
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-0 text-sm text-slate-200">
            <thead>
              <tr className="align-bottom text-xs text-slate-400">
                <th className={`${sticky} min-w-36 px-2 pb-1 text-left font-semibold`}>Spieler</th>
                {grid.columns.map((c) => {
                  const [, m, d] = c.date.split('-')
                  return (
                    <th key={`${c.kind}-${c.id}`} className="px-0.5 pb-1 font-normal">
                      <button
                        type="button"
                        onClick={() => open(c)}
                        title={`${c.kind === 'match' ? 'Spiel' : 'Training'} ${c.label} – antippen öffnet ${c.kind === 'match' ? 'den Spielbericht' : 'die Einheit'}`}
                        className="flex w-10 flex-col items-center rounded px-0.5 py-1 leading-tight hover:bg-slate-800 hover:text-white"
                      >
                        <span aria-hidden="true">{c.kind === 'match' ? '⚽' : '🏃'}</span>
                        <span className="tabular-nums">{d && m ? `${d}.${m}.` : '–'}</span>
                        <span className="w-full truncate text-[10px]">{c.label}</span>
                      </button>
                    </th>
                  )
                })}
                <th className="px-2 pb-1 text-right font-semibold" title="Schnitt der Noten 1–5 (0 zählt nicht)">
                  Ø
                </th>
                <th className="px-2 pb-1 text-right font-semibold" title={`Schnitt der letzten ${FORM_COUNT} Noten; Pfeil = klar besser/schlechter als der Schnitt`}>
                  Form
                </th>
                <th className="px-2 pb-1 text-right font-semibold" title="Wie oft Man of the Match">
                  🏆
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.playerId}>
                  <td className={`${sticky} border-t border-slate-800 px-2 py-1 whitespace-nowrap`}>
                    <span className="mr-1.5 inline-block w-5 text-right text-slate-400 tabular-nums">{r.number}</span>
                    {r.name || 'Ohne Namen'}
                  </td>
                  {r.cells.map((c, k) => (
                    <td key={k} className="border-t border-slate-800 px-0.5 py-1 text-center">
                      {c.mark !== null ? (
                        <span
                          className="relative inline-flex h-8 w-9 items-center justify-center rounded-md text-sm font-bold tabular-nums"
                          style={{ backgroundColor: markColor(c.mark), color: textOn(c.mark) }}
                          title={c.mark === NOT_PLAYED ? 'nicht eingesetzt' : (MARK_LEVELS.find((l) => l.mark === Math.round(c.mark!))?.name ?? '') + (c.motm ? ' · Man of the Match' : '')}
                        >
                          {cellText({ ...c, motm: false })}
                          {c.motm && <span className="absolute -top-1.5 -right-1 text-xs">🏆</span>}
                        </span>
                      ) : (
                        <span className="text-slate-700">{c.motm ? '🏆' : '·'}</span>
                      )}
                    </td>
                  ))}
                  <td className="border-t border-slate-800 px-2 py-1 text-right font-bold tabular-nums" style={r.average !== null ? { color: markColor(r.average) } : undefined}>
                    {markText(r.average)}
                  </td>
                  <td
                    className="border-t border-slate-800 px-2 py-1 text-right whitespace-nowrap tabular-nums"
                    title={r.trend === 'up' ? 'Zuletzt besser als im Schnitt' : r.trend === 'down' ? 'Zuletzt schwächer als im Schnitt' : undefined}
                  >
                    {markText(r.form)}
                    {r.trend === 'up' && <span className="ml-1 text-emerald-400">↑</span>}
                    {r.trend === 'down' && <span className="ml-1 text-rose-400">↓</span>}
                  </td>
                  <td className="border-t border-slate-800 px-2 py-1 text-right text-amber-300 tabular-nums">{r.motm || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Nur bewertete Spiele/Trainings im gewählten Zeitraum. 5 sehr gut · 4 gut · 3 Durchschnitt · 2 schwach · 1 Totalversager · 0 nicht eingesetzt (zählt nicht), „·“ = keine Note, 🏆 = Man of the Match. Form = Schnitt der letzten {FORM_COUNT} Noten. Spaltenkopf antippen öffnet Spiel oder Einheit.
      </p>
    </section>
  )
}
