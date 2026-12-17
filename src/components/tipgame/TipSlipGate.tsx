import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { kickoffText, maxMatchPoints, started, type Score } from '../../tipgame/tipGame'
import { decodeSlipHash, hasSlipHash, replyMessage, TipSlipError, type TipSlip } from '../../tipgame/tipSlip'
import { MessageDialog } from '../MessageDialog'
import { inputClass } from '../ui'
import { ScoreInput, TeamBadge } from './TipParts'

type Incoming = { slip: TipSlip } | { error: string }

/** Reads a tip slip from the address once and removes it, so a reload does not open it again. */
function takeSlip(): Incoming | null {
  const { hash, pathname, search } = window.location
  if (!hasSlipHash(hash)) return null
  window.history.replaceState(window.history.state, '', pathname + search)
  try {
    return { slip: decodeSlipHash(hash) }
  } catch (err) {
    return { error: err instanceof TipSlipError ? err.message : 'Der Tippschein konnte nicht gelesen werden.' }
  }
}

/** Watches the address for a tip slip ("#tippschein=…"), at start and while the app is open. */
export function TipSlipGate() {
  const [incoming, setIncoming] = useState<Incoming | null>(() => takeSlip())
  useEffect(() => {
    const onHashChange = () => {
      const next = takeSlip()
      if (next) setIncoming(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  if (!incoming) return null
  if ('error' in incoming)
    return (
      <div role="alertdialog" aria-label="Tippschein" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
        <div className="max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm text-slate-200">
          <p className="mb-3">{incoming.error}</p>
          <button type="button" className="min-h-10 rounded-lg bg-slate-700 px-4" onClick={() => setIncoming(null)}>
            Schließen
          </button>
        </div>
      </div>
    )
  return <TipSlipSheet slip={incoming.slip} onClose={() => setIncoming(null)} />
}

interface Draft {
  playerId: string
  name: string
  tips: Record<string, Score>
  /** Match id of the joker */
  joker?: string
}

const draftKey = (slip: TipSlip) => `trainingsplaner.tipSlip.${slip.game}.${slip.day}`
const NAME_KEY = 'trainingsplaner.tipSlipName'

function loadDraft(slip: TipSlip): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(slip)) ?? 'null') as Draft | null
    if (d && typeof d === 'object' && d.tips) return d
  } catch {
    // no draft
  }
  // Remember who tipped last time (by name, ids differ between tip games)
  const last = localStorage.getItem(NAME_KEY) ?? ''
  const known = slip.players.find((p) => p.name === last)
  return { playerId: known?.id ?? '', name: known ? known.name : last, tips: {} }
}

