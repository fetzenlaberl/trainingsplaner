import { newNotebook, templateFromPage } from '../board/board'
import { describe, expect, it } from 'vitest'
import { createJournalEntry } from '../journal/journal'
import { DrillFileError, emptyDrill } from '../model/serialize'
import type { Category, Drill } from '../model/types'
import {
  allTags,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  createEntry,
  duplicateEntry,
  filterEntries,
  normalizeTags,
  parseBackup,
  planImport,
  serializeBackup,
  sortEntries,
  updateEntry,
  withFavorite,
  withNotes,
  withFeedback,
  withRating,
  withTags,
  type LibraryEntry,
} from './library'
import { createSession, freeBlock } from '../sessions/session'
import { createTipGame } from '../tipgame/tipGame'
import { createScout } from '../scouting/scout'

function drill(title: string, category: Category | null = null, description = ''): Drill {
  return { ...emptyDrill(), title, category, description }
}

function entry(id: string, d: Drill, updatedAt: number): LibraryEntry {
  return { id, drill: d, thumbnail: null, createdAt: 1, updatedAt }
}

describe('entries', () => {
  it('creates an entry with id and timestamps', () => {
    const e = createEntry(drill('Rondo'), 'data:image/jpeg;base64,xx', 1000)
    expect(e.id).toMatch(/^drill-/)
    expect([e.createdAt, e.updatedAt]).toEqual([1000, 1000])
  })

  it('updates the drill but keeps id and creation time', () => {
    const e = createEntry(drill('Rondo'), null, 1000)
    const updated = updateEntry(e, drill('Rondo 2'), null, 2000)
    expect(updated.id).toBe(e.id)
    expect(updated.createdAt).toBe(1000)
    expect(updated.updatedAt).toBe(2000)
    expect(updated.drill.title).toBe('Rondo 2')
  })

  it('duplicates with a new id and "(Kopie)" in the title', () => {
    const e = createEntry(drill('Rondo'), null, 1000)
    const copy = duplicateEntry(e, 3000)
    expect(copy.id).not.toBe(e.id)
    expect(copy.drill.title).toBe('Rondo (Kopie)')
    expect(copy.createdAt).toBe(3000)
  })

  it('sorts newest first', () => {
    const sorted = sortEntries([entry('a', drill('A'), 1), entry('b', drill('B'), 3), entry('c', drill('C'), 2)])
    expect(sorted.map((e) => e.id)).toEqual(['b', 'c', 'a'])
  })
})

describe('filterEntries', () => {
  const entries = [
    entry('1', drill('Rondo 4 gegen 2', 'warmup'), 1),
    entry('2', drill('Torschuss nach Flanke', 'shooting', 'Abschluss mit Kopfball'), 2),
    entry('3', drill('Überzahlspiel', 'tactics'), 3),
  ]

  it('returns everything without filters', () => {
    expect(filterEntries(entries, '', null)).toHaveLength(3)
  })

  it('searches title and description, ignoring case', () => {
    expect(filterEntries(entries, 'rondo', null).map((e) => e.id)).toEqual(['1'])
    expect(filterEntries(entries, 'KOPFBALL', null).map((e) => e.id)).toEqual(['2'])
  })

  it('handles umlauts', () => {
    expect(filterEntries(entries, 'überzahl', null).map((e) => e.id)).toEqual(['3'])
  })

  it('filters by library area', () => {
    const list = [entry('a', { ...drill('A'), area: 'drill' }, 1), entry('b', { ...drill('B'), area: 'tactic' }, 1)]
    expect(filterEntries(list, '', null, { area: 'tactic' }).map((e) => e.id)).toEqual(['b'])
    expect(filterEntries(list, '', null, { area: null })).toHaveLength(2)
  })

  it('filters by age group and number of players', () => {
    const withInfo = (id: string, players: number | null, ageGroup: 'U11' | 'U13' | null) =>
      entry(id, { ...drill(id), info: { players, durationMin: null, fieldSize: '', ageGroup } }, 1)
    const list = [withInfo('a', 8, 'U11'), withInfo('b', 12, 'U13'), withInfo('c', null, null)]
    expect(filterEntries(list, '', null, { ageGroup: 'U13' }).map((e) => e.id)).toEqual(['b'])
    expect(filterEntries(list, '', null, { players: '7to10' }).map((e) => e.id)).toEqual(['a'])
    expect(filterEntries(list, '', null, { ageGroup: 'U11', players: '11to14' })).toEqual([])
  })

  it('filters by category and combines with search', () => {
    expect(filterEntries(entries, '', 'shooting').map((e) => e.id)).toEqual(['2'])
    expect(filterEntries(entries, 'rondo', 'shooting')).toEqual([])
  })
})

