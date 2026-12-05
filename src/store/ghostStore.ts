import { create } from 'zustand'

// "👻 Vorherige Szenen": earlier scenes shown faded under the current one. Remembered per device.

const STORAGE_KEY = 'trainingsplaner.ghosts'

function load(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

interface GhostState {
  on: boolean
  toggle: () => void
}

export const useGhostStore = create<GhostState>((set) => ({
  on: typeof localStorage === 'undefined' ? false : load(),
  toggle: () =>
    set((s) => {
      try {
        localStorage.setItem(STORAGE_KEY, s.on ? 'off' : 'on')
      } catch {
        // Not critical: the switch is just off again next time.
      }
      return { on: !s.on }
    }),
}))
