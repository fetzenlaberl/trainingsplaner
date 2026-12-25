import { describe, expect, it } from 'vitest'
import { addNote } from '../sessions/liveNotes'
import { MAX_MATCH_NOTES } from './match'
import { matchNoteLabel, matchNotesToProfiles, withLiveNotes } from './matchNotes'
import { createTeam } from './team'

describe('notes in the live match', () => {
  it('labels a note with the minute or the phase', () => {
    const at = 10_000_000
    expect(matchNoteLabel({ durationMin: 90 }, at)).toBe('Vor dem Spiel')
    expect(matchNoteLabel({ durationMin: 90, live: { phase: 'first', kickoffAt: at - 22.5 * 60_000 } }, at)).toBe('23. Min.')
    expect(matchNoteLabel({ durationMin: 90, live: { phase: 'halftime', kickoffAt: null } }, at)).toBe('Halbzeit')
    expect(matchNoteLabel({ durationMin: 90, live: { phase: 'ended', kickoffAt: null } }, at)).toBe('Nach dem Spiel')
  })

  it('adds them below the notes of the report, never cutting anything off', () => {
    const notes = addNote(addNote([], 'Zu weit weg\nvom Gegner', '23. Min.', 1), 'Besser', 'Halbzeit', 2)
    expect(withLiveNotes('', notes)).toBe('23. Min.: Zu weit weg vom Gegner\nHalbzeit: Besser')
    expect(withLiveNotes('Schon da\n', notes)).toBe('Schon da\n\n23. Min.: Zu weit weg vom Gegner\nHalbzeit: Besser')
    expect(withLiveNotes('x'.repeat(MAX_MATCH_NOTES - 10), notes)).toBeNull()
  })

  it('puts notes about players into the profile with opponent and minute', () => {
    const team = { ...createTeam(1, '#fff'), id: 't', players: [{ id: 'a', name: 'Max', number: '', position: null, starter: true }] }
    const notes = addNote([], 'Stark', '23. Min.', 1, { teamId: 't', players: [{ id: 'a', name: 'Max' }] })
    const done = matchNotesToProfiles(team, { opponent: 'FC Beispiel', date: '2026-12-20' }, notes, '2026-12-25', 5)
    expect(done.missed).toEqual([])
    expect(done.players![0].profile?.observations).toMatchObject([{ date: '2026-12-20', text: 'Spiel gegen FC Beispiel, 23. Min.: Stark' }])
    const gone = matchNotesToProfiles({ ...team, players: [] }, { opponent: '', date: '' }, notes, '2026-12-25', 5)
    expect(gone).toEqual({ players: null, missed: notes })
  })
})