describe('backup', () => {
  const entries = [
    { ...entry('a', drill('Rondo', 'warmup', 'Zwei Kontakte'), 5), thumbnail: 'data:image/jpeg;base64,abc' },
    entry('b', drill('Abschlussspiel', 'cooldown'), 6),
  ]

  it('round-trips the library', () => {
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [] }))).toEqual({ entries, sessions: [], teams: [], days: [], matches: [], journal: [], designs: [], notebooks: [], pageTemplates: [], weeks: [], attendance: [], homePrograms: [], series: [], tipGames: [], scouts: [], tipLeagues: [], schocken: [], turfs: [] })
  })

  it('round-trips notebooks of the drawing board and rejects broken ones', () => {
    const nb = newNotebook('Taktik', 3)
    nb.pages[0].strokes = [{ id: 's', tool: 'marker', color: '#facc15', width: 24, points: [1, 2, 1, 30, 40, 0.5] }]
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], notebooks: [nb] })).notebooks).toEqual([nb])
    const tg = { ...createTipGame('tg1', 5, '2026/27'), players: [{ id: 'p', name: 'Pia' }] }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], tipGames: [tg] })).tipGames).toEqual([tg])
    const sc = { ...createScout('sc1', 5), name: 'Anton', positions: ['ST' as const], ratings: { passing: 4 } }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], scouts: [sc] })).scouts).toEqual([sc])
    const tl = { id: 'tl1', name: 'Testliga', country: 'Österreich', international: false, teams: [{ name: 'SV Alpha', short: 'SVA', color: '#ff0000' }], createdAt: 1, updatedAt: 2 }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], tipLeagues: [tl] })).tipLeagues).toEqual([tl])
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.notebooks = [{ id: 'x' }]
    expect(() => parseBackup(JSON.stringify(data))).toThrow()
  })

  it('round-trips own page templates and rejects broken ones', () => {
    const t = templateFromPage(newNotebook('X', 1).pages[0], 'Taktikblatt', 4)
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], pageTemplates: [t] })).pageTemplates).toEqual([t])
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.pageTemplates = [{ id: 'x' }]
    expect(() => parseBackup(JSON.stringify(data))).toThrow()
  })

  it('round-trips week foci of the season planning and rejects broken ones', () => {
    const w = { id: '2026-12-14', theme: 'Pressing', load: 'high' as const, notes: 'Vor dem Derby', updatedAt: 5 }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], weeks: [w] })).weeks).toEqual([w])
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.weeks = [{ id: 'Montag' }]
    expect(() => parseBackup(JSON.stringify(data))).toThrow()
  })

  it('round-trips training attendance and rejects broken entries', () => {
    const a = { id: 's1', teamId: 't', date: '2026-12-08', statuses: { p1: 'present' as const, p2: 'injured' as const }, updatedAt: 3 }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days: [], attendance: [a] })).attendance).toEqual([a])
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.attendance = [{ id: 's1' }]
    expect(() => parseBackup(JSON.stringify(data))).toThrow()
  })

  it('round-trips training sessions', () => {
    const session = { ...createSession(7, '2026-11-20'), blocks: [freeBlock('Trinkpause', 5)] }
    expect(parseBackup(serializeBackup({ entries, sessions: [session], teams: [], days: [] })).sessions).toEqual([session])
  })

  it('round-trips day intensities and reads older backups without them', () => {
    const days = [{ id: '2026-11-19', intensity: 7 }]
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [], days })).days).toEqual(days)
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    delete data.days
    expect(parseBackup(JSON.stringify(data)).days).toEqual([])
  })

  it('round-trips teams and reads older backups without teams', () => {
    const team = { id: 't', name: 'U13', color: '#dc2626', players: [], createdAt: 1, updatedAt: 2 }
    expect(parseBackup(serializeBackup({ entries, sessions: [], teams: [team], days: [] })).teams).toEqual([team])
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    delete data.teams
    expect(parseBackup(JSON.stringify(data)).teams).toEqual([])
  })

  it('reads older backups without sessions', () => {
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    delete data.sessions
    expect(parseBackup(JSON.stringify(data)).sessions).toEqual([])
  })

  it('rejects broken sessions', () => {
    const session = createSession(7)
    const data = JSON.parse(serializeBackup({ entries, sessions: [session], teams: [], days: [] }))
    data.sessions[0].blocks = [{ id: 'x', title: 'ohne Dauer' }]
    expect(() => parseBackup(JSON.stringify(data))).toThrow(/beschädigt/)
  })

  it('writes format and version', () => {
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    expect([data.format, data.version]).toEqual([BACKUP_FORMAT, BACKUP_VERSION])
  })

  it('rejects other files', () => {
    expect(() => parseBackup('kein json')).toThrow(DrillFileError)
    expect(() => parseBackup('{"format":"trainingsplaner-drill"}')).toThrow(/keine Sicherung/)
  })

  it('rejects broken entries and broken drills inside', () => {
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.entries[0].drill.fieldType = 'beach'
    expect(() => parseBackup(JSON.stringify(data))).toThrow(/beschädigt/)
    const data2 = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data2.entries[1].thumbnail = 'javascript:alert(1)'
    expect(() => parseBackup(JSON.stringify(data2))).toThrow(/beschädigt/)
  })

  it('rejects backups from newer versions', () => {
    const data = JSON.parse(serializeBackup({ entries, sessions: [], teams: [], days: [] }))
    data.version = BACKUP_VERSION + 1
    expect(() => parseBackup(JSON.stringify(data))).toThrow(/neueren Version/)
  })
})

