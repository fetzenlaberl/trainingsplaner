import { create } from 'zustand'
import type { HitKind } from './globalSearch'

/** Where a search hit should open; the view that shows it takes the target once it is on screen. */
export interface JumpTarget {
  kind: HitKind
  id: string
  teamId?: string
}

interface JumpState {
  open: boolean
  target: JumpTarget | null
  show: () => void
  hide: () => void
  jump: (target: JumpTarget) => void
  /** Returns the target if it is of one of these kinds and clears it */
  take: (kinds: HitKind[]) => JumpTarget | null
}

export const useJumpStore = create<JumpState>((set, get) => ({
  open: false,
  target: null,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  jump: (target) => set({ target, open: false }),
  take: (kinds) => {
    const t = get().target
    if (!t || !kinds.includes(t.kind)) return null
    set({ target: null })
    return t
  },
}))
