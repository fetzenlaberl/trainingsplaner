import { describe, expect, it } from 'vitest'
import { parseJournalText } from '../journal/journalFormat'
import { addNote, editNote, MAX_NOTE_TEXT, notesForJournal, notesFromData, noteTime } from './liveNotes'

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

  it('reads stored notes and drops broken ones', () => {
    const notes = addNote([], 'a', 'b', at(9, 5))
    expect(noteTime(notes[0].at)).toBe('09:05')
    expect(notesFromData(JSON.parse(JSON.stringify([...notes, null, { id: 1 }])))).toEqual(notes)
    expect(notesFromData({})).toEqual([])
  })
})
