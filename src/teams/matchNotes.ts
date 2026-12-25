// "📝 Notiz" in the live match: the notes of the training (`src/sessions/liveNotes.ts`) with the
// minute instead of the block, and where they go after the final whistle.

import { notesToProfiles, type LiveNote } from '../sessions/liveNotes'
import { liveMinute, livePhase } from './liveMatch'
import { MAX_MATCH_NOTES, type Match } from './match'
import type { Team, TeamPlayer } from './team'

/** What a note is labelled with: "23. Min.", "Halbzeit" … */
export function matchNoteLabel(match: Pick<Match, 'live' | 'durationMin'>, now: number): string {
  switch (livePhase(match)) {
    case 'before':
      return 'Vor dem Spiel'
    case 'halftime':
      return 'Halbzeit'
    case 'ended':
      return 'Nach dem Spiel'
    default:
      return `${liveMinute(match, now)}. Min.`
  }
}

/** The report's notes with the live notes below, one line each; null when they do not fit. */
export function withLiveNotes(existing: string, notes: LiveNote[]): string | null {
  const lines = notes.map((n) => `${n.block}: ${n.text.replace(/\s*\n\s*/g, ' ')}`).join('\n')
  const text = [existing.trimEnd(), lines].filter(Boolean).join('\n\n')
  return text.length <= MAX_MATCH_NOTES ? text : null
}

/** Notes about players as observations with opponent and minute; `players` null = nothing changed. */
export function matchNotesToProfiles(team: Team, match: Pick<Match, 'opponent' | 'date'>, notes: LiveNote[], today: string, now: number): { players: TeamPlayer[] | null; missed: LiveNote[] } {
  const opponent = match.opponent.trim().slice(0, 60)
  const game = opponent ? `Spiel gegen ${opponent}` : 'Spiel'
  const { changed, missed } = notesToProfiles([team], notes, match.date || today, now, (n) => `${game}, ${n.block}: ${n.text}`)
  return { players: changed[0]?.players ?? null, missed }
}
