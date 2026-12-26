import { describe, expect, it } from 'vitest'
import { createJournalEntry, journalEntryFromData, mergeJournalEntries, safeWebUrl } from './journal'
import { filterLinks, findDuplicateLink, linksToText, linkTitle, usedCategories } from './links'

describe('safeWebUrl', () => {
  it('adds https and accepts http(s) only', () => {
    expect(safeWebUrl('fussball.at/regeln')).toBe('https://fussball.at/regeln')
    expect(safeWebUrl(' http://example.com ')).toBe('http://example.com/')
    expect(safeWebUrl('javascript:alert(1)')).toBeNull()
    expect(safeWebUrl('ftp://example.com')).toBeNull()
    expect(safeWebUrl('')).toBeNull()
    expect(safeWebUrl('kein link')).toBeNull()
  })
})

describe('link entries', () => {
  const a = createJournalEntry(1, { title: 'Regeln', url: 'https://fifa.com/laws', tags: ['Regeln'], text: 'Spielregeln' })
  const b = createJournalEntry(2, { url: 'https://www.youtube.com/x', tags: ['Videos'] })
  const note = createJournalEntry(3, { title: 'Notiz' })

  it('keeps the url when stored data is read back, drops unsafe ones', () => {
    expect(journalEntryFromData(a)?.url).toBe('https://fifa.com/laws')
    expect(journalEntryFromData({ ...a, url: 'javascript:alert(1)' })?.url).toBeUndefined()
    expect(journalEntryFromData(note)?.url).toBeUndefined()
  })
  it('keeps the url in a merge', () => {
    expect(mergeJournalEntries(a, { ...a, updatedAt: 5, text: 'x' }, 9).url).toBe('https://fifa.com/laws')
  })
  it('lets the newer version decide the category in a merge', () => {
    const cleared = { ...a, updatedAt: 5, tags: [] }
    expect(mergeJournalEntries(a, cleared, 9).tags).toEqual([])
    expect(mergeJournalEntries(a, { ...a, updatedAt: 5, tags: ['Taktik'] }, 9).tags).toEqual(['Taktik'])
  })
  it('finds a duplicate address (www, slash, fragment ignored), not itself or trashed ones', () => {
    expect(findDuplicateLink([a], 'https://www.fifa.com/laws/#x')?.id).toBe(a.id)
    expect(findDuplicateLink([a], 'https://fifa.com/laws', a.id)).toBeNull()
    expect(findDuplicateLink([{ ...a, deletedAt: 1 }], 'https://fifa.com/laws')).toBeNull()
    expect(findDuplicateLink([a], 'https://fifa.com/other')).toBeNull()
  })
  it('filters by search and category and ignores notes and trash', () => {
    const all = [a, b, note, { ...a, id: 'z', deletedAt: 1 }]
    expect(filterLinks(all, '', null).map((e) => e.id)).toEqual([a.id, b.id])
    expect(filterLinks(all, 'youtube', null)).toEqual([b])
    expect(filterLinks(all, '', 'Regeln')).toEqual([a])
    expect(linkTitle(b)).toBe('youtube.com')
  })
  it('lists categories and text', () => {
    expect(usedCategories([{ ...a, tags: ['Eigene'] }])).toContain('Eigene')
    expect(linksToText([a])).toContain('- Regeln: https://fifa.com/laws')
  })
})