describe('planImport', () => {
  it('adds new entries, replaces older ones and skips newer local ones', () => {
    const existing = [entry('old', drill('Alt'), 10), entry('newer', drill('Lokal neuer'), 50)]
    const imported = [
      entry('old', drill('Alt, aktualisiert'), 20),
      entry('newer', drill('Import älter'), 30),
      entry('fresh', drill('Neu'), 5),
    ]
    const { toStore, skipped } = planImport(existing, imported)
    expect(toStore.map((e) => e.id)).toEqual(['old', 'fresh'])
    expect(skipped).toBe(1)
  })
})

describe('backup with journal', () => {
  it('keeps journal entries', () => {
    const journal = [createJournalEntry(5, { title: 'Idee', text: 'Text', tags: ['Idee'] })]
    const back = parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [], journal }))
    expect(back.journal).toEqual(journal)
  })
})

describe('favourites and tags', () => {
  it('cleans tags: trims, collapses spaces, drops doubles and empty ones, cuts long ones', () => {
    expect(normalizeTags(['  U15 ', 'u15', '', 'Vor  bereitung', 7, 'x'.repeat(40)])).toEqual([
      'U15',
      'Vor bereitung',
      'x'.repeat(30),
    ])
    expect(normalizeTags('U15')).toEqual([])
    expect(normalizeTags(Array.from({ length: 30 }, (_, i) => `T${i}`))).toHaveLength(20)
  })

  it('sets and clears the star and tags, leaving empty values out', () => {
    const e = createEntry(drill('Rondo'), null, 1000)
    const starred = withFavorite(e, true, 2000)
    expect(starred.favorite).toBe(true)
    expect(starred.updatedAt).toBe(2000)
    expect('favorite' in withFavorite(starred, false, 3000)).toBe(false)
    const tagged = withTags(e, ['Pressing', ' pressing '], 2000)
    expect(tagged.tags).toEqual(['Pressing'])
    expect('tags' in withTags(tagged, [], 3000)).toBe(false)
  })

  it('keeps tags but not the star when duplicating', () => {
    const e = withTags(withFavorite(createEntry(drill('Rondo'), null, 1), true, 2), ['U15'], 3)
    const copy = duplicateEntry(e, 4)
    expect(copy.favorite).toBeUndefined()
    expect(copy.tags).toEqual(['U15'])
  })

  it('filters by favourites and tag (case ignored) and finds tags in the search', () => {
    const entries = [
      withTags(entry('1', drill('Rondo'), 1), ['U15', 'Aufwärmen'], 1),
      withFavorite(entry('2', drill('Torschuss'), 2), true, 2),
      entry('3', drill('Überzahl'), 3),
    ]
    expect(filterEntries(entries, '', null, { favorites: true }).map((e) => e.id)).toEqual(['2'])
    expect(filterEntries(entries, '', null, { tag: 'u15' }).map((e) => e.id)).toEqual(['1'])
    expect(filterEntries(entries, 'aufwärm', null).map((e) => e.id)).toEqual(['1'])
  })

  it('counts tags across the library, by name', () => {
    const entries = [
      withTags(entry('1', drill('A'), 1), ['U15', 'Pressing'], 1),
      withTags(entry('2', drill('B'), 2), ['pressing'], 2),
    ]
    expect(allTags(entries)).toEqual([
      { tag: 'Pressing', count: 2 },
      { tag: 'U15', count: 1 },
    ])
  })

  it('keeps star and tags in the backup and drops broken values', () => {
    const e = withTags(withFavorite(entry('1', drill('A'), 1), true, 5), ['U15'], 5)
    expect(parseBackup(serializeBackup({ entries: [e], sessions: [], teams: [], days: [] })).entries[0]).toEqual(e)
    const data = JSON.parse(serializeBackup({ entries: [e], sessions: [], teams: [], days: [] }))
    data.entries[0].favorite = 'ja'
    data.entries[0].tags = 'U15'
    const loaded = parseBackup(JSON.stringify(data)).entries[0]
    expect(loaded.favorite).toBeUndefined()
    expect(loaded.tags).toBeUndefined()
  })
})

