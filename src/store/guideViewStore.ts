import { create } from 'zustand'

// "📏 Lineal": rulers around the field, guide lines shown, objects snap to guide lines.
// Remembered per device (the guide lines themselves are saved with the drill).

const STORAGE_KEY = 'trainingsplaner.guides'

export interface GuideView {
  rulers: boolean
  guides: boolean
  snap: boolean
}

const DEFAULT_VIEW: GuideView = { rulers: false, guides: true, snap: true }

export function parseGuideView(value: unknown): GuideView {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_VIEW }
  const v = value as Record<string, unknown>
  const flag = (key: keyof GuideView) => (typeof v[key] === 'boolean' ? (v[key] as boolean) : DEFAULT_VIEW[key])
  return { rulers: flag('rulers'), guides: flag('guides'), snap: flag('snap') }
}

function load(): GuideView {
  try {
    return parseGuideView(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return { ...DEFAULT_VIEW }
  }
}

interface GuideViewState extends GuideView {
  set: (change: Partial<GuideView>) => void
  /** Guide lines the dragged element snaps to right now (lit up; not remembered) */
  active: string[]
  setActive: (ids: string[]) => void
}

export const useGuideView = create<GuideViewState>((setState, get) => ({
  ...(typeof localStorage === 'undefined' ? DEFAULT_VIEW : load()),
  active: [],
  setActive: (active) => setState({ active }),
  set: (change) => {
    setState(change)
    const { rulers, guides, snap } = get()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rulers, guides, snap }))
    } catch {
      // Not critical: the switches start as usual next time.
    }
  },
}))
