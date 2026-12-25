// "📝 Notiz" while a training is running: short notes with time and block. They stay on this
// device until they become one journal entry after the training. The live match uses them too
// (`src/teams/matchNotes.ts`).

import { MAX_JOURNAL_TITLE } from '../journal/journal'
import { dateText } from '../teams/match'
import { addObservation, emptyProfile } from '../teams/playerProfile'
import { setPlayerProfile, type Team } from '../teams/team'
import type { TrainingSession } from './session'

export interface LiveNote {
  id: string
  /** When it was written (ms) */
  at: number
  /** Title of the block that was on (in a match: the minute) */
  block: string
  text: string
  /** Players the note is about (missing = a general note) */
  about?: NotePlayers
}

export interface NotePlayers {
  teamId: string
  /** With the name, so the note reads without the squad */
  players: { id: string; name: string }[]
}

/** Spread helper: the field only when somebody is chosen. */
const withAbout = (about: NotePlayers | null) => (about && about.players.length > 0 ? { about } : {})

/** Leaves room for opponent and minute within an observation */
export const MAX_NOTE_TEXT = 900

export function addNote(notes: LiveNote[], text: string, block: string, now: number, about: NotePlayers | null = null): LiveNote[] {
  const clean = text.trim().slice(0, MAX_NOTE_TEXT)
  if (!clean) return notes
  const taken = new Set(notes.map((n) => n.id))
  let id = `note-${now}`
  for (let i = 2; taken.has(id); i++) id = `note-${now}-${i}`
  return [...notes, { id, at: now, block, text: clean, ...withAbout(about) }]
}

/** Changes text and players of a note (time and block stay); an empty text changes nothing. */
export function editNote(notes: LiveNote[], id: string, text: string, about: NotePlayers | null = null): LiveNote[] {
  const clean = text.trim().slice(0, MAX_NOTE_TEXT)
  return clean ? notes.map((n) => (n.id === id ? { id: n.id, at: n.at, block: n.block, text: clean, ...withAbout(about) } : n)) : notes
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

/** "Max, Ben" for a note about players, "" for a general one */
export const aboutText = (note: LiveNote) => note.about?.players.map((p) => p.name).join(', ') ?? ''

/**
 * Puts the notes about players into their profiles as observations of that day. `missed`: notes
 * with a player who is no longer in the squad (or whose list is full). Doing it twice adds nothing.
 */
export function notesToProfiles(teams: Team[], notes: LiveNote[], date: string, now: number, textOf = (n: LiveNote) => n.text): { changed: Team[]; missed: LiveNote[] } {
  const byId = new Map(teams.map((t) => [t.id, t]))
  const changed = new Set<string>()
  const missed: LiveNote[] = []
  for (const n of notes) {
    let complete = true
    for (const { id } of n.about?.players ?? []) {
      const team = byId.get(n.about!.teamId)
      const player = team?.players.find((p) => p.id === id)
      const profile = player && addObservation(player.profile ?? emptyProfile(), date, textOf(n), `${n.id}-${id}`)
      if (!team || !profile) {
        complete = false
        continue
      }
      byId.set(team.id, { ...team, players: setPlayerProfile(team.players, id, profile), updatedAt: now })
      changed.add(team.id)
    }
    if (!complete) missed.push(n)
  }
  return { changed: [...changed].map((id) => byId.get(id)!), missed }
}

function aboutFromData(value: unknown): NotePlayers | null {
  if (typeof value !== 'object' || value === null) return null
  const { teamId, players } = value as Record<string, unknown>
  if (typeof teamId !== 'string' || !Array.isArray(players)) return null
  return { teamId, players: players.flatMap((p) => (typeof p?.id === 'string' && typeof p?.name === 'string' ? [{ id: p.id as string, name: p.name as string }] : [])) }
}

/** Stored notes; broken ones are left out. */
export function notesFromData(value: unknown): LiveNote[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((x: unknown) => {
    if (typeof x !== 'object' || x === null) return []
    const { id, at, block, text, about } = x as Record<string, unknown>
    return typeof id === 'string' && typeof at === 'number' && Number.isFinite(at) && typeof block === 'string' && typeof text === 'string' ? [{ id, at, block, text, ...withAbout(aboutFromData(about)) }] : []
  })
}
