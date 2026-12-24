import { useEffect, useState } from 'react'

type WakeLock = EventTarget & { release: () => Promise<void> }

/**
 * Keeps the screen on where the browser allows it, so the clock stays in view. Answers false when
 * the device refuses (not supported, battery saver), null while that is not known yet.
 */
export function useWakeLock(): boolean | null {
  const [awake, setAwake] = useState<boolean | null>(null)
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLock> } }
    let lock: WakeLock | null = null
    let cancelled = false
    let asking = false
    const request = () => {
      if (lock || asking || document.visibilityState !== 'visible') return
      if (!nav.wakeLock) return setAwake(false)
      asking = true
      nav.wakeLock.request('screen').then(
        (l) => {
          asking = false
          if (cancelled) return void l.release().catch(() => {})
          lock = l
          setAwake(true)
          l.addEventListener('release', () => {
            lock = null
            // ended although the page is in view, e.g. by the battery saver
            if (!cancelled && document.visibilityState === 'visible') setAwake(false)
          })
        },
        () => {
          asking = false
          if (!cancelled) setAwake(false)
        },
      )
    }
    request()
    // The lock ends when the page is hidden; take it again when it comes back.
    document.addEventListener('visibilitychange', request)
    // some browsers only allow it after a tap
    document.addEventListener('pointerdown', request)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', request)
      document.removeEventListener('pointerdown', request)
      void lock?.release().catch(() => {})
    }
  }, [])
  return awake
}
