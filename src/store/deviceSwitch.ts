import { create } from 'zustand'

interface SwitchState {
  on: boolean
  toggle: () => void
}

/** An on/off setting remembered on this device, off at first. */
export function deviceSwitch(storageKey: string) {
  const load = () => {
    try {
      return localStorage.getItem(storageKey) === 'on'
    } catch {
      return false
    }
  }
  return create<SwitchState>((set) => ({
    on: typeof localStorage === 'undefined' ? false : load(),
    toggle: () =>
      set((s) => {
        try {
          localStorage.setItem(storageKey, s.on ? 'off' : 'on')
        } catch {
          // Not critical: the switch is just off again next time.
        }
        return { on: !s.on }
      }),
  }))
}
