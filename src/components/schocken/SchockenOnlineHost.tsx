import { useCallback, useEffect, useRef, useState } from 'react'
import { createId } from '../../teams/match'
import { QrCode } from '../../share/QrCode'
import { bookDiceRound, diceRoundFrom, previewDiceRound, roundFits, type DiceRules } from '../../schocken/dice'
import { playerName, setBelly, throwOrder, type CashEntry, type Evening } from '../../schocken/evening'
import { joinLink, publicTable, roundRequest, tableStateFrom, uncovering, type OnlineRound } from '../../schocken/online'
import { actionError, onlineConfig, OnlineError, PAUSE_UPDATE, rpc } from '../../schocken/onlineApi'
import { inviteMessage, publicStats, reminderMessage } from '../../schocken/eveningStats'
import { MessageDialog } from '../MessageDialog'
import { buttonClass, inputClass } from '../ui'
import { EveningStats, OnlineTurnPanel, OnlineTurnRows } from './SchockenOnlineParts'
import { AutoContinue, PeekButton, StopBar, WaitingFor } from './SchockenFlow'
import { useSchockTable, useWaiting, type OnlineAction } from './useSchockTable'

type Change = (change: (e: Evening) => Evening) => boolean

/** "🌐 Online-Tisch öffnen" (only when the online functions are set up). */
export function SchockenOnlineOpen({ evening: e, earlier, disabled, onChange }: { evening: Evening; earlier: CashEntry[]; disabled: boolean; onChange: Change }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!onlineConfig()) return null

  async function open() {
    setBusy(true)
    setError('')
    try {
      const a = await rpc<{ id: string; code: string; key: string }>('schock_publish', { p_data: publicTable(e, earlier) })
      onChange((x) => ({ ...x, online: { id: a.id, code: a.code, key: a.key } }))
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Das hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-sky-800 bg-sky-950/40 p-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${buttonClass} bg-sky-700 hover:bg-sky-600`} disabled={busy || disabled} onClick={() => void open()}>
          {busy ? 'Einen Moment …' : '🌐 Online-Tisch öffnen'}
        </button>
        <span className="text-xs text-slate-400">Jeder würfelt am eigenen Handy – der Server würfelt, dieses Gerät bucht.</span>
      </div>
      {disabled && <p className="text-xs text-slate-500">Erst die laufende Runde fertig würfeln und buchen.</p>}
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  )
}

/**
 * Publishes discs, middle and log after every change of the evening (also once a section has
 * ended, when the round panel is gone).
 */
export function SchockenOnlineSync({ evening: e, earlier }: { evening: Evening; earlier: CashEntry[] }) {
  const online = e.online!
  const [error, setError] = useState('')
  // Publish discs, middle, log and cash after every change of the evening.
  const data = JSON.stringify(publicTable(e, earlier))
  const sent = useRef<string | null>(null)
  useEffect(() => {
    if (sent.current === data) return
    const t = window.setTimeout(() => {
      rpc('schock_publish', { p_data: JSON.parse(data) as unknown, p_table: online.id, p_key: online.key }).then(
        () => {
          sent.current = data
          setError('')
        },
        (err: unknown) => setError(err instanceof OnlineError ? err.message : 'Online-Tisch nicht erreichbar.'),
      )
    }, 300)
    return () => window.clearTimeout(t)
  }, [data, online.id, online.key])

  return error ? (
    <p role="alert" className="rounded bg-red-950/60 px-2 py-1 text-sm text-red-200">
      🌐 {error}
    </p>
  ) : null
}

/** Bauchstich calls already taken over, per table: round number (on this device, also after reloading the page). */
const ADOPTED_KEY = 'trainingsplaner.schockBellyAdopted'
const adoptedRound = (table: string): number | null => {
  try {
    const v = (JSON.parse(localStorage.getItem(ADOPTED_KEY) ?? '{}') as Record<string, unknown>)[table]
    return typeof v === 'number' ? v : null
  } catch {
    return null
  }
}
const markAdopted = (table: string, round: number) => {
  try {
    localStorage.setItem(ADOPTED_KEY, JSON.stringify({ [table]: round }))
  } catch {
    // storage blocked: only a reload could take the call over once more
  }
}

const sameOrder = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i])

/**
 * The host's view of the online table: code and link, the round live. Once everything is uncovered this
 * device books the round with the usual rules and starts the next one by itself.
 */
export function SchockenOnlineHost({ evening: e, rules, onChange }: { evening: Evening; rules: DiceRules; onChange: Change }) {
  const online = e.online!
  const load = useCallback((since: number | null) => rpc('schock_state', { p_table: online.id, p_key: online.key, p_since: since }), [online.id, online.key])
  const { state, error, accept, setError, presence } = useSchockTable(load)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  // covered throw made here for a player: only that player may look
  const [peek, setPeek] = useState<{ roundNo: number; playerId: string; dice: number[] } | null>(null)
  const [forOther, setForOther] = useState('')
  const [showCode, setShowCode] = useState(true)
  const [notice, setNotice] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [when, setWhen] = useState('')
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)
  const link = joinLink(online.code, window.location.href)

  async function call(fn: string, args: Record<string, unknown>): Promise<boolean> {
    setBusy(true)
    try {
      accept(await rpc(fn, { p_table: online.id, p_key: online.key, ...args }))
      return true
    } catch (err) {
      if (err instanceof OnlineError) setError(err)
      return false
    } finally {
      setBusy(false)
    }
  }

  const startRemote = (x: Evening) => call('schock_start_round', { p_round: x.ended ? null : roundRequest(x, rules, roundNo) })

  // Bauchstich at the table and on this device stay in step: announced on the starter's phone, the
  // evening takes it over; changed here before anybody threw, the round at the server starts again.
  const round0 = state?.round ?? null
  const roundNo = state?.roundNo ?? 0
  const handled = useRef('')

  // The round at the server is booked: start the next one (or clear it at the end of a half),
  // again and again until the server has it.
  const booked = !!round0 && online.booked === roundNo
  useEffect(() => {
    if (!booked) return
    let timer = 0
    const send = () => {
      rpc('schock_start_round', { p_table: online.id, p_key: online.key, p_round: e.ended ? null : roundRequest(e, rules, roundNo) }).then(accept, (err: unknown) => {
        if (err instanceof OnlineError && err.code !== 'stale') setError(err)
        timer = window.setTimeout(send, 4000)
      })
    }
    timer = window.setTimeout(send, 0)
    return () => window.clearTimeout(timer)
  }, [booked, roundNo, e, rules, online.id, online.key, accept, setError])

  const tableId = online.id
  const orderFits = !!round0 && !booked && !e.ended && sameOrder(round0.order, throwOrder(e))
  const bellyKey = orderFits && round0 && round0.belly !== e.belly ? `${roundNo}-${round0.belly}-${e.belly}` : ''
  const adopt = !!round0?.called && !!round0?.belly && !e.belly
  const untouched = !!round0 && round0.turns.every((t) => t.throws === 0)
  useEffect(() => {
    if (!bellyKey || handled.current === bellyKey) return
    if (adopt && adoptedRound(tableId) !== roundNo) {
      markAdopted(tableId, roundNo)
      onChange((x) => setBelly(x, true, Date.now()))
      return
    }
    if (!untouched) return
    handled.current = bellyKey
    rpc('schock_start_round', { p_table: online.id, p_key: online.key, p_round: roundRequest(e, rules) }).then(accept, (err: unknown) => err instanceof OnlineError && setError(err))
  }, [bellyKey, adopt, untouched, roundNo, tableId, e, rules, online.id, online.key, onChange, accept, setError])

  function close() {
    void rpc('schock_unpublish', { p_table: online.id, p_key: online.key }).catch(() => undefined)
    onChange((x) => {
      const rest = { ...x }
      delete rest.online
      return rest
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setNotice('✓ Link kopiert')
    } catch {
      setNotice('Kopieren ging nicht')
    }
  }

  const round: OnlineRound | null = state?.round ?? null
  const fits = !!round && !booked && !e.ended && round.belly === e.belly && sameOrder(round.order, throwOrder(e))
  const members = state?.members ?? []
  const missing = e.players.map((p) => p.id).filter((id) => !members.includes(id))
  const name = (id: string) => playerName(e, id)
  const turn = fits && round ? round.turns[round.index] : undefined
  const complete = !!round && round.index >= round.turns.length
  const lifting = fits && round ? uncovering(round) : null
  const stopped = !!state?.pause
  // the player everybody waits for, on the own phone: not connected or no reaction for a while
  const actor = turn ?? lifting
  const awaited = actor && members.includes(actor.playerId) && !stopped ? actor : null
  const slow = useWaiting(awaited && round ? `${roundNo}-${round.index}-${awaited.playerId}-${awaited.throws}` : '', 45000) > 0
  const away = (presence?.away ?? []).filter((id) => e.players.some((p) => p.id === id && !p.away))
  const gone = !!awaited && away.includes(awaited.playerId)
  const peekTurn = peek && peek.roundNo === roundNo ? round?.turns.find((t) => t.playerId === peek.playerId && t.hidden) : undefined

  // the finished round with all dice (only once revealed) for booking
  let sentence = ''
  let bookable = false
  const full = fits && round?.revealed ? diceRoundFrom(round, new Set(e.players.map((p) => p.id))) : undefined
  if (full) {
    try {
      sentence = previewDiceRound(e, full, e.updatedAt)
      bookable = true
    } catch (err) {
      sentence = (err as Error).message
    }
  }

  /** Books the revealed round, but only if the server still has it and nobody pressed Stop meanwhile. */
  async function book(): Promise<boolean> {
    let raw: unknown
    try {
      raw = await load(null)
    } catch (err) {
      if (err instanceof OnlineError) setError(err)
      return false
    }
    accept(raw)
    const s = tableStateFrom(raw)
    if (!s || s.pause || s.roundNo !== roundNo || !s.round?.revealed) return false
    const r = diceRoundFrom(s.round, new Set(e.players.map((p) => p.id)))
    if (!r) return false
    return onChange((x) => {
      if (!x.online || x.online.booked === s.roundNo || !roundFits(x, r)) return x
      return { ...bookDiceRound({ ...x, diceRound: r }, Date.now(), createId), online: { ...x.online, booked: s.roundNo, hold: undefined } }
    })
  }

  async function pause(on: boolean) {
    setBusy(true)
    setProblem('')
    try {
      accept(await rpc('schock_pause', { p_table: online.id, p_key: online.key, p_on: on }))
    } catch (err) {
      setProblem(err instanceof OnlineError && err.code !== 'net' ? err.message : PAUSE_UPDATE)
    } finally {
      setBusy(false)
    }
  }

  async function lift() {
    setProblem('')
    const answer = await act('uncover', [])
    if (answer !== true) setProblem(answer)
  }

  async function act(action: OnlineAction, keep: boolean[]): Promise<true | string> {
    setBusy(true)
    try {
      const raw = await rpc('schock_act', { p_table: online.id, p_key: online.key, p_action: action, p_round: roundNo, p_keep: keep })
      accept(raw)
      const s = tableStateFrom(raw)
      if (s?.peek) setPeek({ roundNo: s.roundNo, ...s.peek })
      return true
    } catch (err) {
      const x = actionError(err, action)
      return x instanceof OnlineError ? x.message : 'Das hat online nicht geklappt.'
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2 rounded-lg border border-sky-800 bg-sky-950/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-white">🌐 Online-Tisch</b>
          <span className="font-mono text-lg font-bold tracking-[0.2em] text-white">{online.code}</span>
          <span className="text-xs text-slate-400">
            📱 {members.length} von {e.players.length} am eigenen Handy
          </span>
          <button type="button" className={`${buttonClass} ml-auto`} onClick={() => setShowCode(!showCode)}>
            {showCode ? 'Code ausblenden' : 'Code zeigen'}
          </button>
        </div>
        {showCode && (
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-start">
            <div className="rounded-lg bg-white p-2">
              <QrCode text={link} size={160} label={`QR-Code Online-Tisch ${online.code}`} />
            </div>
            <div className="flex flex-col gap-2 text-sm text-slate-300">
              <p>
                Mitspieler scannen den QR-Code oder öffnen in der App „🔑 Mitspielen“ mit dem Code. Name genau wie hier eingetragen, dazu eine eigene PIN (4 Ziffern). Wer kein Handy hat, für den würfelst du hier.
              </p>
              <p className="break-all text-xs text-slate-500">{link}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={buttonClass} onClick={() => void copy()}>
                  🔗 Link kopieren
                </button>
                <button type="button" className={buttonClass} onClick={() => setMessage({ title: 'Einladung zum Online-Tisch', text: inviteMessage(e, link, online.code, when) })}>
                  💬 Einladung
                </button>
                <input className={`${inputClass} w-36`} aria-label="Wann (für die Einladung)" placeholder="Wann? z. B. heute 20 Uhr" value={when} maxLength={60} onChange={(ev) => setWhen(ev.target.value)} />
                {notice && <span className="self-center text-xs text-emerald-300">{notice}</span>}
              </div>
            </div>
          </div>
        )}
        {state && missing.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <span>
              Noch nicht am Handy: <b className="text-white">{missing.map(name).join(', ')}</b>
            </span>
            <button type="button" className={buttonClass} onClick={() => setMessage({ title: 'Erinnerung an die Fehlenden', text: reminderMessage(missing.map(name), link, online.code) })}>
              💬 Erinnerung
            </button>
          </div>
        )}
        {away.length > 0 && (
          <p className="text-sm text-amber-200">
            📵 Gerade nicht verbunden: <b>{away.map(name).join(', ')}</b>
          </p>
        )}
        {error && (
          <p role="alert" className="rounded bg-red-950/60 px-2 py-1 text-sm text-red-200">
            {error.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!confirmClose ? (
            <button type="button" className={buttonClass} onClick={() => setConfirmClose(true)}>
              Online-Tisch schließen …
            </button>
          ) : (
            <button type="button" className={`${buttonClass} bg-red-800 hover:bg-red-700`} onClick={close}>
              Wirklich schließen (Mitspieler fliegen raus)
            </button>
          )}
        </div>
      </section>

      {state && (!e.ended || stopped) && (
        <StopBar
          paused={stopped}
          who={state.pause?.by ? name(state.pause.by) : undefined}
          canResume
          busy={busy}
          onStop={() => void pause(true)}
          onResume={() => void pause(false)}
          onRestart={fits ? () => void startRemote(e) : undefined}
        />
      )}
      {problem && (
        <p role="alert" className="rounded bg-red-950/60 px-2 py-1 text-sm text-red-200">
          {problem}
        </p>
      )}

      {e.ended ? null : !state ? (
        <p className="text-sm text-slate-400">{error ? '' : 'Verbinde …'}</p>
      ) : booked ? (
        <p className="text-sm text-slate-300">Die nächste Runde startet …</p>
      ) : !fits ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-slate-300">
            {round ? 'Die Runde am Server passt nicht mehr zum Spielstand (z. B. nach Rückgängig).' : 'Der Becher geht reihum ab '}
            {!round && <b>{name(e.starterId)}</b>}
            {!round && (e.belly ? ' – Bauchstich: jeder genau ein Wurf.' : '.')}
          </p>
          <button type="button" disabled={busy} className={`${buttonClass} bg-emerald-700 px-5 py-3 text-base hover:bg-emerald-600`} onClick={() => void startRemote(e)}>
            🎲 {round ? 'Runde neu starten' : 'Runde starten'}
          </button>
        </div>
      ) : (
        round && (
          <>
            <OnlineTurnRows round={round} name={name} members={members} away={away} />
            {peek && peekTurn && <PeekButton key={`${peek.roundNo}-${peek.playerId}`} name={name(peek.playerId)} dice={peek.dice} />}
            {turn && !complete && (
              <>
                {members.includes(turn.playerId) && forOther !== `${state.roundNo}-${round.index}` ? (
                  gone || slow ? (
                    <WaitingFor key={turn.playerId} name={name(turn.playerId)} away={gone} action="würfeln" busy={busy} onAct={() => setForOther(`${state.roundNo}-${round.index}`)} />
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                      <span>
                        <b className="text-white">{name(turn.playerId)}</b> würfelt am eigenen Handy …
                      </span>
                      <button type="button" className={buttonClass} onClick={() => setForOther(`${state.roundNo}-${round.index}`)}>
                        Für {name(turn.playerId)} würfeln
                      </button>
                    </div>
                  )
                ) : (
                  <OnlineTurnPanel
                    key={`${state.roundNo}-${round.index}`}
                    round={round}
                    who={name(turn.playerId)}
                    busy={busy}
                    stopped={stopped}
                    onAct={act}
                  />
                )}
              </>
            )}
            {lifting && (gone || slow) && <WaitingFor key={lifting.playerId} name={name(lifting.playerId)} away={gone} action="aufdecken" busy={busy} onAct={() => void lift()} />}
            {lifting && !gone && !slow && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                <span>
                  <b className="text-white">{name(lifting.playerId)}</b> deckt auf …
                </span>
                <button type="button" className={`${buttonClass} bg-amber-500! py-3 text-slate-950! hover:bg-amber-400!`} disabled={busy || stopped} onClick={() => void lift()}>
                  Für {name(lifting.playerId)} aufdecken
                </button>
              </div>
            )}
            {complete &&
              full &&
              (bookable && !stopped && online.hold === roundNo ? (
                <div className="flex flex-col gap-2 rounded bg-slate-800 p-2">
                  <p className="text-sm text-slate-100">{sentence} (zurückgenommen)</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={busy} onClick={() => void book()}>
                      Doch so buchen
                    </button>
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => void startRemote(e)}>
                      🎲 Runde neu würfeln
                    </button>
                  </div>
                </div>
              ) : bookable && !stopped ? (
                <AutoContinue key={roundNo} sentence={sentence} onGo={book} />
              ) : (
                <p className={`rounded bg-slate-800 p-2 text-sm ${bookable ? 'text-slate-100' : 'text-amber-200'}`}>{sentence}</p>
              ))}
          </>
        )
      )}
      {e.roundCount > 0 && (
        <section className="rounded-lg border border-slate-700 bg-slate-900 p-3">
          <EveningStats stats={publicStats(e)} name={name} />
        </section>
      )}
      {message && <MessageDialog title={message.title} initial={message.text} onClose={() => setMessage(null)} />}
    </div>
  )
}
