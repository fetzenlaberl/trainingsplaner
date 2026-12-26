import { create } from 'zustand'

// State of the turf editor that the pitch needs to know (not saved).

interface TurfEditorState {
  /** The editor is shown in the "Feld" panel */
  open: boolean
  /** What dragging on the pitch does: paint the own mowing pattern, move the picture, or nothing special */
  hand: 'paint' | 'move' | null
  /** Painting does the same on the other half */
  mirror: boolean
  /** A slider or a stroke is being moved: the turf is drawn coarser to keep up */
  live: boolean
  /** The saved turf last tapped or saved ("Änderungen speichern" goes there) */
  savedId: string | null
  setOpen: (open: boolean) => void
  setHand: (hand: 'paint' | 'move' | null) => void
  setMirror: (mirror: boolean) => void
  setLive: (live: boolean) => void
  setSavedId: (savedId: string | null) => void
}

export const useTurfEditor = create<TurfEditorState>((set) => ({
  open: false,
  hand: null,
  mirror: true,
  live: false,
  savedId: null,
  setOpen: (open) => set({ open, hand: null, live: false, savedId: null }),
  setHand: (hand) => set({ hand }),
  setMirror: (mirror) => set({ mirror }),
  setLive: (live) => set({ live }),
  setSavedId: (savedId) => set({ savedId }),
}))
