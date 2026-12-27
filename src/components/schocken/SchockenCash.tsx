import { useState } from 'react'
import { createId } from '../../teams/match'
import { addMovement, allEntries, archiveCash, balance, changeArchived, drinksToSau, openCents, reverseMovement, type MovementKind, type SchockData } from '../../schocken/bank'
import { addEntry, changeEntry, removeEntry, todayText, type CashEntry, type Fund } from '../../schocken/evening'
import { euro } from '../../schocken/rules'
import { buttonClass, inputClass } from '../ui'
import { MessageDialog } from '../MessageDialog'
import { debtsMessage } from '../../schocken/schockenExport'

const REASONS: { text: string; cents: number; fund: Fund }[] = [
  { text: 'Würfel aus dem Becher', cents: 100, fund: 'sau' },
  { text: 'Würfel, Scheibe oder Becher am Boden', cents: 100, fund: 'sau' },
  { text: 'Würfel beim Becherheben bewegt', cents: 100, fund: 'sau' },
  { text: 'Zu früh aufgedeckt', cents: 100, fund: 'sau' },
  { text: 'Heimweh (früher gegangen)', cents: 300, fund: 'sau' },
  { text: 'Freikaufen / Getränkerunde', cents: 500, fund: 'drinks' },
  { text: 'Sonstiges', cents: 100, fund: 'sau' },
]

const MOVES: { kind: MovementKind | 'empty'; name: string }[] = [
  { kind: 'deposit', name: 'Einzahlung in die Sau' },
  { kind: 'withdrawal', name: 'Entnahme aus der Sau' },
  { kind: 'empty', name: 'Sau ganz leeren' },
  { kind: 'transfer', name: 'In die Spielerkassa' },
]

const FUND_NAME: Record<Fund | 'players', string> = { sau: 'Sau', drinks: 'Getränkekasse', players: 'Spielerkassa' }
const cents = (text: string) => Math.round(Number(text.replace(',', '.')) * 100)
const dateText = (d: string) => (d ? d.split('-').reverse().join('.') : '')

