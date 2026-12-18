// Schocken at the table (comfort): big mode, sound when a half is lost; kept on this device.

import { useCallback, useEffect, useRef, useState } from 'react'
import { loseSignal, unlockSound } from '../../hooks/beep'

export interface SchockComfort {
  /** big text and buttons on the "Spiel" tab */
  big: boolean
  /** sound and buzz when a half or the final is lost */
  sound: boolean
}

const KEY = 'trainingsplaner.schockComfort'
const DEFAULT: SchockComfort = { big: false, sound: true }

export function loadComfort(): SchockComfort {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
    return { big: v.big === true, sound: v.sound !== false }
  } catch {
    return { ...DEFAULT }
  }
}

export function useSchockComfort() {
  const [comfort, setComfort] = useState<SchockComfort>(loadComfort)
  const change = useCallback((c: Partial<SchockComfort>) => {
    setComfort((old) => {
      const next = { ...old, ...c }
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        // storage blocked: the choice lasts until the page is closed
      }
      return next
    })
  }, [])
  return [comfort, change] as const
}

/**
 * Plays the "lost" signal once when a section ends (`ended` turns true). `key` names the section
 * (e.g. evening id + game + half), so opening an already ended evening stays silent.
 */
export function useLoseSignal(ended: boolean, key: string, on: boolean) {
  const seen = useRef<{ key: string; ended: boolean } | null>(null)
  // browsers allow sound only after a tap: every tap on the page unlocks it
  useEffect(() => {
    if (!on) return
    document.addEventListener('pointerdown', unlockSound)
    return () => document.removeEventListener('pointerdown', unlockSound)
  }, [on])
  useEffect(() => {
    const before = seen.current
    seen.current = { key, ended }
    if (on && ended && before && before.key === key && !before.ended) loseSignal()
  }, [ended, key, on])
}
