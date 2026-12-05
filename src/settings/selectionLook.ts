import { create } from 'zustand'

// How selected elements are marked on the pitch. Remembered per device; exports never show it.
// - "tafel": like the tactics board – solid orange ring, a selected line is drawn orange itself
// - "klassisch": as before – light-blue dashed ring, a light-blue glow behind the line

export type SelectionLook = 'tafel' | 'klassisch'

export interface SelectionStyle {
  color: string
  /** Dashed ring around items instead of a solid one */
  dashed: boolean
  /** Draw a selected line in the selection colour (otherwise only a glow behind it) */
  recolorLine: boolean
  /** Opacity of the glow behind a selected line */
  glow: number
}

export const SELECTION_STYLES: Record<SelectionLook, SelectionStyle> = {
  tafel: { color: '#ff7a1a', dashed: false, recolorLine: true, glow: 0.25 },
  klassisch: { color: '#38bdf8', dashed: true, recolorLine: false, glow: 0.45 },
}

export const SELECTION_LOOKS: { value: SelectionLook; label: string; hint: string }[] = [
  { value: 'tafel', label: 'Taktiktafel', hint: 'Oranger Ring, Linie wird orange' },
  { value: 'klassisch', label: 'Klassisch', hint: 'Hellblau, gestrichelt' },
]

const STORAGE_KEY = 'trainingsplaner.selectionLook'

export function parseSelectionLook(value: unknown): SelectionLook {
  return value === 'klassisch' ? 'klassisch' : 'tafel'
}

function load(): SelectionLook {
  try {
    return parseSelectionLook(localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'tafel'
  }
}

interface SelectionLookState {
  look: SelectionLook
  setLook: (look: SelectionLook) => void
}

export const useSelectionLookStore = create<SelectionLookState>((set) => ({
  look: typeof localStorage === 'undefined' ? 'tafel' : load(),
  setLook: (look) => {
    try {
      localStorage.setItem(STORAGE_KEY, look)
    } catch {
      // Not critical: the default look comes back next time.
    }
    set({ look })
  },
}))

/** The current selection style, for drawing (re-renders when the look changes). */
export function useSelectionStyle(): SelectionStyle {
  return SELECTION_STYLES[useSelectionLookStore((s) => s.look)]
}
