import { useEffect, useRef, useState } from 'react'
import { newCommands, REMOTE_LOST, remoteRpc, type RemoteAction, type RemoteSession, type RemoteState } from '../presentation/remote'
import { OnlineError } from '../online/rpc'

const POLL_MS = 600
const RETRY_MS = 2000

export interface RemoteHost {
  session: RemoteSession | null
  /** The phone answered within the last seconds */
  connected: boolean
  error: string | null
  opening: boolean
  open: () => void
  close: () => void
}

/** The laptop's side: opens the session, tells the phone the slide and runs its commands. */
export function useRemoteHost(state: RemoteState, onAction: (action: RemoteAction) => void): RemoteHost {
  const [session, setSession] = useState<RemoteSession | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const latest = useRef({ state, onAction })
  useEffect(() => {
    latest.current = { state, onAction }
  })
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!session) return
    let stopped = false
    let since = 0
    let timer: number | undefined
    const poll = async () => {
      let wait = POLL_MS
      try {
        const answer = await remoteRpc<{ commands: unknown; phone: number | null }>('remote_poll', { p_id: session.id, p_key: session.key, p_since: since, p_state: latest.current.state })
        if (stopped) return
        const { actions, last } = newCommands(answer.commands, since)
        since = last
        for (const action of actions) latest.current.onAction(action)
        setConnected(typeof answer.phone === 'number' && answer.phone < REMOTE_LOST)
        setError(null)
      } catch (err) {
        if (stopped) return
        setConnected(false)
        setError(err instanceof Error ? err.message : String(err))
        if (err instanceof OnlineError && err.code === 'gone') {
          setSession(null)
          return
        }
        wait = RETRY_MS
      }
      timer = window.setTimeout(() => void poll(), wait)
    }
    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      setConnected(false)
      // The link must not work any longer; if this fails, the server cleans up by itself.
      remoteRpc('remote_end', { p_id: session.id, p_key: session.key }).catch(() => undefined)
    }
  }, [session])

  const open = () => {
    if (session || opening) return
    setOpening(true)
    setError(null)
    remoteRpc<RemoteSession>('remote_open', {})
      .then(
        (s) => {
          if (alive.current) setSession(s)
          else remoteRpc('remote_end', { p_id: s.id, p_key: s.key }).catch(() => undefined)
        },
        (err: unknown) => setError(err instanceof Error ? err.message : String(err)),
      )
      .finally(() => setOpening(false))
  }
  const close = () => {
    setSession(null)
    setError(null)
  }
  return { session, connected, error, opening, open, close }
}
