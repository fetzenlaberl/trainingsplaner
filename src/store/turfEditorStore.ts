import { create } from 'zustand'

// State of the turf editor that the pitch needs to know (not saved).

interface TurfEditorState {
  /** The editor is shown in the "Feld" panel */
  open: boolean
  /** Dragging on the pitch paints the own mowing pattern */
  painting: boolean
  /** Painting does the same on the other half */
  mirror: boolean
  /** A slider or a stroke is being moved: the turf is drawn coarser to keep up */
  live: boolean
  setOpen: (open: boolean) => void
  setPainting: (painting: boolean) => void
  setMirror: (mirror: boolean) => void
  setLive: (live: boolean) => void
}

export const useTurfEditor = create<TurfEditorState>((set) => ({
  open: false,
  painting: false,
  mirror: true,
  live: false,
  setOpen: (open) => set({ open, painting: false, live: false }),
  setPainting: (painting) => set({ painting }),
  setMirror: (mirror) => set({ mirror }),
  setLive: (live) => set({ live }),
}))