describe('rating and notes', () => {
  it('sets and clears rating and notes, ignoring invalid values', () => {
    const e = createEntry(drill('Rondo'), null, 1)
    expect(withRating(e, 4, 2).rating).toBe(4)
    expect('rating' in withRating(withRating(e, 4, 2), null, 3)).toBe(false)
    expect('rating' in withRating(e, 7, 2)).toBe(false)
    expect('rating' in withRating(e, 2.5, 2)).toBe(false)
    expect(withNotes(e, 'Feld zu klein', 2).notes).toBe('Feld zu klein')
    expect('notes' in withNotes(e, '   ', 2)).toBe(false)
    expect(withNotes(e, 'x'.repeat(3000), 2).notes).toHaveLength(2000)
  })

  it('puts feedback after a session on top of the notes with the date', () => {
    const e = withRating(withNotes(createEntry(drill('Rondo'), null, 1), 'Alt', 1), 3, 1)
    const f = withFeedback(e, 5, '  zu   eng ', '11.12.2026', 9)
    expect(f).toMatchObject({ rating: 5, notes: '11.12.2026: zu eng\nAlt', updatedAt: 9 })
    expect(withFeedback(e, null, '', '11.12.2026', 9)).toBe(e)
    expect(withFeedback(createEntry(drill('X'), null, 1), null, 'gut', '', 9).notes).toBe('gut')
    expect(withFeedback(e, 4, '', '11.12.2026', 9)).toMatchObject({ rating: 4, notes: 'Alt' })
  })

  it('filters by rating and finds notes in the search', () => {
    const entries = [
      withRating(entry('1', drill('A'), 1), 5, 1),
      withNotes(withRating(entry('2', drill('B'), 2), 3, 2), 'Feld war zu klein', 2),
      entry('3', drill('C'), 3),
    ]
    expect(filterEntries(entries, '', null, { rating: 4 }).map((e) => e.id)).toEqual(['1'])
    expect(filterEntries(entries, '', null, { rating: 3 }).map((e) => e.id)).toEqual(['1', '2'])
    expect(filterEntries(entries, '', null, { rating: 'unrated' }).map((e) => e.id)).toEqual(['3'])
    expect(filterEntries(entries, 'zu klein', null).map((e) => e.id)).toEqual(['2'])
  })

  it('keeps rating and notes in the backup and drops broken values', () => {
    const e = withNotes(withRating(entry('1', drill('A'), 1), 4, 5), 'Gut', 5)
    expect(parseBackup(serializeBackup({ entries: [e], sessions: [], teams: [], days: [] })).entries[0]).toEqual(e)
    const data = JSON.parse(serializeBackup({ entries: [e], sessions: [], teams: [], days: [] }))
    data.entries[0].rating = 9
    data.entries[0].notes = 42
    const loaded = parseBackup(JSON.stringify(data)).entries[0]
    expect(loaded.rating).toBeUndefined()
    expect(loaded.notes).toBeUndefined()
  })
})
