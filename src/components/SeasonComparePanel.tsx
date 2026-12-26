import { useState } from 'react'
import type { Attendance } from '../teams/attendance'
import type { Match } from '../teams/match'
import {
  changeText,
  COMPARE_PRESETS,
  compareRanges,
  compareSeason,
  MIN_DATA,
  PLAYER_METRICS,
  rangeProblem,
  sortComparison,
  valueText,
  type ComparePreset,
  type CompareSort,
  type CompareValue,
  type RangePair,
} from '../teams/seasonCompare'
import { rangeText } from '../teams/seasonPdf'
import type { Team } from '../teams/team'
import { downloadBlob } from '../export/download'
import { buttonClass, inputClass } from './ui'

function Change({ value, lowerIsBetter = false }: { value: CompareValue; lowerIsBetter?: boolean }) {
  const good = value.change !== null && value.change !== 0 && value.change > 0 !== lowerIsBetter
  const colour = value.change ? (good ? 'text-emerald-300' : 'text-amber-300') : 'text-slate-400'
  return <span className={`text-xs font-semibold whitespace-nowrap ${colour}`}>{changeText(value)}</span>
}

/** "⚖ Vergleichen" in the season evaluation: two date ranges side by side, for the team and per player. */
export function SeasonComparePanel({ team, matches, attendance, today }: { team: Team; matches: Match[]; attendance: Attendance[]; today: string }) {
  const [preset, setPreset] = useState<ComparePreset>(() => {
    // The spring half is empty until it starts: then the two parts of the autumn say more.
    const spring = compareRanges('halves', today).after.from
    return today >= spring && [...matches, ...attendance].some((x) => x.date >= spring && x.date <= today) ? 'halves' : 'autumn'
  })
  const [custom, setCustom] = useState<RangePair>(() => compareRanges('autumn', today))
  const [sort, setSort] = useState<{ key: CompareSort; descending: boolean }>({ key: 'number', descending: false })

  const ranges = preset === 'custom' ? custom : compareRanges(preset, today)
  const problem = rangeProblem(ranges)
  const c = compareSeason(team, matches, attendance, ranges, today)
  const players = sortComparison(c.players, sort.key, sort.descending)
  const [busy, setBusy] = useState(false)
  const empty = c.games.before + c.games.after + c.trainings.before + c.trainings.after === 0
  async function makePdf() {
    setBusy(true)
    try {
      const { seasonComparePdf } = await import('../teams/seasonComparePdf')
      const { blob, fileName } = await seasonComparePdf(team.name, preset === 'autumn' ? 'Halbzeitbilanz' : 'Zeiträume im Vergleich', ranges, c, today)
      downloadBlob(blob, fileName)
    } catch (err) {
      console.error(err)
      window.alert('Das PDF konnte nicht erstellt werden.')
    } finally {
      setBusy(false)
    }
  }
  const chooseSort = (key: CompareSort) => setSort((s) => (s.key === key ? { key, descending: !s.descending } : { key, descending: key !== 'number' && key !== 'name' }))
  const head = (key: CompareSort, name: string, title: string, className = '') => (
    <th key={key} aria-sort={sort.key === key ? (sort.descending ? 'descending' : 'ascending') : 'none'} className={className}>
      <button type="button" title={`${title} – antippen sortiert`} onClick={() => chooseSort(key)} className={`min-h-10 w-full px-2 text-left font-semibold whitespace-nowrap hover:text-white ${sort.key === key ? 'text-white' : ''}`}>
        {name}
        {sort.key === key ? (sort.descending ? ' ▾' : ' ▴') : ''}
      </button>
    </th>
  )
  const sides = [
    { key: 'before', name: 'Vorher' },
    { key: 'after', name: 'Nachher' },
  ] as const

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label="Was vergleichen" className="flex flex-wrap gap-1 rounded-lg bg-slate-800 p-1">
        {COMPARE_PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={preset === p.key}
            onClick={() => {
              if (p.key === 'custom' && preset !== 'custom') setCustom(ranges)
              setPreset(p.key)
            }}
            className={`min-h-10 rounded-md px-3 text-sm ${preset === p.key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
          >
            {p.name}
          </button>
        ))}
      </div>
        <button type="button" className={buttonClass} disabled={busy || empty} title={empty ? 'In beiden Zeiträumen gibt es noch keine Spiele oder Trainings' : 'Bilanz fürs Trainerteam: Mannschaft, Auffälliges und alle Spieler'} onClick={makePdf}>
          📄 PDF
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {sides.map(({ key, name }) => {
          const r = c.records[key]
          return (
            <section key={key} aria-label={name} className="flex flex-col gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200">
              <h3 className="font-semibold text-white">
                {name} <span className="font-normal text-slate-400">· {rangeText(ranges[key])}</span>
              </h3>
              {preset === 'custom' && (
                <div className="flex flex-wrap gap-2">
                  {(['from', 'to'] as const).map((end) => (
                    <label key={end} className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-slate-400">
                      {end === 'from' ? 'Von' : 'Bis'}
                      <input type="date" className={`${inputClass} w-full min-w-0`} value={custom[key][end]} onChange={(e) => setCustom({ ...custom, [key]: { ...custom[key], [end]: e.target.value } })} />
                    </label>
                  ))}
                </div>
              )}
              <p>
                {r.games} {r.games === 1 ? 'Spiel' : 'Spiele'}: {r.wins} S / {r.draws} U / {r.losses} N · Tore {r.goalsFor}:{r.goalsAgainst}
              </p>
              <p>
                {c.trainings[key]} {c.trainings[key] === 1 ? 'Training' : 'Trainings'} mit Anwesenheit
              </p>
            </section>
          )
        })}
      </div>
      {problem && <p className="text-sm text-amber-300">⚠ {problem}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {c.team.map((r) => (
          <div key={r.key} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <p className="text-xs text-slate-400">{r.name}</p>
            <p className="text-lg font-bold whitespace-nowrap text-white tabular-nums">
              {valueText(r.value.before, r.unit)} → {valueText(r.value.after, r.unit)}
            </p>
            <Change value={r.value} lowerIsBetter={r.lowerIsBetter} />
          </div>
        ))}
      </div>

      {players.length === 0 ? (
        <p className="text-sm text-slate-400">Der Kader ist leer.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900">
          <table className="w-full text-sm text-slate-200">
            <thead className="text-xs text-slate-400">
              <tr>
                {head('number', 'Nr.', 'Rückennummer')}
                {head('name', 'Spieler', 'Name', 'sticky left-0 z-10 bg-slate-900')}
                {PLAYER_METRICS.map((m) => head(m.key, m.name, `${m.title}, nach Veränderung`))}
                <th className="px-2 text-left font-semibold">Tore</th>
              </tr>
            </thead>
            <tbody>
              {players.map((r) => (
                <tr key={r.playerId} className="border-t border-slate-800 align-top">
                  <td className="px-2 py-1.5 font-semibold text-slate-400 tabular-nums">{r.number}</td>
                  <td className="sticky left-0 z-10 max-w-32 bg-slate-900 px-2 py-1.5 break-words sm:max-w-none">{r.name || 'Ohne Namen'}</td>
                  {PLAYER_METRICS.map((m) => (
                    <td key={m.key} className="px-2 py-1.5 tabular-nums">
                      <span className="block whitespace-nowrap">
                        {valueText(r.values[m.key].before, m.unit)} → {valueText(r.values[m.key].after, m.unit)}
                      </span>
                      {m.key === 'play' && (r.before.possibleMinutes > 0 || r.after.possibleMinutes > 0) && (
                        <span className="block text-xs whitespace-nowrap text-slate-400">
                          {r.before.minutes} → {r.after.minutes} Min.
                        </span>
                      )}
                      <Change value={r.values[m.key]} />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 whitespace-nowrap tabular-nums">
                    {r.before.goals} → {r.after.goals}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-400">
        Spaltenkopf antippen: größte Verbesserung zuerst, noch einmal: größter Rückgang zuerst. ▲▼ gibt es erst ab {MIN_DATA} Spielen, Trainings oder Noten in beiden Zeiträumen. Bei % sind es Prozentpunkte. Tore sind ohne Pfeil, weil die Zahl der Spiele verschieden sein kann. Geplante Spiele zählen nicht mit.
      </p>
    </div>
  )
}
