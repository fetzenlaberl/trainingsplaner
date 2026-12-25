import { describe, expect, it } from 'vitest'
import { parseJournalText } from '../journal/journalFormat'
import { createTeam } from '../teams/team'
import { aboutText, notesToProfiles, addNote, editNote, MAX_NOTE_TEXT, notesForJournal, notesFromData, noteTime } from './liveNotes'

const at = (h: number, m: number) => new Date(2026, 11, 25, h, m).getTime()

describe('live notes', () => {
  it('adds, changes and never stores empty notes', () => {
    let notes = addNote([], '  Feld zu eng ', 'Spielform', at(18, 4))
    expect(notes).toMatchObject([{ block: 'Spielform', text: 'Feld zu eng' }])
    expect(addNote(notes, '  \n ', 'Spielform', at(18, 5))).toBe(notes)
    notes = addNote(notes, 'x'.repeat(MAX_NOTE_TEXT + 5), 'Spielform', at(18, 4))
    expect(notes[1].text).toHaveLength(MAX_NOTE_TEXT)
    expect(notes[1].id).not.toBe(notes[0].id)
    expect(editNote(notes, notes[0].id, ' Feld größer ')[0]).toEqual({ ...notes[0], text: 'Feld größer' })
    expect(editNote(notes, notes[0].id, ' ')).toBe(notes)
  })

  it('writes one journal entry with a heading per block', () => {
    let notes = addNote([], 'Gute Laune', 'Aufwärmen', at(18, 4))
    notes = addNote(notes, 'Regel erklären\nund vormachen', 'Spielform', at(18, 24))
    notes = addNote(notes, 'Max stark', 'Spielform', at(18, 30))
    const entry = notesForJournal(notes, { title: 'Pressing', date: '2026-12-25' }, '2026-12-26')
    expect(entry).toEqual({
      title: 'Pressing – 25.12.2026',
      text: '## Aufwärmen\n- 18:04 Gute Laune\n\n## Spielform\n- 18:24 Regel erklären und vormachen\n- 18:30 Max stark',
      tags: ['Training'],
    })
    expect(parseJournalText(entry.text).map((b) => b.kind)).toEqual(['heading', 'bullet', 'blank', 'heading', 'bullet', 'bullet'])
    expect(notesForJournal(notes, { title: ' ', date: '' }, '2026-12-26').title).toBe('Training – 26.12.2026')
  })

  it('puts notes about players into their profiles, once', () => {
    const player = (id: string, name: string) => ({ id, name, number: '', position: null, starter: false })
    const team = { ...createTeam(1, '#fff'), id: 't', players: [player('a', 'Max'), player('b', 'Ben'), player('c', 'Cem')] }
    const about = { teamId: 't', players: [{ id: 'a', name: 'Max' }, { id: 'b', name: 'Ben' }] }
    const notes = addNote([], 'Stark im Zweikampf', 'Spielform', at(18, 4), about)
    expect(aboutText(notes[0])).toBe('Max, Ben')
    expect(notesFromData(JSON.parse(JSON.stringify(notes)))).toEqual(notes)
    const first = notesToProfiles([team], notes, '2026-12-25', 5)
    expect(first.missed).toEqual([])
    expect(first.changed).toHaveLength(1)
    expect(first.changed[0].updatedAt).toBe(5)
    expect(first.changed[0].players.map((p) => p.profile?.observations?.map((o) => [o.date, o.text]))).toEqual([[['2026-12-25', 'Stark im Zweikampf']], [['2026-12-25', 'Stark im Zweikampf']], undefined])
    const again = notesToProfiles(first.changed, notes, '2026-12-25', 6)
    expect(again.changed[0].players[0].profile?.observations).toHaveLength(1)
    // Without a player any more the note is reported, the others still get it.
    const left = notesToProfiles([{ ...team, players: team.players.slice(1) }], notes, '2026-12-25', 7)
    expect(left.missed).toEqual(notes)
    expect(left.changed[0].players[0].profile?.observations).toHaveLength(1)
    // Changing the note can take the players away again.
    expect(editNote(notes, notes[0].id, 'Alle stark', null)[0].about).toBeUndefined()
  })

  it('reads stored notes and drops broken ones', () => {
    const notes = addNote([], 'a', 'b', at(9, 5))
    expect(noteTime(notes[0].at)).toBe('09:05')
    expect(notesFromData(JSON.parse(JSON.stringify([...notes, null, { id: 1 }])))).toEqual(notes)
    expect(notesFromData({})).toEqual([])
  })
})
