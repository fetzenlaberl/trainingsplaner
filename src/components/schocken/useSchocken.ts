import { useCallback, useEffect, useRef, useState } from 'react'
import type { SchockData } from '../../schocken/bank'
import type { Evening } from '../../schocken/evening'
import { loadSchocken, saveSchocken } from '../../schocken/schockenDb'

/** Loads the Schocken record of the device; every change is checked and stored at once. */
export function useSchocken() {
  const [data, setData] = useState<SchockData | null>(null)
  const [error, setError] = useState('')
  const current = useRef<SchockData | null>(null)

  useEffect(() => {
    let live = true
    loadSchocken()
      .then((d) => {
        if (!live) return
        current.current = d
        setData(d)
      })
      .catch(() => live && setError('Schocken konnte nicht geladen werden.'))
    return () => {
      live = false
    }
  }, [])

  /** Applies a change; a rule error is shown and nothing changes (false). */
  const update = useCallback((change: (d: SchockData) => SchockData): boolean => {
    const prev = current.current
    if (!prev) return false
    try {
      const next = { ...change(prev), updatedAt: Date.now() }
      current.current = next
      setData(next)
      setError('')
      saveSchocken(next).catch(() => setError('Speichern hat nicht geklappt – bitte noch einmal versuchen.'))
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das ging nicht.')
      return false
    }
  }, [])

  const updateEvening = useCallback(
    (change: (e: Evening) => Evening) => update((d) => (d.evening ? { ...d, evening: change(d.evening) } : d)),
    [update],
  )

  return { data, error, setError, update, updateEvening }
}
