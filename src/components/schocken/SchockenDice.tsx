import { useEffect, useState } from 'react'
import { createId } from '../../teams/match'
import {
  bookAndContinue,
  canKeep,
  currentTurn,
  finishTurn,
  isCovered,
  nextToUncover,
  previewDiceRound,
  roll,
  roundComplete,
  roundFits,
  roundStarted,
  sixesToTurn,
  startRound,
  turnSixes,
  uncoverNext,
  type DiceRound,
  type DiceRules,
} from '../../schocken/dice'
import { playerName, type Evening } from '../../schocken/evening'
import { buttonClass } from '../ui'
import { AutoContinue, PeekButton, StopBar, TurnRow } from './SchockenFlow'
import { Die } from './SchockenParts'

/**
 * Throwing on the device: it goes round the table, each player throws, the covered
 * last throws are uncovered one after the other, then the round is booked and the next one starts. */
export function SchockenDice({ evening: e, rules, onChange }: { evening: Evening; rules: DiceRules; onChange: (change: (e: Evening) => Evening) => boolean }) {
  // dice the player tapped since the last throw (a tap toggles: puts aside or takes a die back)
  const [pick, setPick] = useState<boolean[]>([false, false, false])
  const [shake, setShake] = useState(0)
  const round = roundFits(e, e.diceRound) ? e.diceRound : null

  // Bauchstich or another player was added before the first throw: start the round again by itself
  const outdated = !round && !!e.diceRound && !roundStarted(e.diceRound) && !e.ended
  useEffect(() => {
    if (outdated) onChange((x) => ({ ...x, diceRound: startRound(x, rules) }))
  }, [outdated, rules, onChange])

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
  const paused = !!r.paused
  const lifting = nextToUncover(r)
  // the throw just made and covered: only for its player, until the next one throws
  const last = r.turns[r.index - 1]
  const peek = last && isCovered(r, last) && (!turn || turn.throws === 0) ? last : null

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
  if (r.revealed) {
    try {
      sentence = previewDiceRound(e, r, e.updatedAt)
      ok = true
    } catch (err) {
      sentence = (err as Error).message
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1">
        {r.turns.map((t, i) => (
          <TurnRow key={t.playerId} n={i + 1} name={playerName(e, t.playerId)} turn={t} covered={isCovered(r, t)} now={(i === r.index && !done) || t === lifting} status={t === lifting ? 'deckt auf' : undefined} />
        ))}
      </ol>

      <StopBar
        paused={paused}
        canResume
        onStop={() => change((x) => ({ ...x, paused: true }))}
        onResume={() => change((x) => ({ ...x, paused: undefined }))}
        onRestart={() => onChange((x) => ({ ...x, diceRound: { ...startRound(x, rules), paused: true } }))}
      />

      {peek && <PeekButton key={`${e.roundCount}-${peek.playerId}`} name={playerName(e, peek.playerId)} dice={peek.dice} />}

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
                  disabled={!can || paused}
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
            <button type="button" className={`${buttonClass} bg-emerald-700 px-6 py-3 text-lg hover:bg-emerald-600`} disabled={paused} onClick={throwDice}>
              🎲 Würfeln
            </button>
            {sixesToTurn(r) > 0 && (
              <button type="button" className={`${buttonClass} py-3`} disabled={paused} onClick={() => change(turnSixes)}>
                ⇄ {sixesToTurn(r) === 2 ? 'Drei Sechser → zwei Einser' : 'Zwei Sechser → ein Einser'}
              </button>
            )}
            {turn.throws > 0 && !turn.mustRoll && (
              <button type="button" className={`${buttonClass} py-3`} disabled={paused} onClick={stop}>
                ✓ Fertig
              </button>
            )}
          </div>
          {turn.mustRoll && <p className="text-sm text-amber-200">Getauscht – jetzt noch einmal würfeln.</p>}
          {turn.throws === 0 && r.index > 0 && r.rules.hidden && <p className="text-sm text-slate-400">Handy an {playerName(e, turn.playerId)} weitergeben.</p>}
        </section>
      )}

      {lifting && (
        <button type="button" className={`${buttonClass} self-start bg-amber-500! px-5 py-3 text-base text-slate-950! hover:bg-amber-400!`} disabled={paused} onClick={() => change(uncoverNext)}>
          {playerName(e, lifting.playerId)}: Becher hoch – aufdecken
        </button>
      )}

      {r.revealed &&
        (ok && !paused ? (
          <AutoContinue key={e.roundCount} sentence={sentence} onGo={() => onChange((x) => bookAndContinue(x, rules, Date.now(), createId))} />
        ) : (
          <p className={`rounded bg-slate-800 p-2 text-sm ${ok ? 'text-slate-100' : 'text-amber-200'}`}>{sentence}</p>
        ))}

      {!roundStarted(r) && <p className="text-xs text-slate-500">Aufgedeckt wird in dieser Reihenfolge; bei gleichem Wurf gewinnt, wer weiter vorne steht.</p>}
    </div>
  )
}
