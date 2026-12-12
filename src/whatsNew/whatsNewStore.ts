import { create } from 'zustand'
import { LATEST_NOTE_ID, RELEASE_NOTES, unseenNotes, type ReleaseNote } from './releaseNotes'

const STORAGE_KEY = 'trainingsplaner.whatsNewSeen'

function readSeen(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** Someone who worked with the app before: their current drill is stored already. */
function usedBefore(): boolean {
  try {
    return localStorage.getItem('trainingsplaner.currentDrill') !== null
  } catch {
    return false
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEY, LATEST_NOTE_ID)
  } catch {
    // Then the window may come once more; not harmful.
  }
}

interface WhatsNewState {
  /** Notes shown in the window (null = closed) */
  notes: ReleaseNote[] | null
  /** After an update: opens with the new notes; on a first start only remembers the version */
  checkOnStart: () => void
  /** "⋯ → Was ist neu?": all notes */
  showAll: () => void
  hide: () => void
}

export const useWhatsNew = create<WhatsNewState>((set) => ({
  notes: null,
  checkOnStart: () => {
    const unseen = unseenNotes(readSeen(), RELEASE_NOTES, usedBefore())
    markSeen()
    if (unseen.length) set({ notes: unseen })
  },
  showAll: () => {
    markSeen()
    set({ notes: RELEASE_NOTES })
  },
  hide: () => set({ notes: null }),
}))
