import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import { createEntry, duplicateEntry, entryMeta, filterEntries, parseBackup, serializeBackup, withClass } from './library'
import { normalizeClass, suggestClass } from './libraryClasses'

const entryOf = (title: string, description = '') => {
  const drill = { ...emptyDrill(), title, description }
  return createEntry(drill, null, 1000)
}

describe('topics and game ideas', () => {
  it('keeps only known keys, once, in catalogue order', () => {
    expect(normalizeClass('themes', ['shooting', 'xyz', 'passing', 'passing', 7])).toEqual(['passing', 'shooting'])
    expect(normalizeClass('ideas', 'buildUp')).toEqual([])
  })

  it('sets and clears them, leaving empty values out, and keeps them when duplicating', () => {
    const e = withClass(entryOf('Rondo'), 'themes', ['rondo'], 2000)
    expect(e.themes).toEqual(['rondo'])
    expect(e.updatedAt).toBe(2000)
    expect('themes' in withClass(e, 'themes', [], 3000)).toBe(false)
    expect(duplicateEntry(withClass(e, 'ideas', ['pressing'], 3), 4).ideas).toEqual(['pressing'])
  })

  it('old entries without them stay valid', () => {
    expect(entryMeta({ tags: ['U15'] })).toEqual({ tags: ['U15'] })
    expect(entryMeta({ themes: ['bogus'], ideas: [] })).toEqual({})
  })

  it('filters by topic and game idea', () => {
    const a = withClass(withClass(entryOf('A'), 'themes', ['passing'], 1), 'ideas', ['buildUp'], 1)
    const b = withClass(entryOf('B'), 'themes', ['passing', 'shooting'], 1)
    const c = entryOf('C')
    const all = [a, b, c]
    expect(filterEntries(all, '', null, { theme: 'passing' }).map((e) => e.drill.title)).toEqual(['A', 'B'])
    expect(filterEntries(all, '', null, { theme: 'passing', idea: 'buildUp' }).map((e) => e.drill.title)).toEqual(['A'])
    expect(filterEntries(all, '', null, { idea: 'pressing' })).toEqual([])
  })

  it('suggests options from title and description', () => {
    const drill = { ...emptyDrill(), title: 'Spielaufbau gegen Pressing', description: 'Dann Torschuss.' }
    expect(suggestClass('ideas', drill)).toEqual(expect.arrayContaining(['buildUp', 'pressing']))
    expect(suggestClass('themes', drill)).toContain('shooting')
  })

  it('travels through the backup', () => {
    const e = withClass(withClass(entryOf('A'), 'themes', ['rondo'], 1), 'ideas', ['pressing'], 1)
    const text = serializeBackup({ entries: [e], sessions: [], teams: [], days: [] })
    const back = parseBackup(text).entries[0]
    expect(back.themes).toEqual(['rondo'])
    expect(back.ideas).toEqual(['pressing'])
  })
})
