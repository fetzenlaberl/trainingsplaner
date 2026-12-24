import { useCallback, useEffect, useRef, useState } from 'react'
import { presenceFrom, tableStateFrom, type Presence, type TableState } from '../../schocken/online'
import { OnlineError, pollDelay } from '../../schocken/onlineApi'

export type OnlineAction = 'roll' | 'sixes' | 'finish' | 'belly' | 'uncover'

export const SCHOCK_OPEN_EVENT = 'trainingsplaner:schock-online'

/** Opens "Mitspielen" (with a code straight into the join form or the table, if already joined). */
export function openSchockTable(code?: string) {
  window.dispatchEvent(new CustomEvent(SCHOCK_OPEN_EVENT, { detail: code ?? null }))
}

/** Errors after which asking again makes no sense (table closed, logged out). */
const FATAL = new Set(['gone', 'token', 'owner', 'config'])

/**
 * Asks the server for the table every 2 s (15 s in the background); only news are downloaded.
 * `accept` takes an answer of an action right away.
 */
export function useSchockTable(load: (since: number | null) => Promise<unknown>) {
  const [state, setState] = useState<TableState | null>(null)
  const [error, setError] = useState<OnlineError | null>(null)
  const [presence, setPresence] = useState<Presence | null>(null)
  const version = useRef<number | null>(null)
  const accept = useCallback((raw: unknown) => {
    const p = presenceFrom(raw)
    setPresence((old) => (JSON.stringify(old) === JSON.stringify(p) ? old : p))
    const s = tableStateFrom(raw)
    if (s && (version.current === null || s.version >= version.current)) {
      version.current = s.version
      setState(s)
    }
    setError(null)
  }, [])
  useEffect(() => {
    version.current = null
    let alive = true
    let running = false
    let timer: number | undefined
    const tick = async () => {
      if (running) return
      running = true
      window.clearTimeout(timer)
      let fatal = false
      try {
        const raw = await load(version.current)
        if (alive) accept(raw)
      } catch (err) {
        const e = err instanceof OnlineError ? err : new OnlineError('net', 'Keine Verbindung zum Online-Tisch.')
        fatal = FATAL.has(e.code)
        if (alive) setError(e)
      }
      running = false
      if (alive && !fatal) timer = window.setTimeout(() => void tick(), pollDelay())
    }
    void tick()
    const onVisible = () => document.visibilityState === 'visible' && void tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, accept])
  // without a connection of our own nothing is known about the others
  return { state, error, accept, setError, presence: error ? null : presence }
}

/**
 * How many of the `steps` (ms) have passed since `key` last changed; "" = nobody is waited for.
 */
export function useWaiting(key: string, ...steps: number[]): number {
  const [passed, setPassed] = useState(0)
  const plan = steps.join()
  useEffect(() => {
    if (!key) return
    const timers = plan.split(',').map((ms, i) => window.setTimeout(() => setPassed(i + 1), Number(ms)))
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      setPassed(0)
    }
  }, [key, plan])
  return key ? passed : 0
}

