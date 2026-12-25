// "📝 Notiz" while a training is running: short notes with time and block. They stay on this
// device until they become one journal entry after the training.

import { MAX_JOURNAL_TITLE } from '../journal/journal'
import { dateText } from '../teams/match'
import type { TrainingSession } from './session'

export interface LiveNote {
  id: string
  /** When it was written (ms) */
  at: number
  /** Title of the block that was on */
  block: string
  text: string
}

export const MAX_NOTE_TEXT = 1000

export function addNote(notes: LiveNote[], text: string, block: string, now: number): LiveNote[] {
  const clean = text.trim().slice(0, MAX_NOTE_TEXT)
  if (!clean) return notes
  const taken = new Set(notes.map((n) => n.id))
  let id = `note-${now}`
  for (let i = 2; taken.has(id); i++) id = `note-${now}-${i}`
  return [...notes, { id, at: now, block, text: clean }]
}

/** Changes the text of a note (time and block stay); an empty text changes nothing. */
export function editNote(notes: LiveNote[], id: string, text: string): LiveNote[] {
  const clean = text.trim().slice(0, MAX_NOTE_TEXT)
  return clean ? notes.map((n) => (n.id === id ? { ...n, text: clean } : n)) : notes
}

/** "18:24" in the time of the device */
export function noteTime(at: number): string {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Title and text of the journal entry: the notes in order, with a heading per block. */
export function notesForJournal(notes: LiveNote[], session: Pick<TrainingSession, 'title' | 'date'>, today: string): { title: string; text: string; tags: string[] } {
  const lines: string[] = []
  let block: string | null = null
  for (const n of [...notes].sort((a, b) => a.at - b.at)) {
    if (n.block !== block) {
      if (block !== null) lines.push('')
      lines.push(`## ${n.block}`)
      block = n.block
    }
    // One list line per note
    lines.push(`- ${noteTime(n.at)} ${n.text.replace(/\s*\n\s*/g, ' ')}`)
  }
  const date = ` – ${dateText(session.date || today)}`
  return { title: `${(session.title.trim() || 'Training').slice(0, MAX_JOURNAL_TITLE - date.length)}${date}`, text: lines.join('\n'), tags: ['Training'] }
}

/** Stored notes; broken ones are left out. */
export function notesFromData(value: unknown): LiveNote[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((x: unknown) => {
    if (typeof x !== 'object' || x === null) return []
    const { id, at, block, text } = x as Record<string, unknown>
    return typeof id === 'string' && typeof at === 'number' && Number.isFinite(at) && typeof block === 'string' && typeof text === 'string' ? [{ id, at, block, text }] : []
  })
}
