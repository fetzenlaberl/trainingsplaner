import { create } from 'zustand'

// Look of the app around the pitch (bars, menus, dialogs): dark (as before), medium grey or light.
// Remembered per device. The colors themselves live in index.css (`data-ui` on <html>);
// the pitch, its drawings and all exports look the same in every mode.

export type UiTheme = 'dark' | 'medium' | 'light'

export const UI_THEMES: { value: UiTheme; label: string }[] = [
  { value: 'light', label: 'Hell' },
  { value: 'medium', label: 'Mittel' },
  { value: 'dark', label: 'Dunkel' },
]

const STORAGE_KEY = 'trainingsplaner.uiTheme'

export function parseUiTheme(value: unknown): UiTheme {
  return value === 'light' || value === 'medium' ? value : 'dark'
}

function load(): UiTheme {
  try {
    return parseUiTheme(localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'dark'
  }
}

/** Puts the mode on <html> so the CSS colors switch. */
export function applyUiTheme(theme: UiTheme): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.ui = theme
}

interface UiThemeState {
  theme: UiTheme
  setTheme: (theme: UiTheme) => void
}

export const useUiTheme = create<UiThemeState>((set) => ({
  theme: typeof localStorage === 'undefined' ? 'dark' : load(),
  setTheme: (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Not critical: the app just starts dark next time.
    }
    applyUiTheme(theme)
    set({ theme })
  },
}))
