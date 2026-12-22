import { useState } from 'react'
import { createId } from '../../teams/match'
import {
  bookDiceRound,
  canKeep,
  currentTurn,
  finishTurn,
  previewDiceRound,
  revealRound,
  roll,
  roundComplete,
  roundFits,
  roundStarted,
  sixesToTurn,
  startRound,
  turnRoll,
  turnSixes,
  type DiceRound,
  type DiceRules,
  type DiceTurn,
} from '../../schocken/dice'
import { playerName, type Evening } from '../../schocken/evening'
import { throwValue } from '../../schocken/rules'
import { buttonClass } from '../ui'
import { Dice, Die } from './SchockenParts'

/** A covered cup instead of the dice (hidden until everybody is done). */
export function Cup({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="verdeckt" className="shrink-0">
      <path d="M5 4h14l-2 16H7z" fill="#7c2d12" stroke="#fdba74" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M6 8h12" stroke="#fdba74" strokeWidth="1" />
    </svg>
  )
}

const throwsText = (n: number) => `${n} Wurf${n === 1 ? '' : 'e'}`

/** Throwing on the device: it goes round the table, each player throws, then the round is booked as usual. */
export function SchockenDice({ evening: e, rules, onChange }: { evening: Evening; rules: DiceRules; onChange: (change: (e: Evening) => Evening) => boolean }) {
  // dice the player tapped since the last throw (a tap toggles: puts aside or takes a die back)
  const [pick, setPick] = useState<boolean[]>([false, false, false])
  const [shake, setShake] = useState(0)
  const round = roundFits(e, e.diceRound) ? e.diceRound : null

  if (!round)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-slate-300">
          Der Becher geht reihum ab <b>{playerName(e, e.starterId)}</b>
          {e.belly ? ' – Bauchstich: jeder genau ein Wurf.' : '.'}
        </p>
        <button type="button" className={`${buttonClass} bg-emerald-700 px-5 py-3 text-base hover:bg-emerald-600`} onClick={() => onChange((x) => ({ ...x, diceRound: startRound(x, rules) }))}>
          🎲 Runde starten
        </button>
      </div>
    )

  const r: DiceRound = round
  const turn = currentTurn(r)
  const done = roundComplete(r)
  const covered = r.rules.hidden && !r.revealed

  const change = (f: (r: DiceRound) => DiceRound) => onChange((x) => (x.diceRound ? { ...x, diceRound: f(x.diceRound) } : x))

  function throwDice() {
    if (
      change((x) => {
        const before = x.index
        const t = currentTurn(x)
        const next = roll(x, pick.map((p, i) => (t?.kept[i] ?? false) !== p))
        if (next.index !== before) navigator.vibrate?.([30, 40, 30])
        else navigator.vibrate?.(30)
        return next
      })
    ) {
      setPick([false, false, false])
      setShake((s) => s + 1)
    }
  }

  function stop() {
    if (change(finishTurn)) setPick([false, false, false])
  }

  let sentence = ''
  let ok = false
  if (done && !covered) {
    try {
      sentence = previewDiceRound(e, r, e.updatedAt)
      ok = true
    } catch (err) {
      sentence = (err as Error).message
    }
  }

  const row = (t: DiceTurn, i: number) => {
    const now = i === r.index && !done
    const showDice = t.throws > 0 && (!covered || !t.done)
    const v = t.done && !covered ? throwValue(turnRoll(t)) : null
    return (
      <li key={t.playerId} className={`flex items-center gap-2 rounded px-2 py-1 ${now ? 'bg-emerald-900/60 ring-1 ring-emerald-500' : 'bg-slate-800'}`}>
        <span className="w-5 text-xs text-slate-500">{i + 1}.</span>
        <b className="min-w-0 flex-1 truncate text-slate-100">{playerName(e, t.playerId)}</b>
        <span className="text-xs text-slate-400">{t.done ? throwsText(t.throws) : now ? 'würfelt' : 'wartet'}</span>
        {t.done && covered ? <Cup /> : showDice && t.done ? <Dice roll={turnRoll(t)} size={18} /> : null}
        {v && <span className="w-28 truncate text-right text-xs text-amber-200">{v.name}</span>}
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1">{r.turns.map(row)}</ol>

      {turn && !done && (
        <section className="flex flex-col items-center gap-3 rounded-lg border border-emerald-700 bg-slate-950 p-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{playerName(e, turn.playerId)}</div>
            <div className="text-sm text-slate-400">
              Wurf {turn.throws} von {r.limit}
            </div>
          </div>
          <div key={shake} className="schock-dice-roll flex gap-3">
            {turn.dice.map((d, i) => {
              const kept = turn.kept[i]
              const aside = kept !== pick[i]
              const chosen = aside && !kept
              const back = !aside && kept
              const can = canKeep(r, i)
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!can}
                  aria-pressed={aside}
                  aria-label={d ? `Würfel ${d}${aside && kept ? ', liegt' : chosen ? ', wird beiseitegelegt' : back ? ', wird mitgewürfelt' : ''}` : 'noch nicht geworfen'}
                  onClick={() => setPick(pick.map((p, j) => (j === i ? !p : p)))}
                  className={`flex flex-col items-center gap-1 rounded-xl p-1 ${aside && kept ? 'ring-2 ring-amber-400' : chosen ? 'ring-2 ring-emerald-400' : back ? 'ring-2 ring-sky-400' : ''} ${can ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  {d ? <Die value={d} size={64} /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-dashed border-slate-600 text-2xl text-slate-600">?</span>}
                  <span className="h-4 text-xs text-slate-400">{aside && kept ? 'liegt' : chosen ? 'beiseite' : back ? 'mit' : ''}</span>
                </button>
              )
            })}
          </div>
          {turn.throws > 0 && turn.throws < r.limit && (
            <p className="text-center text-xs text-slate-500">
              Würfel antippen: beiseitelegen oder wieder mitwürfeln – beim 2. und 3. Wurf dürfen alle Würfel genommen werden
              {r.rules.keep === 'ones' ? ' (beiseitelegen nur Einser)' : ''}.
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className={`${buttonClass} bg-emerald-700 px-6 py-3 text-lg hover:bg-emerald-600`} onClick={throwDice}>
              🎲 Würfeln
            </button>
            {sixesToTurn(r) > 0 && (
              <button type="button" className={`${buttonClass} py-3`} onClick={() => change(turnSixes)}>
                ⇄ {sixesToTurn(r) === 2 ? 'Drei Sechser → zwei Einser' : 'Zwei Sechser → ein Einser'}
              </button>
            )}
            {turn.throws > 0 && !turn.mustRoll && (
              <button type="button" className={`${buttonClass} py-3`} onClick={stop}>
                ✓ Fertig
              </button>
            )}
          </div>
          {turn.mustRoll && <p className="text-sm text-amber-200">Getauscht – jetzt noch einmal würfeln.</p>}
          {turn.throws === 0 && r.index > 0 && r.rules.hidden && <p className="text-sm text-slate-400">Handy an {playerName(e, turn.playerId)} weitergeben.</p>}
        </section>
      )}

      {done && covered && (
        <button type="button" className={`${buttonClass} self-start bg-amber-600 px-5 py-3 text-base text-slate-950 hover:bg-amber-500`} onClick={() => change(revealRound)}>
          Alle fertig – aufdecken
        </button>
      )}

      {done && !covered && (
        <div className="flex flex-col gap-2 rounded bg-slate-800 p-2 sm:flex-row sm:items-center">
          <p className={`flex-1 text-sm ${ok ? 'text-slate-100' : 'text-amber-200'}`} aria-live="polite">
            {sentence}
          </p>
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={!ok} onClick={() => onChange((x) => bookDiceRound(x, Date.now(), createId))}>
            Runde buchen
          </button>
        </div>
      )}

      {!roundStarted(r) && <p className="text-xs text-slate-500">Aufgedeckt wird in dieser Reihenfolge; bei gleichem Wurf gewinnt, wer weiter vorne steht.</p>}
    </div>
  )
}
