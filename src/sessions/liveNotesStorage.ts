// Notes of the running trainings, remembered on this device per session. Kept apart from the
// clock, so starting another session or changing the blocks never loses a note.
import { notesFromData, type LiveNote } from './liveNotes'

const STORAGE_KEY = 'trainingsplaner.liveNotes'

function all(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function storedNotes(sessionId: string): LiveNote[] {
  return notesFromData(all()[sessionId])
}

/** Stores the notes of a session (none = forgets it); false if the device refused. */
export function saveNotes(sessionId: string, notes: LiveNote[]): boolean {
  const { [sessionId]: _old, ...rest } = all()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.length ? { ...rest, [sessionId]: notes } : rest))
    return true
  } catch {
    return false
  }
}
