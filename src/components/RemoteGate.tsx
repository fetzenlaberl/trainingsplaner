import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useWakeLock } from '../hooks/useWakeLock'
import { onlineConfig, OnlineError } from '../online/rpc'
import { REMOTE_LOST, remoteRpc, remoteTokenFrom, type RemoteAction, type RemoteState } from '../presentation/remote'

/** Reads a remote control link from the address once and removes it. */
function takeToken(): string | null {
  const { hash, pathname, search } = window.location
  const token = remoteTokenFrom(hash)
  if (token) window.history.replaceState(window.history.state, '', pathname + search)
  return token && onlineConfig() ? token : null
}

/** Phone side of the presentation's remote control: opens when the QR code's link is opened. */
export function RemoteGate() {
  const [token, setToken] = useState(takeToken)
  useEffect(() => {
    const onHash = () => {
      const next = takeToken()
      if (next) setToken(next)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return token ? <Remote key={token} token={token} onClose={() => setToken(null)} /> : null
}

const POLL_MS = 1500
const big = 'flex items-center justify-center rounded-2xl font-bold text-white select-none touch-manipulation active:scale-[0.98] disabled:opacity-40'

function Remote({ token, onClose }: { token: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useWakeLock()
  const [state, setState] = useState<RemoteState | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [gone, setGone] = useState(false)

  const failed = useCallback((err: unknown) => {
    if (err instanceof OnlineError && err.code === 'gone') setGone(true)
    setMessage(err instanceof OnlineError && err.code === 'net' ? 'Keine Verbindung. Ist das Handy im Internet?' : err instanceof Error ? err.message : String(err))
  }, [])

  const refresh = useCallback(
    () =>
      remoteRpc<{ state: RemoteState; host: number }>('remote_state', { p_token: token }).then((answer) => {
        setState(answer.state)
        setMessage(answer.host > REMOTE_LOST ? 'Der Laptop meldet sich gerade nicht.' : null)
      }, failed),
    [token, failed],
  )

  useEffect(() => {
    if (gone) return
    let stopped = false
    let timer: number | undefined
    const poll = async () => {
      if (document.visibilityState === 'visible') await refresh()
      if (!stopped) timer = window.setTimeout(() => void poll(), POLL_MS)
    }
    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [refresh, gone])

  const send = (action: RemoteAction) => {
    navigator.vibrate?.(20)
    remoteRpc('remote_send', { p_token: token, p_action: action }).then(() => {
      setMessage(null)
      // The laptop has fetched it by then: show the new slide number soon.
      window.setTimeout(() => void refresh(), 1000)
    }, failed)
  }

  const off = gone || state === null
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Fernbedienung" className="fixed inset-0 z-[100] flex flex-col gap-3 bg-slate-950 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-slate-100 outline-none">
      <header className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-semibold">📺 Fernbedienung</h2>
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm" onClick={onClose}>
          Schließen
        </button>
      </header>
      <p className="text-center text-3xl font-bold tabular-nums">{state && !gone ? `Folie ${state.index + 1} von ${state.count}` : gone ? 'Beendet' : 'Verbinde …'}</p>
      <p role="status" className="min-h-6 text-center text-sm text-amber-300">
        {message}
      </p>
      <button type="button" className={`${big} min-h-32 flex-[3] bg-emerald-700 text-4xl`} disabled={off || state.index >= state.count - 1} onClick={() => send('next')}>
        Weiter ▶
      </button>
      <button type="button" className={`${big} min-h-20 flex-1 bg-slate-800 text-2xl`} disabled={off || state.index === 0} onClick={() => send('previous')}>
        ◀ Zurück
      </button>
      <div className="flex min-h-20 flex-1 gap-3">
        <button type="button" className={`${big} flex-1 bg-slate-800 text-lg`} disabled={off || !state.drill} onClick={() => send('replay')}>
          🎬 Nochmal
        </button>
        <button type="button" aria-pressed={state?.black ?? false} className={`${big} flex-1 text-lg ${state?.black ? 'bg-red-700' : 'bg-slate-800'}`} disabled={off} onClick={() => send('black')}>
          ◼ {state?.black ? 'Bild zeigen' : 'Schwarz'}
        </button>
      </div>
    </div>
  )
}
