import { describe, expect, it } from 'vitest'
import type { LibraryEntry } from './library'
import { playsFor, extraSetPieceTags, filterSetPieceGroups, groupSetPieces, isSetPiece, missingTemplates, setPieceTemplates, templateTags } from './setPieces'

const entry = (id: string, title: string, tags?: string[]) => ({ id, drill: { title }, tags }) as unknown as LibraryEntry

describe('set-piece library', () => {
  const entries = [
    entry('1', 'Ecke 2: kurz auf 6', ['standard', 'Ecke', 'U15']),
    entry('2', 'Ecke 1: lang', ['Standard', 'Ecke', 'Angriff']),
    entry('3', 'Freistoß Mauer', ['Standard', 'Freistoß', 'Abwehr']),
    entry('4', 'Überzahl', ['Standard']),
    entry('5', 'Rondo', ['Technik']),
  ]

  it('knows set-piece entries by their tag, ignoring case', () => {
    expect(isSetPiece(entries[0])).toBe(true)
    expect(isSetPiece(entries[4])).toBe(false)
    expect(isSetPiece(entry('x', 'a'))).toBe(false)
  })

  it('groups by kind and sorts by title', () => {
    const groups = groupSetPieces(entries)
    expect(groups.map((g) => g.title)).toEqual(['Ecken', 'Freistöße', 'Weitere Standards'])
    expect(groups[0].entries.map((e) => e.id)).toEqual(['2', '1'])
    expect(groups[2].entries.map((e) => e.id)).toEqual(['4'])
  })

  it('filters by an extra tag and lists the extra tags', () => {
    expect(extraSetPieceTags(entries)).toEqual(['U15'])
    expect(filterSetPieceGroups(groupSetPieces(entries), 'u15').flatMap((g) => g.entries.map((e) => e.id))).toEqual(['1'])
  })

  it('offers the templates that are not in the library yet', () => {
    const templates = setPieceTemplates()
    expect(templates.length).toBeGreaterThanOrEqual(9)
    expect(missingTemplates([])).toHaveLength(templates.length)
    const have = [entry('t', templates[0].name, templateTags(templates[0].key))]
    expect(missingTemplates(have)).toHaveLength(templates.length - 1)
    expect(templateTags('cornerAttack')).toEqual(['Standard', 'Ecke', 'Angriff'])
  })

  it('offers the plays that fit an action, attack plays first', () => {
    const list = [entry('a', 'Z Ecke', ['Standard', 'Ecke', 'Abwehr']), entry('b', 'B Ecke', ['Standard', 'Ecke', 'Angriff']), entry('c', 'Frei', ['Standard', 'Freistoß'])]
    expect(playsFor(list, 'corner').map((p) => p.id)).toEqual(['b', 'a'])
    expect(playsFor(list, 'freekick').map((p) => p.id)).toEqual(['c'])
    expect(playsFor(list, 'penalty')).toEqual([])
  })
})
