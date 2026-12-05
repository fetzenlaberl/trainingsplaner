import { create } from 'zustand'

// "🔗 Mitziehen": moving an item also moves it in the following scenes where it still stood at
// its old place (it had not moved there yet). On by default, remembered per device.
// Holding Alt while dragging moves it in the current scene only.

const STORAGE_KEY = 'trainingsplaner.follow'

function load(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

interface FollowState {
  on: boolean
  toggle: () => void
}

export const useFollowStore = create<FollowState>((set) => ({
  on: typeof localStorage === 'undefined' ? true : load(),
  toggle: () =>
    set((s) => {
      try {
        localStorage.setItem(STORAGE_KEY, s.on ? 'off' : 'on')
      } catch {
        // Not critical: the switch is just back to its default next time.
      }
      return { on: !s.on }
    }),
}))
