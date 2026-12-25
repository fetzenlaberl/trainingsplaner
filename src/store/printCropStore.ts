import { create } from 'zustand'

// "🔍 Nur Ausschnitt drucken": the PDF and the drill cards show only the part of the field with
// the drill. Off by default, remembered per device.

export const PRINT_CROP_KEY = 'trainingsplaner.printCrop'

function load(): boolean {
  try {
    return localStorage.getItem(PRINT_CROP_KEY) === 'on'
  } catch {
    return false
  }
}

interface PrintCropState {
  on: boolean
  toggle: () => void
}

export const usePrintCropStore = create<PrintCropState>((set) => ({
  on: typeof localStorage === 'undefined' ? false : load(),
  toggle: () =>
    set((s) => {
      try {
        localStorage.setItem(PRINT_CROP_KEY, s.on ? 'off' : 'on')
      } catch {
        // Not critical: the switch is just off again next time.
      }
      return { on: !s.on }
    }),
}))
