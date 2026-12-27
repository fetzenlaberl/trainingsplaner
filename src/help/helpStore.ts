import { create } from 'zustand'

interface HelpState {
  open: boolean
  /** Section or "faq" to show when the window opens */
  target: string | null
  show: (target?: string) => void
  hide: () => void
}

export const useHelpStore = create<HelpState>((set) => ({
  open: false,
  target: null,
  show: (target) => set({ open: true, target: target ?? null }),
  hide: () => set({ open: false }),
}))
