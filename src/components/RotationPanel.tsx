import { useState } from 'react'
import { absenceOn } from '../teams/absence'
import { matchPlayerLabel, type Match } from '../teams/match'
import { matchLength } from '../teams/matchStats'
import {
  changeText,
  EVERY_CHOICES,
  lineupForPlan,
  ON_FIELD_CHOICES,
  periodText,
  plannedMinutes,
  rotationChanges,
  suggestRotation,
  togglePlayer,
  wrongCounts,
} from '../teams/rotation'
import { exportRotationPdf } from '../teams/rotationPdf'
import { basePosition, type Team } from '../teams/team'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

/** "Wechselplan" in the match editor: fair playing time for everyone in the line-up. */
export function RotationPanel({
  match,
  team,
  day,
  onChange,
}: {
  match: Match
  team: Team
  /** Day the absences are checked for (match day, else today) */
  day: string
  onChange: (change: Partial<Match>) => void
}) {
  const rotation = match.rotation
  const lineup = match.players
  const length = matchLength(match)
  const absent = new Set(team.players.filter((p) => absenceOn(p.absences, day)).map((p) => p.id))
  const defaultKeeper =
    lineup.find((p) => p.role === 'starter' && !absent.has(p.playerId) && basePosition(team.players.find((t) => t.id === p.playerId)?.position ?? null) === 'TW')?.playerId ?? null
  const starters = lineup.filter((p) => p.role === 'starter').length
  const [onField, setOnField] = useState(rotation?.onField ?? Math.min(11, Math.max(4, starters || 7)))
  const [everyMin, setEveryMin] = useState(rotation?.everyMin ?? 10)
  const [keeperId, setKeeperId] = useState<string | null>(rotation ? rotation.keeperId : defaultKeeper)
  const label = (id: string) => matchPlayerLabel(lineup.find((p) => p.playerId === id))

  function suggest() {
    if (rotation && !window.confirm('Den bisherigen Wechselplan durch einen neuen Vorschlag ersetzen?')) return
    const players = lineup.filter((p) => !absent.has(p.playerId)).map((p) => ({ id: p.playerId, starter: p.role === 'starter' }))
    const next = suggestRotation(players, { onField, everyMin, keeperId }, length)
    // The first period becomes the starting line-up; players who are out leave the line-up.
    onChange({ rotation: next, players: lineupForPlan(lineup, next, absent) })
  }

  const minutes = rotation ? plannedMinutes(rotation) : new Map<string, number>()
  const wrong = rotation ? new Set(wrongCounts(rotation)) : new Set<number>()
  const outdated = rotation && rotation.periods[rotation.periods.length - 1].end !== length
  const excluded = lineup.filter((p) => absent.has(p.playerId))

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="font-semibold text-white">
        Wechselplan <span className="text-sm font-normal text-slate-400">· faire Spielzeit für alle aus der Aufstellung</span>
      </h3>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Auf dem Feld
          <select className={inputClass} value={onField} onChange={(e) => setOnField(Number(e.target.value))}>
            {ON_FIELD_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n} Spieler
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Wechsel
          <select className={inputClass} value={everyMin} onChange={(e) => setEveryMin(Number(e.target.value))}>
            {EVERY_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Torwart
          <select className={inputClass} value={keeperId ?? ''} onChange={(e) => setKeeperId(e.target.value || null)}>
            <option value="">wechselt mit</option>
            {lineup.filter((p) => !absent.has(p.playerId)).map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {matchPlayerLabel(p)} spielt durch
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={`${buttonClass} bg-emerald-700 text-white hover:bg-emerald-600`} disabled={lineup.length === 0} onClick={suggest}>
          {rotation ? 'Neu vorschlagen' : 'Plan vorschlagen'}
        </button>
        {rotation && (
          <>
            <button
              type="button"
              className={buttonClass}
              onClick={() =>
                exportRotationPdf(match, rotation, team.name).catch((err) => {
                  console.error(err)
                  window.alert('Das PDF konnte nicht erstellt werden.')
                })
              }
            >
              PDF für die Bank
            </button>
            <button
              type="button"
              className={dangerButtonClass}
              onClick={() => window.confirm('Wechselplan löschen?') && onChange({ rotation: undefined })}
            >
              Plan löschen
            </button>
          </>
        )}
      </div>
      {excluded.length > 0 && (
        <p className="text-xs text-violet-300">Fällt laut Kader aus, wird nicht eingeplant (und mit „Plan vorschlagen“ aus der Aufstellung genommen): {excluded.map((p) => matchPlayerLabel(p)).join(', ')}</p>
      )}
      {!rotation && (
        <p className="text-sm text-slate-400">
          „Plan vorschlagen“ verteilt die Spielzeit gleichmäßig auf alle, die in der Aufstellung als Startelf oder Bank stehen; wer im ersten
          Abschnitt spielt, wird Startelf. Danach kannst du einzelne Felder antippen und so von Hand tauschen.
        </p>
      )}
      {outdated && <p className="text-sm text-amber-300">Die Spieldauer hat sich geändert – „Neu vorschlagen“ passt den Plan an.</p>}
      {rotation && (
        <>
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr className="text-xs text-slate-400">
                  <th className="sticky left-0 bg-slate-900 px-2 py-1 text-left font-normal">Spieler</th>
                  {rotation.periods.map((p, i) => (
                    <th key={i} className={`px-1 py-1 text-center font-normal whitespace-nowrap ${wrong.has(i) ? 'text-amber-300' : ''}`}>
                      {periodText(p)}
                      <span className="block">
                        {p.ids.length}/{rotation.onField}
                      </span>
                    </th>
                  ))}
                  <th className="px-2 py-1 text-right font-normal">Min.</th>
                </tr>
              </thead>
              <tbody>
                {lineup.map((p) => (
                  <tr key={p.playerId}>
                    <td className={`sticky left-0 bg-slate-900 px-2 py-0.5 whitespace-nowrap ${absent.has(p.playerId) ? 'text-slate-500' : 'text-slate-200'}`}>
                      {matchPlayerLabel(p)}
                      {rotation.keeperId === p.playerId && <span className="ml-1 text-xs text-slate-400">(Tor)</span>}
                    </td>
                    {rotation.periods.map((period, i) => {
                      const on = period.ids.includes(p.playerId)
                      return (
                        <td key={i} className="px-0.5 py-0.5">
                          <button
                            type="button"
                            aria-pressed={on}
                            aria-label={`${matchPlayerLabel(p)} ${periodText(period)}: ${on ? 'auf dem Feld' : 'draußen'}`}
                            onClick={() => {
                              const next = togglePlayer(rotation, i, p.playerId)
                              // Changes in the first period change the starting line-up too.
                              onChange(i === 0 ? { rotation: next, players: lineupForPlan(lineup, next) } : { rotation: next })
                            }}
                            className={`h-9 w-full min-w-11 rounded-md text-xs font-bold ${on ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'}`}
                          >
                            {on ? '●' : ''}
                          </button>
                        </td>
                      )
                    })}
                    <td className="px-2 py-0.5 text-right text-slate-200 tabular-nums">{minutes.get(p.playerId) ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {wrong.size > 0 && <p className="text-xs text-amber-300">Gelb = in diesem Abschnitt stehen nicht {rotation.onField} Spieler auf dem Feld.</p>}
          <div className="flex flex-col gap-0.5 text-sm text-slate-300">
            <span className="font-semibold text-slate-200">Wechsel</span>
            {rotationChanges(rotation).length === 0 && <span className="text-slate-400">Keine Wechsel geplant.</span>}
            {rotationChanges(rotation).map((c) => (
              <span key={c.minute}>{changeText(c, label)}</span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
