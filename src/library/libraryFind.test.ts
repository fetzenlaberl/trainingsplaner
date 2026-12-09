import { describe, expect, it } from 'vitest'
import { emptyDrill } from '../model/serialize'
import type { Drill, Item, ItemType } from '../model/types'
import { createSession, drillBlock, freeBlock } from '../sessions/session'
import { createEntry, filterEntries, withRating, type LibraryEntry } from './library'
import {
  drillSearchText,
  drillUsage,
  fieldSizeClass,
  matchesMaterial,
  matchesUsage,
  sortLibrary,
  usageText,
} from './libraryFind'

function item(type: ItemType, i: number, label = ''): Item {
  return { id: `${type}-${i}`, type, x: i, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#ffffff', label, name: '', highlight: false }
}

function drill(types: ItemType[], extra: Partial<Drill> = {}): Drill {
  const base = emptyDrill()
  return { ...base, ...extra, scenes: [{ ...base.scenes[0], items: types.map((t, i) => item(t, i)) }] }
}

function entry(id: string, d: Drill, updatedAt = 1): LibraryEntry {
  return { ...createEntry(d, null, updatedAt), id }
}

describe('library search', () => {
  it('looks at captions, texts, speech bubbles and zone labels', () => {
    const base = emptyDrill()
    const d: Drill = {
      ...base,
      title: 'Rondo',
      scenes: [
        {
          ...base.scenes[0],
          caption: 'Ballgewinn im Zentrum',
          items: [item('text', 1, 'Gegenpressing'), item('textbox', 2, 'Schnell umschalten'), item('player', 3, '7')],
          zones: [{ ...({} as Drill['scenes'][0]['zones'][0]), label: 'Pressingzone' }],
        },
      ],
    }
    const text = drillSearchText(d)
    expect(text).toContain('Ballgewinn')
    expect(text).toContain('Gegenpressing')
    expect(text).toContain('umschalten')
    expect(text).toContain('Pressingzone')
    expect(text).not.toContain(' 7')
    expect(filterEntries([entry('1', d)], 'pressingzone', null)).toHaveLength(1)
  })
})

describe('material and field size', () => {
  it('finds drills with a kind of material and drills without', () => {
    const minigoals = drill(['player', 'ball', 'minigoal'])
    const plain = drill(['player', 'ball', 'bibs'])
    expect(matchesMaterial(minigoals, 'minigoals')).toBe(true)
    expect(matchesMaterial(plain, 'minigoals')).toBe(false)
    expect(matchesMaterial(plain, 'none')).toBe(true)
    expect(matchesMaterial(minigoals, 'none')).toBe(false)
    expect(matchesMaterial(drill(['figureDummy']), 'poles')).toBe(true)
    expect(matchesMaterial(plain, 'unknown')).toBe(true)
    const list = [entry('a', minigoals), entry('b', plain)]
    expect(filterEntries(list, '', null, { material: 'none' }).map((e) => e.id)).toEqual(['b'])
  })

  it('sorts fields into small, medium and big', () => {
    const base = emptyDrill()
    const empty = (length: number, width: number) =>
      fieldSizeClass({ fieldType: 'empty', pitch: { ...base.pitch, area: { length, width } } })
    expect(empty(25, 20)).toBe('small')
    expect(empty(30, 30)).toBe('small')
    expect(empty(45, 20)).toBe('medium')
    expect(empty(70, 50)).toBe('big')
    expect(fieldSizeClass({ fieldType: 'empty', pitch: { ...base.pitch, area: undefined } })).toBe('big')
    expect(fieldSizeClass({ fieldType: 'futsal', pitch: base.pitch })).toBe('medium')
    expect(fieldSizeClass({ fieldType: 'penalty', pitch: base.pitch })).toBe('medium')
    expect(fieldSizeClass({ fieldType: 'half', pitch: base.pitch })).toBe('big')
  })
})

describe('usage in sessions', () => {
  const a = entry('a', drill([]), 30)
  const b = entry('b', drill([]), 20)
  const c = entry('c', drill([]), 10)

  function session(date: string, entries: LibraryEntry[], template = false) {
    const s = createSession(1, date)
    return { ...s, blocks: [...entries.map(drillBlock), freeBlock()], ...(template ? { template: true as const } : {}) }
  }

  const sessions = [
    session('2026-12-01', [a, b, a]),
    session('2026-12-05', [b]),
    session('2026-12-20', [b]),
    session('', [c]),
    session('2026-12-03', [c], true),
  ]
  const usage = drillUsage(sessions, '2026-12-09')

  it('counts each session once, knows the last and the next date and skips templates', () => {
    expect(usage.get('a')).toEqual({ count: 1, last: '2026-12-01', next: null })
    expect(usage.get('b')).toEqual({ count: 3, last: '2026-12-05', next: '2026-12-20' })
    expect(usage.get('c')).toEqual({ count: 1, last: null, next: null })
    expect(usageText(usage.get('b'))).toBe('in 3 Einheiten · zuletzt 05.12.2026 · geplant 20.12.2026')
    expect(usageText(usage.get('c'))).toBe('in 1 Einheit')
    expect(usageText(undefined)).toBeNull()
  })

  it('sorts by change, name, last use and most use', () => {
    const named = [
      { ...a, drill: { ...a.drill, title: 'Übung 10' } },
      { ...b, drill: { ...b.drill, title: 'Übung 2' } },
      { ...c, drill: { ...c.drill, title: 'Abschluss' } },
    ]
    expect(sortLibrary(named, 'changed', usage).map((e) => e.id)).toEqual(['a', 'b', 'c'])
    expect(sortLibrary(named, 'name', usage).map((e) => e.id)).toEqual(['c', 'b', 'a'])
    expect(sortLibrary(named, 'lastUsed', usage).map((e) => e.id)).toEqual(['b', 'a', 'c'])
    expect(sortLibrary(named, 'mostUsed', usage).map((e) => e.id)).toEqual(['b', 'a', 'c'])
  })

  it('sorts by best rating', () => {
    const rated = [a, withRating(b, 5, b.updatedAt), withRating(c, 3, c.updatedAt)]
    expect(sortLibrary(rated, 'rating', usage).map((e) => e.id)).toEqual(['b', 'c', 'a'])
  })

  it('finds drills not used for more than 8 weeks and drills never used', () => {
    const today = '2026-12-09'
    expect(matchesUsage({ count: 2, last: '2026-10-01', next: null }, 'longAgo', today)).toBe(true)
    expect(matchesUsage({ count: 2, last: '2026-10-20', next: null }, 'longAgo', today)).toBe(false)
    expect(matchesUsage({ count: 2, last: '2026-10-01', next: '2026-12-20' }, 'longAgo', today)).toBe(false)
    expect(matchesUsage(undefined, 'longAgo', today)).toBe(false)
    expect(matchesUsage(undefined, 'never', today)).toBe(true)
    expect(matchesUsage({ count: 1, last: null, next: '2026-12-20' }, 'never', today)).toBe(false)
  })
})
