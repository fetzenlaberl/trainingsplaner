import { useState } from 'react'
import { canCallBelly, canKeepOnline, sixesOnline, type OnlineRound, type OnlineTurn, type PublicTable } from '../../schocken/online'
import { euro, throwValue } from '../../schocken/rules'
import { throwOfEvening, type PublicStat } from '../../schocken/eveningStats'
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
export function OnlineTurnPanel({ round: r, who, busy, onAct }: { round: OnlineRound; who: string; busy: boolean; onAct: (action: OnlineAction, keep: boolean[]) => Promise<true | string> }) {
  const [pick, setPick] = useState<boolean[]>([false, false, false])
  // the answer of the last action stays until the next tap (polling must not wipe it)
  const [problem, setProblem] = useState('')
  const [shake, setShake] = useState(0)
  const turn = r.turns[r.index]
  if (!turn) return null
  const sixes = sixesOnline(r)

  async function act(action: OnlineAction) {
    setProblem('')
    const answer = await onAct(action, pick.map((p, i) => turn.kept[i] !== p))
    if (answer !== true) setProblem(answer)
    else {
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
          {r.belly ? ' · Bauchstich' : ''}
        </div>
      </div>
      <div key={shake} className="schock-dice-roll flex gap-3">
        {turn.dice.map((d, i) => {
          const kept = turn.kept[i]
          const aside = kept !== pick[i]
          const chosen = aside && !kept
          const back = !aside && kept
          const can = canKeepOnline(r, i)
          return (
            <button
              key={i}
              type="button"
              disabled={!can || busy}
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
      {canCallBelly(r) && (
        <button type="button" disabled={busy} className={`${buttonClass} bg-amber-800 hover:bg-amber-700`} onClick={() => void act('belly')}>
          🔪 Bauchstich ansagen
        </button>
      )}
      {r.belly && r.index === 0 && turn.throws === 0 && <p className="text-center text-sm text-amber-200">Bauchstich: jeder genau ein Wurf, alles zählt als „aus der Hand“.</p>}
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
      {problem && (
        <p role="alert" className="rounded bg-red-950/60 px-2 py-1 text-center text-sm text-red-200">
          {problem}
        </p>
      )}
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
      {t.cash && t.cash.length > 0 && <OnlineCash table={t} me={me} />}
      {t.stats && t.stats.length > 0 && <EveningStats stats={t.stats} name={(id) => t.players.find((p) => p.id === id)?.name ?? '?'} me={me} />}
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

/** "💶 Kasse": penalties of tonight and open amounts per player (only to look at; paying stays with the host). */
function OnlineCash({ table: t, me }: { table: PublicTable; me?: string }) {
  const cash = t.cash ?? []
  const name = (id: string) => t.players.find((p) => p.id === id)?.name ?? '?'
  const sau = cash.reduce((n, c) => n + c.sau, 0)
  const drinks = cash.reduce((n, c) => n + c.drinks, 0)
  const mine = cash.find((c) => c.id === me)
  return (
    <section aria-label="Kasse" className="flex flex-col gap-1 border-t border-slate-800 pt-2">
      <b className="text-sm text-white">💶 Kasse</b>
      {me && (
        <p className="text-sm text-slate-300">
          {mine && mine.open + mine.earlier > 0 ? (
            <>
              Du hast <b className="text-amber-200">{euro(mine.open + mine.earlier)}</b> offen
              {mine.earlier > 0 ? ` (davon ${euro(mine.earlier)} von früher)` : ''}.
            </>
          ) : (
            'Bei dir ist nichts offen.'
          )}
        </p>
      )}
      <table className="w-full text-xs text-slate-300 sm:text-sm">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="py-0.5 pr-1 font-normal">Name</th>
            <th className="px-1 text-right font-normal">🐷 Sau</th>
            <th className="px-1 text-right font-normal">🍺 Getränke</th>
            <th className="pl-1 text-right font-normal">offen</th>
          </tr>
        </thead>
        <tbody>
          {cash.map((c) => (
            <tr key={c.id} className={c.id === me ? 'font-semibold text-white' : ''}>
              <td className="max-w-24 truncate py-0.5 pr-1">{name(c.id)}</td>
              <td className="px-1 text-right tabular-nums">{c.sau ? euro(c.sau) : ''}</td>
              <td className="px-1 text-right tabular-nums">{c.drinks ? euro(c.drinks) : ''}</td>
              <td className="pl-1 text-right tabular-nums text-amber-200">{c.open + c.earlier ? euro(c.open + c.earlier) : '✓'}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-800 text-slate-400">
            <td className="py-0.5 pr-1">Heute</td>
            <td className="px-1 text-right tabular-nums">{euro(sau)}</td>
            <td className="px-1 text-right tabular-nums">{euro(drinks)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <p className="text-xs text-slate-500">„offen“ zählt auch frühere Abende. Bezahlen trägt der Gastgeber ein.</p>
    </section>
  )
}

const avg = (a: number, b: number) => (b ? (a / b).toLocaleString('de-AT', { maximumFractionDigits: 1 }) : '–')

/** "📊 Statistik des Abends": lost rounds, halves, games and what everybody threw in the app. */
export function EveningStats({ stats, name, me }: { stats: PublicStat[]; name: (id: string) => string; me?: string }) {
  const top = throwOfEvening(stats)
  const dice = stats.some((s) => s.dice)
  const rows = [...stats].sort((a, b) => b.rounds - a.rounds || b.halves - a.halves || name(a.id).localeCompare(name(b.id), 'de'))
  const th = 'px-1 py-0.5 text-right font-normal'
  const td = 'px-1 py-0.5 text-right tabular-nums'
  return (
    <details className="border-t border-slate-800 pt-2" aria-label="Statistik des Abends">
      <summary className="cursor-pointer text-sm font-semibold text-white">📊 Statistik des Abends</summary>
      {top && (
        <p className="mt-1 text-sm text-amber-200">
          🏅 Wurf des Abends: <b>{throwValue(top.key).name}</b> von {name(top.id)}
        </p>
      )}
      <div className="mt-1 overflow-x-auto">
        <table className="w-full text-xs text-slate-300 sm:text-sm">
          <thead>
            <tr className="text-slate-500">
              <th className="py-0.5 pr-1 text-left font-normal">Name</th>
              <th className={th} title="verlorene Runden">Rd.</th>
              <th className={th} title="verlorene Hälften">Hälf.</th>
              <th className={th} title="verlorene Partien">Part.</th>
              <th className={th} title="Schock aus">S.&nbsp;aus</th>
              {dice && (
                <>
                  <th className={th} title="Würfe je Runde im Schnitt">Ø&nbsp;W.</th>
                  <th className={`${th} hidden sm:table-cell`} title="Schock / Jule / General">Schock · Jule · Gen.</th>
                  <th className={`${th} text-left`}>Bester Wurf</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.id === me ? 'font-semibold text-white' : ''}>
                <td className="max-w-24 truncate py-0.5 pr-1">{name(s.id)}</td>
                <td className={td}>{s.rounds || ''}</td>
                <td className={td}>{s.halves || ''}</td>
                <td className={td}>{s.games || ''}</td>
                <td className={td}>{s.shocks || ''}</td>
                {dice && (
                  <>
                    <td className={td}>{s.dice ? avg(s.dice.throws, s.dice.turns) : ''}</td>
                    <td className={`${td} hidden sm:table-cell`}>{s.dice ? `${s.dice.schocks} · ${s.dice.jules} · ${s.dice.generals}` : ''}</td>
                    <td className="max-w-28 truncate px-1 py-0.5">{s.dice?.best ? throwValue(s.dice.best).name : ''}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Verloren: Rd. = Runden, Hälf. = Hälften, Part. = Partien.{dice ? ' Ø W. = Würfe je Runde; Würfe zählen nur, wenn in der App gewürfelt wurde.' : ''}</p>
    </details>
  )
}
