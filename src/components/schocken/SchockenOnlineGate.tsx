import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { cleanCode, codeFromHash, loadJoined, saveJoined, uncovering, withJoined, type JoinedTable } from '../../schocken/online'
import { actionError, onlineConfig, OnlineError, PAUSE_UPDATE, rpc } from '../../schocken/onlineApi'
import { unlockSound } from '../../hooks/beep'
import { useWakeLock } from '../../hooks/useWakeLock'
import { useLoseSignal, useSchockComfort } from './useSchockComfort'
import { inputClass } from '../ui'
import { StopBar } from './SchockenFlow'
import { OnlineTableSummary, OnlineTurnPanel, OnlineTurnRows } from './SchockenOnlineParts'
import { SCHOCK_OPEN_EVENT, useSchockTable, useWaiting, type OnlineAction } from './useSchockTable'

type View = { kind: 'join'; code: string } | { kind: 'table'; joined: JoinedTable }

function viewFor(code: string | null): View {
  const known = code ? loadJoined().find((j) => j.code === code) : undefined
  return known ? { kind: 'table', joined: known } : { kind: 'join', code: code ?? '' }
}

/** Reads a join link ("#schockrunde=CODE") from the address once and removes it. */
function takeCode(): string | null {
  const { hash, pathname, search } = window.location
  const code = codeFromHash(hash)
  if (code) window.history.replaceState(window.history.state, '', pathname + search)
  return code
}

/** Watches the address for a join link and listens for openSchockTable(). */
export function SchockenOnlineGate() {
  const [view, setView] = useState<View | null>(() => {
    const code = takeCode()
    return code && onlineConfig() ? viewFor(code) : null
  })
  useEffect(() => {
    const onHash = () => {
      const code = takeCode()
      if (code && onlineConfig()) setView(viewFor(code))
    }
    const onOpen = (e: Event) => setView(viewFor((e as CustomEvent<string | null>).detail))
    window.addEventListener('hashchange', onHash)
    window.addEventListener(SCHOCK_OPEN_EVENT, onOpen)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener(SCHOCK_OPEN_EVENT, onOpen)
    }
  }, [])
  if (!view) return null
  return (
    <Sheet title={view.kind === 'table' ? `Schocken · ${view.joined.name}` : '🔑 Mitspielen'} onClose={() => setView(null)}>
      {view.kind === 'join' ? (
        <JoinForm initialCode={view.code} onOpen={(joined) => setView({ kind: 'table', joined })} />
      ) : (
        <Table key={view.joined.table} joined={view.joined} onLeave={() => setView({ kind: 'join', code: '' })} />
      )}
    </Sheet>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">🎲 {title}</h2>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={onClose}>
          Schließen
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto flex max-w-xl flex-col gap-3">{children}</div>
      </div>
    </div>
  )
}

const LAST_NAME = 'trainingsplaner.schockName'

