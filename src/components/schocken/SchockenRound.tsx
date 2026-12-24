import { useState } from 'react'
import { createId } from '../../teams/match'
import {
  activeIds,
  bookRound,
  joinable,
  needsFinal,
  nextSection,
  playerName,
  preview,
  resolveThrows,
  setBelly,
  setRevealed,
  setTable,
  throwOrder,
  toggleEntrant,
  undo,
  type Evening,
  type SchockThrow,
  type CashEntry,
} from '../../schocken/evening'
import { holdRound, roundFits, roundStarted, type DiceRules } from '../../schocken/dice'
import { QUICK_ROLLS, rollKey, throwValue } from '../../schocken/rules'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'
import { SchockenDice } from './SchockenDice'
import { SchockenOnlineHost, SchockenOnlineOpen, SchockenOnlineSync } from './SchockenOnlineHost'
import { Dice, Discs } from './SchockenParts'

/** Between two games: change, add or remove the players (one name per line = seating order). */
function TableEditor({ e, onChange }: { e: Evening; onChange: (change: (e: Evening) => Evening) => boolean }) {
  const current = e.players.filter((p) => !p.away).map((p) => p.name)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const names = text.split('\n')
  const back = e.players.filter((p) => p.away).map((p) => p.name)
  if (!open) {
    return (
      <button
        type="button"
        className={`${buttonClass} self-start`}
        onClick={() => {
          setText(current.join('\n'))
          setOpen(true)
        }}
      >
        👥 Spieler ändern
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded border border-slate-700 p-2">
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        Wer sitzt jetzt am Tisch? Ein Name pro Zeile, in Sitzreihenfolge. Neue Namen dazuschreiben, Namen löschen, wer geht. Kasse und Wertung der anderen bleiben.
        <textarea className={`${inputClass} py-1`} rows={Math.min(10, Math.max(4, names.length + 1))} value={text} onChange={(ev) => setText(ev.target.value)} />
      </label>
      {back.length > 0 && <p className="text-xs text-slate-400">Früher dabei: {back.join(', ')} (Namen wieder eintragen, dann sind sie zurück)</p>}
      <div className="flex gap-2">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => onChange((x) => setTable(x, names, Date.now(), createId)) && setOpen(false)}>
          Übernehmen
        </button>
        <button type="button" className={buttonClass} onClick={() => setOpen(false)}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}

const quickName = (key: string) => {
  const v = throwValue(key)
  return v.kind === 'general' ? key.split('').join('') : v.name.replace('Straße ', '')
}

/** Undo at the table: a finished round comes back with "Stop"; the online table stays as it is now. */
function undoRound(x: Evening): Evening {
  const back = { ...undo(x) }
  if (!x.online) {
    delete back.online
    return holdRound(back)
  }
  delete back.diceRound
  const booked = back.online?.booked
  // the round still at the server is open again: it waits for the host instead of being booked by itself
  const hold = x.online.booked !== booked ? x.online.booked : x.online.hold
  return { ...back, online: { ...x.online, booked, hold } }
}

export function SchockenRound({ evening: e, earlier = [], diceRules, onChange }: { evening: Evening; earlier?: CashEntry[]; diceRules: DiceRules; onChange: (change: (e: Evening) => Evening) => boolean }) {
  const [bestPick, setBestPick] = useState('')
  const [worstPick, setWorstPick] = useState('')
  const [roll, setRoll] = useState('')
  const [served, setServed] = useState(false)
  const [extras, setExtras] = useState<SchockThrow[]>([])
  const [extraPerson, setExtraPerson] = useState('')
  const [extraRoll, setExtraRoll] = useState('')
  const [extraServed, setExtraServed] = useState(false)
  const [hint, setHint] = useState('')

  const active = activeIds(e)
  const order = throwOrder(e)
  const best = active.includes(bestPick) ? bestPick : (order[0] ?? '')
  const worst = active.includes(worstPick) && worstPick !== best ? worstPick : (order.find((id) => id !== best) ?? '')
  const extraWho = active.includes(extraPerson) && extraPerson !== best && !extras.some((x) => x.playerId === extraPerson) ? extraPerson : (order.find((id) => id !== best && !extras.some((x) => x.playerId === id)) ?? '')
  const input = { bestId: best, worstId: worst, roll, served, extras }
  let sentence = ''
  let ok = false
  try {
    sentence = preview(e, input)
    ok = true
  } catch (err) {
    sentence = roll ? (err as Error).message : 'Wurf des Besten eintragen.'
  }
  const zero = joinable(e)
  const section = e.phase === 'final' ? 'Finale' : `${e.half}. Hälfte`
  const lastLoser = e.phase === 'final' ? e.gameLoser : e.losers[e.losers.length - 1]
  const gameDone = e.phase === 'final' || (e.half === 2 && !needsFinal(e))
  /** A round is being thrown in the app: the table must not change and nothing may be undone */
  const throwing = !!e.diceMode && !e.online && roundFits(e, e.diceRound) && roundStarted(e.diceRound)
  /** "Stop" allows to take the last booked round back, also while the next one is running */
  const locked = throwing && !e.diceRound?.paused

  function reset() {
    setRoll('')
    setServed(false)
    setExtras([])
    setExtraRoll('')
    setHint('')
  }

  function book() {
    if (onChange((x) => bookRound(x, input, Date.now(), createId))) reset()
  }

  function addExtra() {
    const key = rollKey(extraRoll)
    if (!key || !extraWho) {
      setHint('Spieler wählen und drei Würfel eintragen.')
      return
    }
    setExtras([...extras, { playerId: extraWho, roll: extraRoll.replace(/\D/g, ''), served: extraServed }])
    setExtraRoll('')
    setExtraServed(false)
    setHint('')
  }

  function resolve() {
    try {
      const all: SchockThrow[] = [...(rollKey(roll) ? [{ playerId: best, roll, served }] : []), ...extras]
      const r = resolveThrows(e, all)
      setBestPick(r.best.playerId)
      setRoll(r.best.roll)
      setServed(!!r.best.served)
      setExtras(all.filter((t) => t.playerId !== r.best.playerId))
      setWorstPick(r.worst.playerId)
      setHint(`Bester: ${playerName(e, r.best.playerId)}, schlechtester: ${playerName(e, r.worst.playerId)}.`)
    } catch (err) {
      setHint((err as Error).message)
    }
  }

  const option = (id: string) => (
    <option key={id} value={id}>
      {playerName(e, id)}
    </option>
  )

  return (
    <div className="flex flex-col gap-3">
      {e.online && <SchockenOnlineSync evening={e} earlier={earlier} />}
      <section className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-xs font-semibold tracking-wide text-amber-300 uppercase">
            Partie {e.game} · {section}
          </div>
          <div className="text-xl font-bold text-white">{e.ended ? (e.phase === 'final' ? 'Finale entschieden' : 'Hälfte verloren') : 'Becher hoch!'}</div>
          <div className="text-sm text-slate-300">
            {e.ended && lastLoser ? (
              <>
                <b>{playerName(e, lastLoser)}</b> {e.phase === 'final' || e.gameLoser ? 'verliert die Partie.' : 'verliert die Hälfte.'}
              </>
            ) : (
              <>
                Beginnt: <b>{playerName(e, e.starterId)}</b> · Runde {e.roundCount + 1}
              </>
            )}
          </div>
        </div>
        <button type="button" className={buttonClass} disabled={!e.history.length || locked} title={locked ? 'Während gewürfelt wird: erst „✋ Stop“ drücken.' : undefined} onClick={() => onChange(undoRound)}>
          ↶ Rückgängig
        </button>
      </section>

      <section className="grid gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3 sm:grid-cols-[12rem_1fr]">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-slate-400">In der Mitte</span>
          <span className="text-3xl font-bold text-amber-300">{e.middle}</span>
          <Discs count={e.middle} small />
        </div>
        <ul className="flex flex-col gap-1">
          {e.players.filter((p) => !p.away).map((p) => {
            const playing = active.includes(p.id)
            const status =
              e.phase === 'final' && !e.finalPlayers.includes(p.id)
                ? 'nicht im Finale'
                : e.entrants.includes(p.id)
                  ? 'würfelt mit'
                  : p.id === e.starterId && !e.ended
                    ? 'beginnt'
                    : playing
                      ? 'im Spiel'
                      : 'ohne Scheiben'
            return (
              <li key={p.id} className={`flex items-center gap-2 rounded px-2 py-1 ${playing ? 'bg-slate-800' : 'opacity-50'}`}>
                <span className="min-w-0 flex-1 truncate">
                  <b className="text-slate-100">{p.name}</b>
                  <span className="ml-2 text-xs text-slate-400">
                    {status}
                    {e.losers.includes(p.id) ? ' · ● Hälfte verloren' : ''}
                  </span>
                </span>
                <span className="hidden sm:inline">
                  <Discs count={p.discs} small />
                </span>
                <b className="w-6 text-right text-lg text-amber-300">{p.discs}</b>
              </li>
            )
          })}
        </ul>
      </section>

      {e.ended ? (
        <section className="flex flex-col gap-2 rounded-lg border border-amber-700 bg-amber-950/30 p-3">
          <b className="text-slate-100">{needsFinal(e) ? 'Finale!' : gameDone ? 'Partie fertig' : 'Weiter mit der 2. Hälfte'}</b>
          <p className="text-sm text-slate-300">
            Hälften verloren: {e.losers.map((id) => playerName(e, id)).join(' und ')}.{' '}
            {needsFinal(e)
              ? 'Die beiden spielen das Finale mit 13 Scheiben. Wer sonst noch mitwürfeln will, steigt dort ohne Scheiben ein.'
              : e.phase === 'final'
                ? 'Das Finale ist entschieden.'
                : e.half === 2
                  ? 'Beide Hälften gingen an denselben – kein Finale nötig.'
                  : ''}
          </p>
          {gameDone && <TableEditor e={e} onChange={onChange} />}
          <button type="button" className={`${buttonClass} self-start bg-emerald-700 hover:bg-emerald-600`} onClick={() => onChange((x) => nextSection(x, Date.now()))}>
            {needsFinal(e) ? 'Finale starten' : gameDone ? 'Neue Partie' : '2. Hälfte starten'}
          </button>
          {gameDone && <p className="text-xs text-slate-400">Schluss für heute? Im Reiter „Wertung“ gibt es „Abend beenden“ – Kasse und Gesamtwertung bleiben erhalten.</p>}
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex gap-1" role="group" aria-label="Würfeln oder eintragen">
              <button type="button" className={toggleButtonClass(!!e.diceMode)} aria-pressed={!!e.diceMode} disabled={throwing} onClick={() => onChange((x) => ({ ...x, diceMode: true }))}>
                🎲 In der App würfeln
              </button>
              <button type="button" className={toggleButtonClass(!e.diceMode)} aria-pressed={!e.diceMode} disabled={throwing || !!e.online} title={e.online ? 'Erst den Online-Tisch schließen.' : undefined} onClick={() => onChange((x) => ({ ...x, diceMode: false }))}>
                ✍ Eintragen
              </button>
            </span>
            <button type="button" className={toggleButtonClass(e.belly)} aria-pressed={e.belly} disabled={throwing} onClick={() => onChange((x) => setBelly(x, !x.belly, Date.now()))}>
              Bauchstich {e.belly ? 'angesagt' : 'ansagen'}
            </button>
          </div>
          <p className="text-sm text-slate-400">
            Reihenfolge: {order.map((id) => playerName(e, id)).join(' · ')}
            {e.belly && <b className="block text-amber-300">Bauchstich: jeder genau ein Wurf, {playerName(e, e.starterId)} deckt zuerst auf.</b>}
          </p>
          {zero.length > 0 && !throwing && (
            <div className="flex flex-col gap-1 rounded border border-slate-700 p-2">
              <span className="text-sm text-slate-300">Ohne Scheiben trotzdem mitgewürfelt?</span>
              <div className="flex flex-wrap gap-1">
                {zero.map((id) => (
                  <button key={id} type="button" className={toggleButtonClass(e.entrants.includes(id))} aria-pressed={e.entrants.includes(id)} onClick={() => onChange((x) => toggleEntrant(x, id, Date.now()))}>
                    {playerName(e, id)} {e.entrants.includes(id) ? '· dabei' : '· mitspielen'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {e.diceMode ? (
            e.online ? (
              <SchockenOnlineHost evening={e} rules={diceRules} onChange={onChange} />
            ) : (
              <>
                <SchockenOnlineOpen evening={e} earlier={earlier} disabled={throwing} onChange={onChange} />
                <SchockenDice evening={e} rules={diceRules} onChange={onChange} />
              </>
            )
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Bester Wurf von
                  <select className={inputClass} value={best} onChange={(ev) => setBestPick(ev.target.value)}>
                    {order.map(option)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Wurf
                  <span className="flex items-center gap-2">
                    <input className={`${inputClass} w-24`} inputMode="numeric" maxLength={5} placeholder="z. B. 642" value={roll} onChange={(ev) => setRoll(ev.target.value)} />
                    <Dice roll={roll} />
                  </span>
                </label>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Schlechtester Wurf von
                  <select className={inputClass} value={worst} onChange={(ev) => setWorstPick(ev.target.value)}>
                    {order.filter((id) => id !== best).map(option)}
                  </select>
                </label>
              </div>
              {rollKey(roll) && <span className="text-sm text-amber-200">{throwValue(roll).name} · {throwValue(roll).discs === 13 ? 'alle Scheiben' : `${throwValue(roll).discs} Scheibe${throwValue(roll).discs === 1 ? '' : 'n'}`}</span>}
              <div className="flex flex-wrap gap-1">
                {QUICK_ROLLS.map((k) => (
                  <button key={k} type="button" className={`rounded-md px-2 py-1.5 text-xs font-semibold ${rollKey(roll) === k ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`} onClick={() => setRoll(k)}>
                    {quickName(k)}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={served} onChange={(ev) => setServed(ev.target.checked)} />
                Aus der Hand (alle drei in einem Wurf)
              </label>
              <p className="text-xs text-slate-500">Tauschen: drei Sechser aus einer Hand gegen zwei Einser, zwei Sechser gegen einen Einser.</p>

              <details className="rounded border border-slate-700 p-2">
                <summary className="cursor-pointer text-sm text-slate-300">Aufdecken – nötig bei gleichen Würfen ({e.revealOrder.length ? e.revealOrder.map((id) => playerName(e, id)).join(' · ') : 'noch niemand'})</summary>
                <p className="my-1 text-xs text-slate-400">In der Reihenfolge antippen, in der aufgedeckt wird. Bei gleichem Wurf gewinnt, wer zuerst aufgedeckt hat.</p>
                <div className="flex flex-wrap gap-1">
                  {order.map((id) => (
                    <button key={id} type="button" className={buttonClass} disabled={e.revealOrder.includes(id)} onClick={() => onChange((x) => setRevealed(x, [...x.revealOrder, id], Date.now()))}>
                      {playerName(e, id)}
                      {e.revealOrder.includes(id) ? ` · ${e.revealOrder.indexOf(id) + 1}.` : ''}
                    </button>
                  ))}
                  <button type="button" className={buttonClass} disabled={!e.revealOrder.length} onClick={() => onChange((x) => setRevealed(x, [], Date.now()))}>
                    Neu
                  </button>
                </div>
              </details>

              <details className="rounded border border-slate-700 p-2">
                <summary className="cursor-pointer text-sm text-slate-300">Weitere Würfe ({extras.length}) – für Strafen und Gleichstand</summary>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <select className={inputClass} aria-label="Spieler" value={extraWho} onChange={(ev) => setExtraPerson(ev.target.value)}>
                    {order.filter((id) => id !== best && !extras.some((x) => x.playerId === id)).map(option)}
                  </select>
                  <input className={`${inputClass} w-24`} aria-label="Weiterer Wurf" inputMode="numeric" maxLength={5} placeholder="z. B. 555" value={extraRoll} onChange={(ev) => setExtraRoll(ev.target.value)} />
                  <label className="flex items-center gap-1 text-sm text-slate-300">
                    <input type="checkbox" checked={extraServed} onChange={(ev) => setExtraServed(ev.target.checked)} />
                    aus der Hand
                  </label>
                  <button type="button" className={buttonClass} onClick={addExtra}>
                    + Wurf
                  </button>
                </div>
                <ul className="mt-2 flex flex-col gap-1">
                  {extras.map((x, i) => (
                    <li key={x.playerId} className="flex items-center gap-2 text-sm text-slate-300">
                      {playerName(e, x.playerId)} <Dice roll={x.roll} size={14} /> {throwValue(x.roll).name}
                      {x.served ? ' · aus der Hand' : ''}
                      <button type="button" className="text-xs text-red-300 underline" onClick={() => setExtras(extras.filter((_, j) => j !== i))}>
                        entfernen
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className={`${buttonClass} mt-2`} onClick={resolve}>
                  Besten und Schlechtesten bestimmen
                </button>
              </details>
              {hint && <p className="text-sm text-amber-200">{hint}</p>}

              <div className="flex flex-col gap-2 rounded bg-slate-800 p-2 sm:flex-row sm:items-center">
                <p className={`flex-1 text-sm ${ok ? 'text-slate-100' : 'text-slate-400'}`} aria-live="polite">
                  {sentence}
                </p>
                <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={!ok} onClick={book}>
                  Runde buchen
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <details className="rounded-lg border border-slate-700 p-2">
        <summary className="cursor-pointer text-sm text-slate-300">Rundenprotokoll ({e.log.length})</summary>
        <ol className="mt-1 flex flex-col gap-1 text-xs text-slate-400">
          {[...e.log].reverse().map((line, i) => (
            <li key={i}>
              {e.log.length - i}. {line}
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}
