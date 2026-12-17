import { useState } from 'react'
import { canKeepOnline, sixesOnline, type OnlineRound, type OnlineTurn, type PublicTable } from '../../schocken/online'
import { throwValue } from '../../schocken/rules'
import { turnRoll } from '../../schocken/dice'
import { buttonClass } from '../ui'
import { Cup } from './SchockenDice'
import { Dice, Die, Discs } from './SchockenParts'
import type { OnlineAction } from './useSchockTable'

const throwsText = (n: number) => `${n} Wurf${n === 1 ? '' : 'e'}`

/** Players of the round in throwing order, covered throws as a cup. */
export function OnlineTurnRows({ round: r, name, members, me }: { round: OnlineRound; name: (id: string) => string; members: string[]; me?: string }) {
  const done = r.index >= r.turns.length
  const row = (t: OnlineTurn, i: number) => {
    const now = i === r.index && !done
    const covered = t.done && (t.hidden || (r.rules.hidden && !r.revealed && t.playerId !== me))
    const value = t.done && !covered && t.throws > 0 ? throwValue(turnRoll(t)) : null
    return (
      <li key={t.playerId} className={`flex items-center gap-2 rounded px-2 py-1 ${now ? 'bg-emerald-900/60 ring-1 ring-emerald-500' : 'bg-slate-800'}`}>
        <span className="w-5 text-xs text-slate-500">{i + 1}.</span>
        <b className="min-w-0 flex-1 truncate text-slate-100">
          {name(t.playerId)}
          {t.playerId === me ? ' (du)' : ''}
          {members.includes(t.playerId) && (
            <span className="ml-1 text-xs font-normal" title="am eigenen Handy" aria-label="am eigenen Handy">
              📱
            </span>
          )}
        </b>
        <span className="text-xs text-slate-400">{t.done ? throwsText(t.throws) : now ? (t.throws ? `würfelt (${t.throws})` : 'ist dran') : 'wartet'}</span>
        {covered ? <Cup /> : t.throws > 0 && (t.done || now) ? <Dice roll={turnRoll(t)} size={18} /> : null}
        {value && <span className="w-28 truncate text-right text-xs text-amber-200">{value.name}</span>}
      </li>
    )
  }
  return <ol className="flex flex-col gap-1">{r.turns.map(row)}</ol>
}

/** The dice of the player whose turn it is, with the buttons (for the own turn or the host's "für … würfeln"). */
export function OnlineTurnPanel({ round: r, who, busy, onAct }: { round: OnlineRound; who: string; busy: boolean; onAct: (action: OnlineAction, keep: boolean[]) => Promise<boolean> }) {
  const [pick, setPick] = useState<boolean[]>([false, false, false])
  const [shake, setShake] = useState(0)
  const turn = r.turns[r.index]
  if (!turn) return null
  const sixes = sixesOnline(r)

  async function act(action: OnlineAction) {
    if (await onAct(action, pick)) {
      setPick([false, false, false])
      if (action === 'roll') {
        setShake((s) => s + 1)
        navigator.vibrate?.(30)
      }
    }
  }

  return (
    <section className="flex flex-col items-center gap-3 rounded-lg border border-emerald-700 bg-slate-950 p-4">
      <div className="text-center">
        <div className="text-2xl font-bold text-white">{who}</div>
        <div className="text-sm text-slate-400">
          Wurf {turn.throws} von {r.limit}
          {r.index > 0 && r.rules.starterSetsLimit && !r.belly ? ` (vorgelegt: ${throwsText(r.limit)})` : ''}
          {r.belly ? ' · Bauchstich' : ''}
        </div>
      </div>
      <div key={shake} className="schock-dice-roll flex gap-3">
        {turn.dice.map((d, i) => {
          const kept = turn.kept[i]
          const chosen = pick[i]
          const can = canKeepOnline(r, i)
          return (
            <button
              key={i}
              type="button"
              disabled={!can || busy}
              aria-pressed={kept || chosen}
              aria-label={d ? `Würfel ${d}${kept ? ', liegt' : chosen ? ', wird beiseitegelegt' : ''}` : 'noch nicht geworfen'}
              onClick={() => setPick(pick.map((p, j) => (j === i ? !p : p)))}
              className={`flex flex-col items-center gap-1 rounded-xl p-1 ${kept ? 'ring-2 ring-amber-400' : chosen ? 'ring-2 ring-emerald-400' : ''} ${can ? 'cursor-pointer' : 'cursor-default'}`}
            >
              {d ? <Die value={d} size={64} /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-dashed border-slate-600 text-2xl text-slate-600">?</span>}
              <span className="h-4 text-xs text-slate-400">{kept ? 'liegt' : chosen ? 'beiseite' : ''}</span>
            </button>
          )
        })}
      </div>
      {turn.throws > 0 && turn.throws < r.limit && (
        <p className="text-center text-xs text-slate-500">
          Würfel antippen, die liegen bleiben sollen
          {r.rules.keep === 'ones' ? ' (nur Einser)' : ''}.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" disabled={busy || turn.throws >= r.limit} className={`${buttonClass} bg-emerald-700 px-6 py-3 text-lg hover:bg-emerald-600`} onClick={() => void act('roll')}>
          {busy ? '🎲 …' : '🎲 Würfeln'}
        </button>
        {sixes > 0 && (
          <button type="button" disabled={busy} className={`${buttonClass} py-3`} onClick={() => void act('sixes')}>
            ⇄ {sixes === 2 ? 'Drei Sechser → zwei Einser' : 'Zwei Sechser → ein Einser'}
          </button>
        )}
        {turn.throws > 0 && !turn.mustRoll && (
          <button type="button" disabled={busy} className={`${buttonClass} py-3`} onClick={() => void act('finish')}>
            ✓ Fertig
          </button>
        )}
      </div>
      {turn.mustRoll && <p className="text-sm text-amber-200">Getauscht – jetzt noch einmal würfeln.</p>}
    </section>
  )
}

/** Discs, middle, section and the latest log lines as everybody at the table sees them. */
export function OnlineTableSummary({ table: t, me }: { table: PublicTable; me?: string }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
        <b className="text-white">{t.phase === 'final' ? 'Finale' : `${t.half}. Hälfte`}</b>
        <span>· Spiel {t.game}</span>
        <span className="flex items-center gap-1">
          · Mitte <Discs count={t.middle} small />
        </span>
        {t.belly && <span className="rounded bg-amber-700 px-1.5 text-xs text-white">Bauchstich</span>}
      </div>
      <ul className="flex flex-col gap-1">
        {t.players.map((p) => (
          <li key={p.id} className={`flex items-center gap-2 text-sm ${p.active ? 'text-slate-100' : 'text-slate-500'}`}>
            <span className="min-w-0 flex-1 truncate">
              {p.name}
              {p.id === me ? ' (du)' : ''}
            </span>
            <Discs count={p.discs} small />
          </li>
        ))}
      </ul>
      {t.log.length > 0 && (
        <ul className="flex flex-col gap-0.5 border-t border-slate-800 pt-2 text-xs text-slate-400" aria-label="Letzte Runden">
          {t.log.map((l, i) => (
            <li key={i} className={i === 0 ? 'text-slate-200' : ''}>
              {l}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
