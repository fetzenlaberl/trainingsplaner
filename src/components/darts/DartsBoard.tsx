import { useEffect, useState } from 'react'
import {
  checkout,
  currentLeg,
  dartLabel,
  DartsError,
  dartPoints,
  enterDarts,
  enterTotal,
  isOpen,
  matchStats,
  nextPlayer,
  remaining,
  resultText,
  scoreDarts,
  standing,
  undoVisit,
  visitOver,
  type Dart,
  type DartsMatch,
} from '../../darts/darts'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, toggleButtonClass } from '../ui'
import { DartsStatsTable } from './DartsStatsTable'

type Mode = 'total' | 'darts'
const QUICK = [26, 41, 45, 60, 81, 85, 100, 140, 180]
const MODE_KEY = 'trainingsplaner-darts-mode'

/** The running match: scores, whose turn, finish hint, keypad or dart-by-dart input. */
export function DartsBoard({
  match,
  onChange,
  onError,
  onRematch,
  onEnd,
}: {
  match: DartsMatch
  onChange: (m: DartsMatch) => void
  onError: (msg: string) => void
  onRematch: () => void
  onEnd: (keep: boolean) => void
}) {
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) === 'darts' ? 'darts' : 'total'))
  const [typed, setTyped] = useState('')
  const [darts, setDarts] = useState<Dart[]>([])
  const [mult, setMult] = useState<1 | 2 | 3>(1)
  const [askDarts, setAskDarts] = useState<number | null>(null)
  const [sharing, setSharing] = useState(false)
  const [showStats, setShowStats] = useState(false)

  const over = match.winner !== undefined
  const leg = currentLeg(match)
  const rest = remaining(match)
  const active = nextPlayer(match)
  const st = standing(match)
  const stats = matchStats(match)
  const pending = darts.length ? scoreDarts(match, darts) : null
  const left = rest[active] - (pending && !pending.bust ? pending.scored : 0)
  const hint = !over && match.settings.out !== 'single' && left <= 170 && isOpen(match, leg, active) ? checkout(left, match.settings.out, 3 - darts.length) : null

  useEffect(() => localStorage.setItem(MODE_KEY, mode), [mode])

  function apply(change: () => DartsMatch) {
    try {
      onChange(change())
      onError('')
      return true
    } catch (e) {
      onError(e instanceof DartsError || e instanceof Error ? e.message : 'Das ging nicht.')
      return false
    }
  }

  function bookTotal(total: number) {
    if (!Number.isFinite(total)) return
    if (total === rest[active] && total > 0) {
      setAskDarts(total)
      return
    }
    if (apply(() => enterTotal(match, total))) setTyped('')
  }

  function addDart(d: Dart) {
    const next = [...darts, d]
    setMult(1)
    if (visitOver(match, next)) {
      if (apply(() => enterDarts(match, next))) setDarts([])
    } else setDarts(next)
  }

  function undo() {
    if (darts.length) setDarts(darts.slice(0, -1))
    else if (typed) setTyped('')
    else onChange(undoVisit(match))
    setAskDarts(null)
  }

  const visits = [...leg.visits].reverse().slice(0, 12)
  const legNo = match.legs.length

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
        <b className="text-white">
          {match.settings.sets > 1 ? `Satz ${st.setNo} · ` : ''}Leg {legNo}
        </b>
        <span>
          {match.settings.start} · First to {match.settings.legs}
          {match.settings.sets > 1 ? ` Legs je Satz, ${match.settings.sets} Sätze` : ' Legs'}
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" className={buttonClass} onClick={() => setShowStats((v) => !v)} aria-pressed={showStats}>
            📊 Statistik
          </button>
          <button type="button" className={buttonClass} onClick={() => setSharing(true)}>
            📤 Teilen
          </button>
        </span>
      </div>

      <div className={`grid gap-2 ${match.players.length <= 2 ? 'grid-cols-2' : match.players.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {match.players.map((name, i) => {
          const on = !over && i === active
          const last = [...leg.visits].reverse().find((v) => v.player === i)
          return (
            <div key={i} className={`flex flex-col rounded-lg border p-2 ${on ? 'border-emerald-400 bg-emerald-950/60' : match.winner === i ? 'border-amber-400 bg-amber-950/40' : 'border-slate-700 bg-slate-900'}`}>
              <div className="flex items-center gap-1 text-sm">
                {leg.starter === i && <span title="Hat dieses Leg begonnen">●</span>}
                <b className="truncate text-white">{name}</b>
                <span className="ml-auto text-xs text-slate-400">
                  {match.settings.sets > 1 ? `S ${st.sets[i]} · ` : ''}L {st.legs[i]}
                </span>
              </div>
              <div className={`text-center font-mono text-5xl font-bold tabular-nums ${on ? 'text-white' : 'text-slate-300'}`}>{on && pending && !pending.bust ? left : rest[i]}</div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Ø {stats[i].average.toFixed(1)}</span>
                <span>{last ? (last.bust ? 'Bust' : `zuletzt ${last.scored}`) : ''}</span>
              </div>
              {!isOpen(match, leg, i) && <span className="text-center text-xs text-amber-300">braucht ein Doppel zum Einstieg</span>}
            </div>
          )
        })}
      </div>

      {over ? (
        <section className="flex flex-col gap-3 rounded-lg border border-amber-500 bg-slate-900 p-3">
          <b className="text-xl text-amber-300">🏆 {match.players[match.winner!]} gewinnt!</b>
          <DartsStatsTable match={match} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={onRematch}>
              🔁 Revanche
            </button>
            <button type="button" className={buttonClass} onClick={() => onEnd(true)}>
              Neues Spiel
            </button>
            <button type="button" className={buttonClass} onClick={undo}>
              ↶ Letzte Aufnahme zurück
            </button>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-white">{match.players[active]} wirft</b>
            {hint ? (
              <span className="rounded bg-emerald-800 px-2 py-0.5 text-sm font-semibold text-white" title="Vorschlag zum Auschecken">
                ✔ {hint.map(dartLabel).join(' · ')}
              </span>
            ) : left <= 170 && match.settings.out !== 'single' && left > 1 ? (
              <span className="text-xs text-slate-400">kein Finish mit {3 - darts.length} Dart{3 - darts.length === 1 ? '' : 's'}</span>
            ) : null}
            <span className="ml-auto flex gap-1" role="group" aria-label="Eingabe">
              <button type="button" className={toggleButtonClass(mode === 'total')} onClick={() => (setMode('total'), setDarts([]))}>
                Summe
              </button>
              <button type="button" className={toggleButtonClass(mode === 'darts')} onClick={() => (setMode('darts'), setTyped(''))}>
                Pro Dart
              </button>
            </span>
          </div>

          {askDarts !== null ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-slate-200">
                Gecheckt mit {askDarts}! Mit wie vielen Darts{match.settings.out === 'double' ? ' (letzter auf ein Doppel)' : ''}?
              </p>
              <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`${buttonClass} flex-1 justify-center bg-emerald-700 text-lg hover:bg-emerald-600`}
                    onClick={() => {
                      if (apply(() => enterTotal(match, askDarts, n))) setTyped('')
                      setAskDarts(null)
                    }}
                  >
                    {n}
                  </button>
                ))}
                <button type="button" className={buttonClass} onClick={() => setAskDarts(null)}>
                  Abbrechen
                </button>
              </div>
            </div>
          ) : mode === 'total' ? (
            <div className="flex flex-col gap-2">
              <form
                className="flex gap-2"
                onSubmit={(ev) => {
                  ev.preventDefault()
                  if (typed !== '') bookTotal(Number(typed))
                }}
              >
                <input
                  aria-label="Punkte dieser Aufnahme"
                  inputMode="numeric"
                  className="min-h-12 w-full rounded-md border border-slate-600 bg-slate-800 px-3 text-center font-mono text-3xl text-white focus:border-emerald-500 focus:outline-none"
                  value={typed}
                  placeholder="0"
                  onChange={(ev) => setTyped(ev.target.value.replace(/\D/g, '').slice(0, 3))}
                />
                <button type="submit" className={`${buttonClass} bg-emerald-700 px-5 text-lg hover:bg-emerald-600`} disabled={typed === ''}>
                  OK
                </button>
              </form>
              <div className="grid grid-cols-3 gap-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
                  <button key={k} type="button" className={`${buttonClass} justify-center text-xl`} onClick={() => setTyped((t) => (t + k).slice(0, 3))}>
                    {k}
                  </button>
                ))}
                <button type="button" className={`${buttonClass} justify-center`} onClick={() => setTyped((t) => t.slice(0, -1))}>
                  ⌫
                </button>
                <button type="button" className={`${buttonClass} justify-center text-xl`} onClick={() => setTyped((t) => (t + '0').slice(0, 3))}>
                  0
                </button>
                <button type="button" className={`${buttonClass} justify-center`} onClick={() => bookTotal(0)}>
                  0 / Bust
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {QUICK.map((n) => (
                  <button key={n} type="button" className={`${buttonClass} min-w-12 justify-center`} onClick={() => bookTotal(n)}>
                    {n}
                  </button>
                ))}
                {rest[active] <= 180 && (
                  <button type="button" className={`${buttonClass} bg-emerald-800 hover:bg-emerald-700`} onClick={() => bookTotal(rest[active])}>
                    ✔ Rest {rest[active]}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex min-h-10 items-center gap-2 text-lg text-white">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`min-w-16 rounded border px-2 py-1 text-center font-mono ${darts[i] ? 'border-emerald-500' : 'border-slate-700 text-slate-500'}`}>
                    {darts[i] ? dartLabel(darts[i]) : `${i + 1}.`}
                  </span>
                ))}
                <span className="text-sm text-slate-300">= {darts.reduce((s, d) => s + dartPoints(d), 0)}</span>
              </div>
              <div className="flex gap-1" role="group" aria-label="Feld">
                {(
                  [
                    [1, 'Single'],
                    [2, 'Double'],
                    [3, 'Triple'],
                  ] as const
                ).map(([m, name]) => (
                  <button key={m} type="button" className={`${toggleButtonClass(mult === m)} flex-1 justify-center`} onClick={() => setMult(m)}>
                    {name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {Array.from({ length: 20 }, (_, i) => i + 1).map((v) => (
                  <button key={v} type="button" className={`${buttonClass} justify-center text-lg`} onClick={() => addDart({ mult, value: v })}>
                    {mult === 3 ? 'T' : mult === 2 ? 'D' : ''}
                    {v}
                  </button>
                ))}
                <button type="button" className={`${buttonClass} justify-center`} onClick={() => addDart({ mult: 1, value: 25 })}>
                  25
                </button>
                <button type="button" className={`${buttonClass} justify-center`} onClick={() => addDart({ mult: 2, value: 25 })}>
                  Bull
                </button>
                <button type="button" className={`${buttonClass} col-span-2 justify-center`} onClick={() => addDart({ mult: 1, value: 0 })}>
                  Daneben
                </button>
                <button type="button" className={`${buttonClass} justify-center`} disabled={darts.length === 0} onClick={() => apply(() => enterDarts(match, darts)) && setDarts([])}>
                  Fertig
                </button>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={undo} disabled={!darts.length && !typed && leg.visits.length === 0 && match.legs.length === 1}>
              ↶ Rückgängig
            </button>
            <button type="button" className={`${buttonClass} ml-auto`} onClick={() => window.confirm('Spiel abbrechen? Es wird bei den früheren Spielen abgelegt.') && onEnd(true)}>
              Spiel beenden
            </button>
          </div>
        </section>
      )}

      {showStats && !over && (
        <section className="rounded-lg border border-slate-700 bg-slate-900 p-2">
          <DartsStatsTable match={match} />
        </section>
      )}

      {visits.length > 0 && (
        <section className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-sm">
          <b className="text-slate-300">Aufnahmen in diesem Leg</b>
          <ul className="mt-1 flex flex-col gap-0.5">
            {visits.map((v, i) => (
              <li key={leg.visits.length - i} className="flex gap-2 text-slate-300">
                <span className="w-24 truncate">{match.players[v.player]}</span>
                <span className={`w-12 text-right font-mono ${v.bust ? 'text-red-400' : v.checkout ? 'text-amber-300' : v.scored >= 100 ? 'text-emerald-300' : ''}`}>{v.bust ? 'Bust' : v.scored}</span>
                <span className="text-xs text-slate-500">
                  {v.detail ? v.detail.map(dartLabel).join(' ') : ''}
                  {v.checkout ? ` ✔ Check-out (${v.darts} Dart${v.darts === 1 ? '' : 's'})` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sharing && <MessageDialog title="Darts-Ergebnis teilen" initial={resultText(match)} onClose={() => setSharing(false)} />}
    </div>
  )
}