function JoinForm({ initialCode, onOpen }: { initialCode: string; onOpen: (j: JoinedTable) => void }) {
  const [code, setCode] = useState(initialCode)
  const [name, setName] = useState(() => localStorage.getItem(LAST_NAME) ?? '')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const joined = loadJoined()
  const clean = cleanCode(code)
  const ready = clean !== null && name.trim() !== '' && /^\d{4}$/.test(pin)

  if (!onlineConfig()) return <p className="text-sm text-slate-300">Online-Schocken ist in dieser App nicht eingerichtet.</p>

  async function join() {
    if (!ready || !clean) return
    setBusy(true)
    setError(null)
    try {
      const a = await rpc<{ table: string; code: string; player: string; name: string; token: string }>('schock_join', { p_code: clean, p_name: name.trim(), p_pin: pin })
      const entry: JoinedTable = { table: a.table, code: a.code, player: a.player, name: a.name, token: a.token }
      saveJoined(withJoined(loadJoined(), entry))
      localStorage.setItem(LAST_NAME, a.name)
      onOpen(entry)
    } catch (err) {
      setError(err instanceof OnlineError ? err.message : 'Beitreten hat nicht geklappt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {joined.length > 0 && (
        <section aria-label="Meine Tische" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-white">Meine Tische</h3>
          {joined.map((j) => (
            <button key={j.table} type="button" className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 px-3 text-left text-sm" onClick={() => onOpen(j)}>
              <span className="font-mono font-semibold text-white">{j.code}</span>
              <span className="ml-2 text-slate-400">als {j.name}</span>
            </button>
          ))}
          <h3 className="mt-2 text-sm font-semibold text-white">Neuer Tisch</h3>
        </section>
      )}
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void join()
        }}
      >
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Code vom Gastgeber
          <input className={`${inputClass} font-mono uppercase tracking-widest`} autoCapitalize="characters" autoComplete="off" maxLength={8} placeholder="z. B. K7M2QX" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          Dein Name (wie ihn der Gastgeber eingetragen hat)
          <input className={inputClass} maxLength={40} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          PIN (4 Ziffern)
          <input
            className={`${inputClass} font-mono tracking-[0.5em]`}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </label>
        <button type="submit" className="min-h-12 rounded-xl bg-emerald-600 text-base font-semibold text-white disabled:opacity-40" disabled={!ready || busy}>
          {busy ? 'Einen Moment …' : 'Mitspielen'}
        </button>
        {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
        <p className="text-xs text-slate-500">Denk dir eine PIN aus – damit kommst du auch vom zweiten Handy an deinen Platz. Gewürfelt wird am Server, gebucht beim Gastgeber.</p>
      </form>
    </>
  )
}