export function SchockenCash({ data, onChange }: { data: SchockData; onChange: (change: (d: SchockData) => SchockData) => boolean }) {
  const e = data.evening
  const [person, setPerson] = useState('')
  const [reason, setReason] = useState(0)
  const [other, setOther] = useState('')
  const [amount, setAmount] = useState('1')
  const [moveKind, setMoveKind] = useState<MovementKind | 'empty'>('deposit')
  const [moveAmount, setMoveAmount] = useState('')
  const [moveReason, setMoveReason] = useState('')
  const [moveDate, setMoveDate] = useState(todayText)
  const [show, setShow] = useState<'open' | 'all'>('open')
  const [remind, setRemind] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetDate, setResetDate] = useState(todayText)
  const [showArchive, setShowArchive] = useState(false)

  const who = e?.players.some((p) => p.id === person) ? person : (e?.players[0]?.id ?? '')
  const inEvening = new Set(e?.ledger.map((x) => x.id) ?? [])
  const entries = allEntries(data)
    .filter((x) => show === 'all' || !x.paid || (x.fund === 'drinks' && !x.consumed))
    .slice()
    .reverse()

  function addFine() {
    const r = REASONS[reason]
    const text = r.text === 'Sonstiges' ? other : r.text
    if (onChange((d) => (d.evening ? { ...d, evening: addEntry(d.evening, { playerId: who, reason: text, cents: cents(amount), fund: r.fund }, createId('se'), Date.now()) } : d))) setOther('')
  }

  function move() {
    const sau = balance(data, 'sau')
    const kind: MovementKind = moveKind === 'empty' ? 'withdrawal' : moveKind
    const value = moveKind === 'empty' ? sau : cents(moveAmount)
    const text = moveKind === 'empty' ? moveReason || 'Sau geleert' : moveReason
    if (onChange((d) => addMovement(d, { kind, cents: value, date: moveDate, reason: text }, createId('sm'), Date.now()))) {
      setMoveAmount('')
      setMoveReason('')
    }
  }

  function change(x: CashEntry, c: Partial<Pick<CashEntry, 'paid' | 'consumed'>>) {
    onChange((d) => (inEvening.has(x.id) && d.evening ? { ...d, evening: changeEntry(d.evening, x.id, c, Date.now()) } : changeArchived(d, x.id, c, todayText(), Date.now())))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {(['sau', 'players', 'drinks'] as const).map((f) => (
          <div key={f} className="rounded-lg border border-slate-700 bg-slate-900 p-2">
            <div className="text-xs text-slate-400">{FUND_NAME[f]}</div>
            <div className="text-lg font-bold text-amber-300">{euro(balance(data, f))}</div>
            {f !== 'players' && openCents(data, f) > 0 && <div className="text-xs text-slate-400">{euro(openCents(data, f))} offen</div>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} disabled={balance(data, 'sau') === 0 && balance(data, 'players') === 0 && balance(data, 'drinks') === 0} onClick={() => setConfirmReset(true)}>
          🗄 Kassen archivieren und auf 0
        </button>
        {(data.cashArchive?.length ?? 0) > 0 && (
          <button type="button" className="text-xs underline" onClick={() => setShowArchive((v) => !v)}>
            {showArchive ? 'Archiv ausblenden' : `Archiv ansehen (${data.cashArchive!.length})`}
          </button>
        )}
      </div>
      {confirmReset && (
        <div role="alertdialog" className="flex flex-col gap-2 rounded-lg border border-amber-600 bg-slate-900 p-3 text-sm text-slate-200">
          <b>Kassenstände archivieren und auf 0 setzen?</b>
          <span>
            Sau {euro(balance(data, 'sau'))} · Spielerkassa {euro(balance(data, 'players'))} · Getränkekasse {euro(balance(data, 'drinks'))} werden mit dem Datum ins Archiv geschrieben. Danach stehen alle drei Kassen auf 0. Offene Strafen bleiben offen, alle Buchungen bleiben im Kassenbuch.
          </span>
          <label className="flex items-center gap-2">
            Datum
            <input className={inputClass} type="date" value={resetDate} onChange={(ev) => setResetDate(ev.target.value)} />
          </label>
          <div className="flex gap-2">
            <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => { if (onChange((d) => archiveCash(d, createId('sk'), resetDate, Date.now()))) setConfirmReset(false) }}>
              Ja, archivieren
            </button>
            <button type="button" className={buttonClass} onClick={() => setConfirmReset(false)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {showArchive && (
        <ul className="flex flex-col gap-1 rounded-lg border border-slate-700 bg-slate-900 p-2 text-sm text-slate-300">
          {data.cashArchive!.map((c) => (
            <li key={c.id}>
              <b>{dateText(c.date)}</b> · Sau {euro(c.sau)} · Spielerkassa {euro(c.players)} · Getränkekasse {euro(c.drinks)}
              {c.openSau + c.openDrinks > 0 ? ` · offen ${euro(c.openSau + c.openDrinks)}` : ''}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-500">Bestand = bezahltes Geld. Offene Strafen zählen erst, wenn sie bezahlt sind. Die Kasse bleibt über alle Abende erhalten.</p>

      {e && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <b className="text-slate-100">Vorfall eintragen</b>
          <div className="flex flex-wrap items-end gap-2">
            <select className={inputClass} aria-label="Spieler" value={who} onChange={(ev) => setPerson(ev.target.value)}>
              {e.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              className={inputClass}
              aria-label="Anlass"
              value={reason}
              onChange={(ev) => {
                setReason(Number(ev.target.value))
                setAmount(String(REASONS[Number(ev.target.value)].cents / 100))
              }}
            >
              {REASONS.map((r, i) => (
                <option key={r.text} value={i}>
                  {r.text}
                </option>
              ))}
            </select>
            {REASONS[reason].text === 'Sonstiges' && <input className={inputClass} aria-label="Grund" placeholder="Grund" value={other} onChange={(ev) => setOther(ev.target.value)} />}
            <label className="flex items-center gap-1 text-sm text-slate-300">
              <input className={`${inputClass} w-20`} aria-label="Betrag in Euro" inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} />€
            </label>
            <button type="button" className={buttonClass} onClick={addFine}>
              + Eintragen
            </button>
          </div>
          <p className="text-xs text-slate-500">Wurfstrafen (Schock aus, 5-5-5, 1-2-2) kommen beim Buchen der Runde von selbst. Heimweh üblich 3–5 €. Freikaufen geht in die Getränkekasse.</p>
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b className="text-slate-100">Kassenbuch</b>
          <button type="button" className={`${buttonClass} ml-auto`} disabled={openCents(data, 'sau') + openCents(data, 'drinks') === 0} onClick={() => setRemind(true)}>
            💬 Erinnerung
          </button>
          <select className={inputClass} aria-label="Anzeigen" value={show} onChange={(ev) => setShow(ev.target.value as 'open' | 'all')}>
            <option value="open">Offen</option>
            <option value="all">Alle</option>
          </select>
        </div>
        {entries.length === 0 && <p className="text-sm text-slate-400">{show === 'open' ? 'Nichts offen.' : 'Noch keine Buchungen.'}</p>}
        <ul className="flex flex-col gap-1">
          {entries.map((x) => (
            <li key={x.id} className={`flex flex-wrap items-center gap-2 rounded px-2 py-1 text-sm ${x.paid ? 'bg-slate-800/50 text-slate-400' : 'bg-slate-800 text-slate-200'}`}>
              <span className="min-w-0 flex-1">
                <b>{x.name}</b> · {euro(x.cents)} · {x.reason}
                <span className="block text-xs text-slate-500">
                  {FUND_NAME[x.fund]} · {dateText(x.date)}
                  {x.paid ? ` · bezahlt ${dateText(x.paidDate ?? '')}` : ' · offen'}
                  {x.consumed ? ' · getrunken' : ''}
                </span>
              </span>
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={x.paid} onChange={(ev) => change(x, { paid: ev.target.checked })} />
                bezahlt
              </label>
              {x.fund === 'drinks' && x.paid && (
                <>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={!!x.consumed} onChange={(ev) => change(x, { consumed: ev.target.checked })} />
                    getrunken
                  </label>
                  {!x.consumed && (
                    <button type="button" className="text-xs underline" onClick={() => onChange((d) => drinksToSau(d, x.id, Date.now()))}>
                      in die Sau
                    </button>
                  )}
                </>
              )}
              {inEvening.has(x.id) && (
                <button type="button" className="text-xs text-red-300 underline" onClick={() => onChange((d) => (d.evening ? { ...d, evening: removeEntry(d.evening, x.id, Date.now()) } : d))}>
                  löschen
                </button>
              )}
            </li>
          ))}
        </ul>
        {remind && <MessageDialog title="Offene Beträge an die Runde" initial={debtsMessage(data)} onClose={() => setRemind(false)} />}
      </section>

      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-slate-100">Sau auffüllen oder entnehmen</b>
        <div className="flex flex-wrap items-end gap-2">
          <select className={inputClass} aria-label="Bewegung" value={moveKind} onChange={(ev) => setMoveKind(ev.target.value as MovementKind | 'empty')}>
            {MOVES.map((m) => (
              <option key={m.kind} value={m.kind}>
                {m.name}
              </option>
            ))}
          </select>
          {moveKind !== 'empty' && (
            <label className="flex items-center gap-1 text-sm text-slate-300">
              <input className={`${inputClass} w-24`} aria-label="Betrag der Bewegung" inputMode="decimal" placeholder="0,00" value={moveAmount} onChange={(ev) => setMoveAmount(ev.target.value)} />€
            </label>
          )}
          <input className={inputClass} type="date" aria-label="Datum" value={moveDate} onChange={(ev) => setMoveDate(ev.target.value)} />
          <input className={`${inputClass} min-w-40 flex-1`} aria-label="Grund der Bewegung" placeholder={moveKind === 'transfer' ? 'In die Spielerkassa' : 'Grund, z. B. Anfangsbestand'} value={moveReason} onChange={(ev) => setMoveReason(ev.target.value)} />
          <button type="button" className={buttonClass} onClick={move}>
            Buchen
          </button>
        </div>
        <ul className="flex flex-col gap-1">
          {[...data.movements].reverse().map((m) => (
            <li key={m.id} className={`flex items-center gap-2 text-sm ${m.reversed ? 'text-slate-500 line-through' : 'text-slate-300'}`}>
              <span className="flex-1">
                {dateText(m.date)} · {m.kind === 'deposit' ? '+' : '−'}
                {euro(m.cents)} · {m.reason}
                {m.kind === 'transfer' ? ' (→ Spielerkassa)' : ''}
              </span>
              {!m.reversed && (
                <button type="button" className="text-xs underline" onClick={() => onChange((d) => reverseMovement(d, m.id, Date.now()))}>
                  stornieren
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
