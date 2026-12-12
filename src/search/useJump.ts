import { useEffect, useRef } from 'react'
import type { HitKind } from './globalSearch'
import { useJumpStore, type JumpTarget } from './jumpStore'

/**
 * Lets a view open a search hit: once `ready` (its lists are loaded), a waiting target of one of
 * these kinds is taken and handed to `handle` – also when it arrives later.
 */
export function useJump(kinds: HitKind[], ready: boolean, handle: (target: JumpTarget) => void): void {
  const handleRef = useRef(handle)
  useEffect(() => {
    handleRef.current = handle
  })
  const key = kinds.join(',')
  useEffect(() => {
    if (!ready) return
    const list = key.split(',') as HitKind[]
    const check = () => {
      const t = useJumpStore.getState().target
      if (!t || !list.includes(t.kind)) return
      const taken = useJumpStore.getState().take(list)
      if (taken) handleRef.current(taken)
    }
    const timer = window.setTimeout(check, 0)
    const unsubscribe = useJumpStore.subscribe(check)
    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [ready, key])
}

/** Scrolls to an element and lets it light up briefly (e.g. the player row of a search hit). */
export function flashElement(selector: string): void {
  window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>(selector)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.animate([{ boxShadow: '0 0 0 3px rgb(16 185 129)' }, { boxShadow: '0 0 0 3px rgb(16 185 129 / 0)' }], { duration: 1600, easing: 'ease-out' })
  }, 250)
}