/** The table of a member: discs, the round live, and the dice when it is the own turn. */
function Table({ joined, onLeave }: { joined: JoinedTable; onLeave: () => void }) {
  const load = useCallback((since: number | null) => rpc('schock_state', { p_table: joined.table, p_token: joined.token, p_since: since }), [joined.table, joined.token])
  const { state, error, accept, presence } = useSchockTable(load)
  const [busy, setBusy] = useState(false)
  const [pauseError, setPauseError] = useState('')
  const round = state?.round ?? null
  const table = state?.table ?? null
  const turn = round ? round.turns[round.index] : undefined
  const myTurn = !!turn && turn.playerId === joined.player
  const lifting = round ? uncovering(round) : null
  const stopped = !!state?.pause
  const name = (id: string) => table?.players.find((p) => p.id === id)?.name ?? '?'
  const [comfort, setComfort] = useSchockComfort()
  useWakeLock()
  useLoseSignal(!!table?.ended, table ? `${joined.table}-${table.game}-${table.phase}-${table.half}` : '', comfort.sound)

  // buzz once when it becomes the own turn (to throw or to uncover)
  const myLift = lifting?.playerId === joined.player
  const turnKey = state && (myTurn || myLift) ? `${state.roundNo}-${round?.index}` : ''
  useEffect(() => {
    if (turnKey) navigator.vibrate?.([60, 60, 60])
  }, [turnKey])
  // everybody waits for me: buzz again
  const waited = useWaiting(turnKey && !stopped ? `${turnKey}-${turn?.throws ?? 'lift'}` : '', 20000, 40000)
  useEffect(() => {
    if (waited) navigator.vibrate?.([200, 100, 200])
  }, [waited])

  async function act(action: OnlineAction, keep: boolean[]): Promise<true | string> {
    setBusy(true)
    try {
      accept(await rpc('schock_act', { p_table: joined.table, p_token: joined.token, p_action: action, p_round: state?.roundNo ?? 0, p_keep: keep }))
      return true
    } catch (err) {
      const e = actionError(err, action)
      return e instanceof OnlineError ? e.message : 'Das hat online nicht geklappt.'
    } finally {
      setBusy(false)
    }
  }

  async function pause(on: boolean) {
    setBusy(true)
    setPauseError('')
    try {
      accept(await rpc('schock_pause', { p_table: joined.table, p_token: joined.token, p_on: on }))
    } catch (err) {
      setPauseError(err instanceof OnlineError && err.code !== 'net' ? err.message : PAUSE_UPDATE)
    } finally {
      setBusy(false)
    }
  }

  async function lift() {
    setPauseError('')
    const answer = await act('uncover', [])
    if (answer !== true) setPauseError(answer)
  }

  function leave() {
    saveJoined(loadJoined().filter((j) => j.table !== joined.table))
    onLeave()
  }

  const fatal = error && ['gone', 'token'].includes(error.code)
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm text-slate-400">
          Tisch <span className="font-mono font-semibold text-white">{joined.code}</span> · du spielst als <b className="text-white">{joined.name}</b>
        </p>
        <button
          type="button"
          className="min-h-9 rounded-lg bg-slate-800 px-2 text-sm text-slate-300"
          aria-pressed={comfort.sound}
          title="Ton und Vibration, wenn jemand eine Hälfte oder das Finale verliert"
          onClick={() => {
            if (!comfort.sound) unlockSound()
            setComfort({ sound: !comfort.sound })
          }}
        >
          {comfort.sound ? '🔔 Ton an' : '🔕 Ton aus'}
        </button>
      </div>
      {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error.message}</p>}
      {fatal ? (
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={leave}>
          {error.code === 'token' ? 'Neu beitreten (Name und PIN)' : 'Zurück'}
        </button>
      ) : !state ? (
        <p className="text-sm text-slate-400">Verbinde …</p>
      ) : (
        <>
          {round && !table?.ended ? (
            <>
              {presence && !presence.host && (
                <p role="status" className="rounded-lg border border-amber-600 bg-amber-950/50 px-3 py-2 text-sm text-amber-100">
                  📵 <b>Das Gerät des Gastgebers ist gerade nicht da.</b> Würfeln und Aufdecken geht trotzdem. Die nächste Runde startet, sobald es zurück ist.
                </p>
              )}
              <OnlineTurnRows round={round} name={name} members={state.members} away={presence?.away} me={joined.player} />
              <StopBar
                paused={stopped}
                who={state.pause ? (state.pause.by ? name(state.pause.by) : 'der Gastgeber') : undefined}
                canResume={state.pause?.by === joined.player}
                busy={busy}
                onStop={() => void pause(true)}
                onResume={() => void pause(false)}
              />
              {pauseError && (
                <p role="alert" className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">
                  {pauseError}
                </p>
              )}
              {waited > 0 && (
                <p role="status" className="rounded-lg bg-amber-500 px-3 py-2 text-center font-bold text-slate-950">
                  ⏰ Alle warten auf dich!
                </p>
              )}
              {myTurn ? (
                <OnlineTurnPanel key={`${state.roundNo}-${round.index}`} round={round} who="Du bist dran!" busy={busy} stopped={stopped} onAct={act} />
              ) : turn ? (
                <p className="text-sm text-slate-300">
                  <b className="text-white">{name(turn.playerId)}</b> würfelt gerade{round.order.indexOf(joined.player) > round.index ? ' – du kommst noch dran.' : '.'}
                </p>
              ) : myLift ? (
                <button type="button" className="min-h-14 rounded-xl bg-amber-500 px-4 text-lg font-bold text-slate-950 disabled:opacity-40" disabled={busy || stopped} onClick={() => void lift()}>
                  Becher hoch – aufdecken
                </button>
              ) : lifting ? (
                <p className="text-sm text-amber-200">
                  <b className="text-white">{name(lifting.playerId)}</b> deckt auf …
                </p>
              ) : (
                <p className="text-sm text-amber-200">{presence && !presence.host ? 'Alles aufgedeckt.' : 'Alles aufgedeckt – gleich geht es von selbst weiter.'}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-300">{table?.ended ? 'Abschnitt beendet – der Gastgeber startet den nächsten.' : 'Gleich geht’s los – der Gastgeber startet die Runde.'}</p>
          )}
          {table && <OnlineTableSummary table={table} me={joined.player} members={state.members} away={presence?.away} />}
        </>
      )}
      <button type="button" className="min-h-11 self-start rounded-lg bg-slate-800 px-3 text-sm text-slate-300" onClick={leave}>
        Diesen Tisch auf dem Handy vergessen
      </button>
    </>
  )
}