function nowText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The tip slip of a fellow player: choose the name, tip every match, send the tips as a message. */
function TipSlipSheet({ slip, onClose }: { slip: TipSlip; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [draft, setDraft] = useState<Draft>(() => loadDraft(slip))
  const [now] = useState(nowText)
  const [message, setMessage] = useState<string | null>(null)
  const [other, setOther] = useState(() => !draft.playerId && draft.name !== '')
  const name = draft.name.trim()
  const tipped = slip.matches.filter((m) => draft.tips[m.id]).length

  function update(next: Draft) {
    setDraft(next)
    try {
      localStorage.setItem(draftKey(slip), JSON.stringify(next))
    } catch {
      // storage full – the tips still go out with the message
    }
  }

  function send() {
    localStorage.setItem(NAME_KEY, name)
    setMessage(
      replyMessage(slip, {
        game: slip.game,
        day: slip.day,
        playerId: draft.playerId,
        name,
        at: nowText(),
        tips: slip.matches.flatMap((m) => (draft.tips[m.id] ? [{ match: m.id, score: draft.tips[m.id] }] : [])),
        ...(slip.joker && draft.joker && draft.tips[draft.joker] ? { joker: draft.joker } : {}),
      }),
    )
  }

  const deadline = slip.matches
    .filter((m) => m.date)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Tippschein"
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && !message && onClose()}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">🎯 {slip.gameName}</h2>
          <p className="truncate text-xs text-slate-400">
            {slip.dayName}
            {deadline && ` · Tipps bis ${kickoffText(deadline)}`}
          </p>
        </div>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={onClose}>
          Schließen
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Wer tippt?
            {slip.players.length > 0 && (
              <select
                className={inputClass}
                value={draft.playerId || (other ? '__other' : '')}
                onChange={(e) => {
                  const p = slip.players.find((x) => x.id === e.target.value)
                  setOther(e.target.value === '__other')
                  update({ ...draft, playerId: p?.id ?? '', name: p?.name ?? '' })
                }}
              >
                <option value="">Bitte wählen …</option>
                {slip.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="__other">Anderer Name …</option>
              </select>
            )}
            {(other || slip.players.length === 0) && (
              <input className={inputClass} placeholder="Dein Name (Spitzname)" aria-label="Dein Name" maxLength={80} value={draft.name} onChange={(e) => update({ ...draft, playerId: '', name: e.target.value })} />
            )}
          </label>
          <ul className="flex flex-col gap-2">
            {slip.matches.map((m) => {
              const late = started(m, now)
              return (
                <li key={m.id} className="rounded-xl border border-slate-800 bg-slate-900 p-2">
                  <p className="mb-1 text-xs text-slate-400">
                    {kickoffText(m) || 'Termin offen'}
                    {late && <span className="ml-2 text-amber-300">hat schon begonnen – Tipp zählt evtl. nicht</span>}
                  </p>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                    <span className="flex min-w-0 items-center justify-end gap-1.5 text-right">
                      <span className="truncate">{m.home.name}</span>
                      <TeamBadge team={{ id: '', ...m.home }} size={24} />
                    </span>
                    <ScoreInput
                      autoNext
                      label={`${m.home.name} gegen ${m.away.name}`}
                      value={draft.tips[m.id]}
                      onChange={(s) => {
                        const tips = { ...draft.tips }
                        if (s) tips[m.id] = s
                        else delete tips[m.id]
                        update({ ...draft, tips })
                      }}
                    />
                    <span className="flex min-w-0 items-center gap-1.5">
                      <TeamBadge team={{ id: '', ...m.away }} size={24} />
                      <span className="truncate">{m.away.name}</span>
                    </span>
                  </div>
                  {slip.joker && (
                    <button
                      type="button"
                      aria-pressed={draft.joker === m.id}
                      onClick={() => update({ ...draft, joker: draft.joker === m.id ? undefined : m.id })}
                      className={`mt-1 min-h-9 rounded-full px-3 text-xs ${draft.joker === m.id ? 'bg-amber-500 font-semibold text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                    >
                      🃏 {draft.joker === m.id ? 'Joker – zählt doppelt' : 'Joker hier setzen'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <button type="button" className="min-h-12 rounded-xl bg-emerald-600 text-base font-semibold text-white disabled:opacity-40" disabled={!name || tipped === 0} onClick={send}>
            📤 Tipps senden ({tipped} von {slip.matches.length})
          </button>
          <p className="text-xs text-slate-500">
            {!name ? 'Zuerst den Namen wählen. ' : ''}„Tipps senden“ macht eine Nachricht mit deinen Tipps und einem Code – schick sie in die Gruppe oder an den Spielleiter. Punkte: richtige Tendenz {slip.rules.tendency}
            {slip.rules.homeGoals ? `, Heimtore +${slip.rules.homeGoals}` : ''}
            {slip.rules.awayGoals ? `, Gasttore +${slip.rules.awayGoals}` : ''}
            {slip.rules.difference ? `, Tordifferenz +${slip.rules.difference}` : ''} (höchstens {maxMatchPoints(slip.rules)} je Spiel){slip.joker ? '; dein 🃏 Joker zählt bei einem Spiel doppelt' : ''}. Deine Tipps bleiben auf diesem Gerät gemerkt, bis du sie schickst.
          </p>
        </div>
      </div>
      {message && <MessageDialog title="Tipps senden" initial={message} onClose={() => setMessage(null)} />}
    </div>
  )
}
