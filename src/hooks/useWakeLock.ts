import { useEffect } from 'react'

type WakeLock = { release: () => Promise<void> }

/** Keeps the screen on where the browser allows it, so the clock stays in view. */
export function useWakeLock() {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLock> } }
    let lock: WakeLock | null = null
    let cancelled = false
    const request = () => {
      if (!nav.wakeLock || document.visibilityState !== 'visible') return
      nav.wakeLock.request('screen').then(
        (l) => {
          if (cancelled) void l.release().catch(() => {})
          else lock = l
        },
        () => {},
      )
    }
    request()
    // The lock ends when the page is hidden; take it again when it comes back.
    document.addEventListener('visibilitychange', request)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release().catch(() => {})
    }
  }, [])
}
