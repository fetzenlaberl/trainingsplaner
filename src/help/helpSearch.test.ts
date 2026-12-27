import { describe, expect, it } from 'vitest'
import { HELP_FAQ } from './helpFaq'
import { HELP_SECTIONS } from './helpSections'
import { searchHelp } from './helpSearch'

describe('searchHelp', () => {
  it('returns nothing for an empty query', () => {
    expect(searchHelp('  ')).toEqual([])
  })

  it('finds topics and FAQ regardless of umlauts', () => {
    expect(searchHelp('sicherung').some((h) => h.kind === 'topic')).toBe(true)
    expect(searchHelp('uebung').length).toBeGreaterThan(0)
    expect(searchHelp('offline').some((h) => h.kind === 'faq')).toBe(true)
  })

  it('needs all words to match', () => {
    expect(searchHelp('schocken zzzxyz')).toEqual([])
  })

  it('ranks title matches first', () => {
    expect(searchHelp('schocken')[0].title.toLowerCase()).toContain('schocken')
  })
})

describe('help content', () => {
  it('has unique ids and no empty topics', () => {
    const ids = HELP_SECTIONS.flatMap((s) => s.topics.map((t) => `${s.id}/${t.id}`))
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of HELP_SECTIONS) for (const t of s.topics) expect((t.text?.length ?? 0) + (t.steps?.length ?? 0)).toBeGreaterThan(0)
    expect(new Set(HELP_FAQ.map((f) => f.id)).size).toBe(HELP_FAQ.length)
  })
})
