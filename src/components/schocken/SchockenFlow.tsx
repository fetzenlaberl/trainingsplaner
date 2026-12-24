import { useEffect, useRef, useState, type ReactNode } from 'react'
import { turnRoll, type DiceTurn } from '../../schocken/dice'
import { throwValue } from '../../schocken/rules'
import { buttonClass } from '../ui'
import { Cup, Die } from './SchockenParts'

/** Seconds the result stays on screen before the round is booked and the next one starts. */
const RESULT_SECONDS = 6
const RETRY_MS = 3000
/** The host in the sentences of the guests */
const HOST_NAME = 'der Gastgeber'

const throwsText = (n: number) => (n === 1 ? '1 Wurf' : `${n} Würfe`)

/** One throw in the order the dice lie; dice put aside have a yellow edge. */
function ThrowDice({ n, dice, kept, size }: { n: number; dice: number[]; kept?: boolean[]; size: number }) {
  const aside = kept ? dice.filter((_, i) => kept[i]) : []
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${n}. Wurf ${dice.join('-')}${aside.length ? `, beiseitegelegt ${aside.join(' und ')}` : ''}`}>
      <span className="text-xs text-slate-500">{n}.</span>
      <span className="inline-flex gap-0.5">
        {dice.map((d, i) => (
          <span key={i} className={`rounded ${kept?.[i] ? 'ring-2 ring-amber-400' : ''}`}>
            <Die value={d} size={size} />
          </span>
        ))}
      </span>
    </span>
  )
}

/** A player of the round with all throws everybody may see; the covered last throw is a cup. */
export function TurnRow({ n, name, extra, turn: t, covered, now, status }: { n: number; name: string; extra?: ReactNode; turn: DiceTurn; covered: boolean; now: boolean; status?: string }) {
  const value = t.done && !covered && t.throws > 0 && t.dice.every((d) => d > 0) ? throwValue(turnRoll(t)) : null
  const size = now ? 28 : 18
  return (
    <li className={`flex flex-col gap-1 rounded px-2 py-1 ${now ? 'bg-emerald-900/60 ring-1 ring-emerald-500' : 'bg-slate-800'}`}>
      <div className="flex items-center gap-2">
        <span className="w-5 text-xs text-slate-500">{n}.</span>
        <b className="min-w-0 flex-1 truncate text-slate-100">
          {name}
          {extra}
        </b>
        <span className="text-xs text-slate-400">{status ?? (t.done ? throwsText(t.throws) : now ? (t.throws ? 'würfelt' : 'ist dran') : 'wartet')}</span>
        {value && <span className="max-w-28 truncate text-right text-xs text-amber-200">{value.name}</span>}
      </div>
      {t.throws > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-7">
          {(t.earlier ?? []).map((x, i) => (
            <ThrowDice key={i} n={i + 1} dice={x.dice} kept={x.kept} size={size} />
          ))}
          {covered ? (
            <span className="inline-flex items-center gap-1">
              <span className="text-xs text-slate-500">{t.throws}.</span>
              <Cup size={size + 4} />
            </span>
          ) : (
            t.dice.every((d) => d > 0) && <ThrowDice n={t.throws} dice={t.dice} size={size} />
          )}
        </div>
      )}
    </li>
  )
}

/** The covered throw, only for the player who made it: visible while the button is held. */
export function PeekButton({ name, dice }: { name: string; dice: number[] }) {
  const [open, setOpen] = useState(false)
  const hide = () => setOpen(false)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 p-2">
      <button
        type="button"
        className={`${buttonClass} py-3 select-none`}
        style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
        aria-pressed={open}
        onPointerDown={() => setOpen(true)}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onBlur={hide}
        onContextMenu={(ev) => ev.preventDefault()}
        onKeyDown={(ev) => (ev.key === ' ' || ev.key === 'Enter') && setOpen(true)}
        onKeyUp={hide}
      >
        👁 Nur für {name}: gedrückt halten
      </button>
      <span className="inline-flex h-9 items-center gap-1">{open ? dice.map((d, i) => <Die key={i} value={d} size={36} />) : <Cup size={36} />}</span>
    </div>
  )
}

/**
 * The result of a revealed round with the countdown to the next one. `onGo` books and goes on; it
 * answers false when that did not work (then it is tried again). Unmounting (Stop) cancels.
 */
export function AutoContinue({ sentence, onGo }: { sentence: string; onGo: () => boolean | Promise<boolean> }) {
  const [left, setLeft] = useState(RESULT_SECONDS)
  const [busy, setBusy] = useState(false)
  const go = useRef<() => void>(() => undefined)
  const running = useRef(false)
  const onGoRef = useRef(onGo)
  useEffect(() => {
    onGoRef.current = onGo
  }, [onGo])
  useEffect(() => {
    let alive = true
    let due = Date.now() + RESULT_SECONDS * 1000
    const fire = async () => {
      if (running.current) return
      running.current = true
      setBusy(true)
      const ok = await onGoRef.current()
      running.current = false
      if (!alive) return
      setBusy(false)
      if (!ok) due = Date.now() + RETRY_MS
    }
    go.current = () => void fire()
    const timer = window.setInterval(() => {
      const rest = Math.max(0, Math.ceil((due - Date.now()) / 1000))
      setLeft(rest)
      if (rest === 0) void fire()
    }, 200)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])
  return (
    <div className="flex flex-col gap-2 rounded bg-slate-800 p-2 sm:flex-row sm:items-center">
      <p className="flex-1 text-base font-semibold text-slate-100" aria-live="polite">
        {sentence}
      </p>
      <button type="button" className={`${buttonClass} bg-emerald-700 py-3 hover:bg-emerald-600`} disabled={busy} onClick={() => go.current()}>
        ▶ Gleich weiter{left > 0 ? ` (${left})` : ' …'}
      </button>
    </div>
  )
}

/** For the host: the player everybody waits for does not react or the phone is not connected. */
export function WaitingFor({ name, away, action, busy, onAct }: { name: string; away: boolean; action: string; busy: boolean; onAct: () => void }) {
  useEffect(() => {
    navigator.vibrate?.(200)
  }, [])
  return (
    <section role="status" className="flex flex-col gap-2 rounded-lg border-2 border-amber-500 bg-amber-950/50 p-3">
      <b className="text-base text-amber-100">{away ? `📵 Das Handy von ${name} ist gerade nicht verbunden.` : `⏰ ${name} reagiert schon länger nicht.`}</b>
      <p className="text-sm text-slate-300">Kurz warten oder hier übernehmen – von selbst wird für niemanden gewürfelt.</p>
      <button type="button" className={`${buttonClass} self-start bg-amber-500! px-5 py-3 text-base text-slate-950! hover:bg-amber-400!`} disabled={busy} onClick={onAct}>
        Für {name} {action}
      </button>
    </section>
  )
}

/** "✋ Stop" for everybody; while stopped the banner says who it was and who may go on. */
export function StopBar({ paused, who, canResume, busy = false, onStop, onResume, onRestart }: { paused: boolean; who?: string; canResume: boolean; busy?: boolean; onStop: () => void; onResume: () => void; onRestart?: () => void }) {
  const [sure, setSure] = useState(false)
  if (!paused)
    return (
      <button type="button" className={`${buttonClass} min-h-11 self-end bg-red-700! px-5 text-base hover:bg-red-600!`} disabled={busy} onClick={onStop}>
        ✋ Stop
      </button>
    )
  return (
    <section role="status" className="flex flex-col gap-2 rounded-lg border-2 border-red-500 bg-red-950/60 p-3">
      <b className="text-lg text-white">✋ Stop{who ? ` – ${who} möchte etwas klären` : ''}</b>
      <p className="text-sm text-slate-300">Solange kann niemand würfeln und nichts wird gebucht.</p>
      {canResume ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`${buttonClass} bg-emerald-700! px-5 py-3 text-base hover:bg-emerald-600!`}
            disabled={busy}
            onClick={() => {
              setSure(false)
              onResume()
            }}
          >
            ▶ Weiter
          </button>
          {onRestart && (
            <button
              type="button"
              className={`${buttonClass} py-3 ${sure ? 'bg-red-800 hover:bg-red-700' : ''}`}
              disabled={busy}
              onClick={() => {
                if (sure) onRestart()
                setSure(!sure)
              }}
            >
              {sure ? 'Wirklich? Alle Würfe dieser Runde sind weg' : '🎲 Runde neu würfeln …'}
            </button>
          )}
        </div>
      ) : (
        <p className="text-sm text-slate-400">Weiter geht es, wenn {who && who !== HOST_NAME ? `${who} oder ${HOST_NAME}` : HOST_NAME} „▶ Weiter“ drückt.</p>
      )}
    </section>
  )
}
