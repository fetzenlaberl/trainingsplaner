import { describe, expect, it } from 'vitest'
import type { LibraryEntry } from '../library/library'
import { emptyDrill } from '../model/serialize'
import {
  boardBlock,
  clampMinutes,
  createSession,
  DEFAULT_BLOCK_MINUTES,
  drillBlock,
  duplicateSession,
  formatDate,
  freeBlock,
  MAX_BLOCK_MINUTES,
  moveBlock,
  scheduleRows,
  sessionFromData,
  sessionMetaLine,
  sortSessions,
  sessionListGroups,
  totalMinutes,
  type TrainingSession,
} from './session'

const entry: LibraryEntry = {
  id: 'drill-1',
  drill: { ...emptyDrill(), title: 'Rondo 4 gegen 2' },
  thumbnail: null,
  createdAt: 0,
  updatedAt: 0,
}

function withBlocks(minutes: number[], startTime = ''): TrainingSession {
  return {
    ...createSession(0),
    startTime,
    blocks: minutes.map((m, i) => freeBlock(`Block ${i + 1}`, m)),
  }
}

describe('blocks', () => {
  it('creates a drill block referencing the library entry', () => {
    const block = drillBlock(entry)
    expect(block.drillId).toBe('drill-1')
    expect(block.title).toBe('Rondo 4 gegen 2')
    expect(block.durationMin).toBe(DEFAULT_BLOCK_MINUTES)
  })

  it('takes the block duration from the drill info when set', () => {
    const long = { ...entry, drill: { ...entry.drill, info: { ...entry.drill.info, durationMin: 25 } } }
    expect(drillBlock(long).durationMin).toBe(25)
  })

  it('creates a free block without drill', () => {
    expect(freeBlock().drillId).toBeNull()
  })

  it('sums the durations', () => {
    expect(totalMinutes(withBlocks([15, 20, 5]))).toBe(40)
    expect(totalMinutes(withBlocks([]))).toBe(0)
  })

  it('moves blocks up and down and ignores moves past the ends', () => {
    const blocks = withBlocks([1, 2, 3]).blocks
    expect(moveBlock(blocks, 1, -1).map((b) => b.durationMin)).toEqual([2, 1, 3])
    expect(moveBlock(blocks, 1, 1).map((b) => b.durationMin)).toEqual([1, 3, 2])
    expect(moveBlock(blocks, 0, -1)).toBe(blocks)
    expect(moveBlock(blocks, 2, 1)).toBe(blocks)
  })

  it('clamps minutes to a sensible range', () => {
    expect(clampMinutes(0)).toBe(1)
    expect(clampMinutes(12.6)).toBe(13)
    expect(clampMinutes(1000)).toBe(MAX_BLOCK_MINUTES)
    expect(clampMinutes(Number.NaN)).toBe(DEFAULT_BLOCK_MINUTES)
  })
})

describe('scheduleRows', () => {
  it('shows relative minutes without a start time', () => {
    expect(scheduleRows(withBlocks([15, 20])).map((r) => r.time)).toEqual(['0–15 min', '15–35 min'])
  })

  it('shows clock times with a start time', () => {
    expect(scheduleRows(withBlocks([15, 50], '18:00')).map((r) => r.time)).toEqual([
      '18:00–18:15',
      '18:15–19:05',
    ])
  })

  it('wraps around midnight', () => {
    expect(scheduleRows(withBlocks([30], '23:45'))[0].time).toBe('23:45–00:15')
  })

  it('numbers the blocks from 1', () => {
    expect(scheduleRows(withBlocks([5, 5])).map((r) => r.number)).toEqual([1, 2])
  })

  it('ignores an invalid start time', () => {
    expect(scheduleRows(withBlocks([10], '25:99'))[0].time).toBe('0–10 min')
  })
})

describe('sessions', () => {
  it('starts as a training and reads older sessions without kind as training', () => {
    const session = createSession(0)
    expect(session.kind).toBe('training')
    const { kind: _kind, ...old } = { ...session, kind: 'tactics' }
    expect(sessionFromData(JSON.parse(JSON.stringify(old)))?.kind).toBe('training')
    expect(sessionFromData({ ...session, kind: 'party' })).toBeNull()
  })

  it('duplicates with new ids for session and blocks', () => {
    const session = withBlocks([10])
    const copy = duplicateSession(session, 5)
    expect(copy.id).not.toBe(session.id)
    expect(copy.title).toBe(`${session.title} (Kopie)`)
    expect(copy.blocks[0].id).not.toBe(session.blocks[0].id)
    expect(copy.blocks[0].title).toBe(session.blocks[0].title)
  })

  it('sorts by date (newest first), undated last, then by last change', () => {
    const a = { ...createSession(1), id: 'a', date: '2026-11-10' }
    const b = { ...createSession(2), id: 'b', date: '2026-11-20' }
    const c = { ...createSession(3), id: 'c', date: '' }
    const d = { ...createSession(9), id: 'd', date: '2026-11-10' }
    expect(sortSessions([a, b, c, d]).map((s) => s.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('formats dates in German style', () => {
    expect(formatDate('2026-11-20')).toBe('20.11.2026')
    expect(formatDate('')).toBe('')
  })

  it('builds the meta line from date, start time and team', () => {
    const session = { ...createSession(0), date: '2026-11-20', startTime: '18:00', team: 'U13' }
    expect(sessionMetaLine(session)).toBe('20.11.2026 · Beginn 18:00 Uhr · U13')
    expect(sessionMetaLine({ ...createSession(0), team: 'U13' })).toBe('U13')
  })
})

describe('sessionFromData', () => {
  it('accepts a valid session', () => {
    const session = { ...withBlocks([10]), blocks: [drillBlock(entry), freeBlock()] }
    expect(sessionFromData(JSON.parse(JSON.stringify(session)))).toEqual(session)
  })

  it('rejects broken sessions and blocks', () => {
    const session = withBlocks([10])
    expect(sessionFromData({ ...session, title: 5 })).toBeNull()
    expect(sessionFromData({ ...session, blocks: [{ id: 'x' }] })).toBeNull()
    expect(sessionFromData(null)).toBeNull()
  })
})

describe('drawing-board blocks', () => {
  it('keeps the page reference through saving and loading, and ignores broken ones', () => {
    const session = { ...createSession(1), blocks: [boardBlock('nb1', 'p1', 'Heft · Seite 1')] }
    const back = sessionFromData(JSON.parse(JSON.stringify(session)))!
    expect(back.blocks[0]).toMatchObject({ drillId: null, board: { notebookId: 'nb1', pageId: 'p1' }, durationMin: 10 })
    const broken = { ...session, blocks: [{ ...session.blocks[0], board: { notebookId: 3 } }] }
    expect(sessionFromData(broken)!.blocks[0].board).toBeUndefined()
  })

  it('finds the referenced page with its current title', async () => {
    const { findBoardPage, newNotebook } = await import('../board/board')
    const nb = newNotebook('Taktik', 1)
    expect(findBoardPage([nb], { notebookId: nb.id, pageId: nb.pages[0].id })?.title).toBe('Taktik · Seite 1')
    expect(findBoardPage([nb], { notebookId: nb.id, pageId: 'gone' })).toBeNull()
  })
})

describe('block phases', () => {
  it('sums the minutes per phase and keeps the phase when loading', async () => {
    const { createSession, freeBlock, phaseMinutes, sessionFromData } = await import('./session')
    const s = createSession(1)
    s.blocks = [
      { ...freeBlock('Einlaufen', 15), phase: 'warmup' },
      { ...freeBlock('Spielform', 30), phase: 'main' },
      freeBlock(),
      { ...freeBlock('Frei', 10), phase: undefined },
    ]
    expect(phaseMinutes(s).map((p) => [p.name, p.minutes])).toEqual([
      ['Aufwärmen', 15],
      ['Hauptteil', 30],
      ['Pause', 5],
      ['ohne Phase', 10],
    ])
    const loaded = sessionFromData(JSON.parse(JSON.stringify({ ...s, blocks: [...s.blocks, { ...freeBlock(), phase: 'nonsense' }] })))!
    expect(loaded.blocks.map((b) => b.phase)).toEqual(['warmup', 'main', 'break', undefined, undefined])
  })
})

describe('planning faster', () => {
  it('repeats dates weekly or every two weeks up to the end date', async () => {
    const { repeatDates } = await import('./session')
    expect(repeatDates('2026-12-08', '2026-12-29', 7)).toEqual(['2026-12-15', '2026-12-22', '2026-12-29'])
    expect(repeatDates('2026-12-08', '2027-01-04', 14)).toEqual(['2026-12-22'])
    expect(repeatDates('2026-12-08', '2026-12-08', 7)).toEqual([])
    expect(repeatDates('', '2026-12-29', 7)).toEqual([])
    expect(repeatDates('2026-01-01', '2030-01-01', 7)).toHaveLength(52)
  })

  it('copies a week onto the same weekdays, leaving templates out', async () => {
    const { copyWeek, createSession, freeBlock } = await import('./session')
    const tue = { ...createSession(1, '2026-12-08'), title: 'Di', blocks: [freeBlock()] }
    const sun = { ...createSession(1, '2026-12-13'), title: 'So' }
    const other = { ...createSession(1, '2026-12-14'), title: 'Nächste' }
    const tpl = { ...createSession(1, '2026-12-09'), template: true as const }
    const copies = copyWeek([tue, sun, other, tpl], '2026-12-07', '2027-01-04', 9)
    expect(copies.map((c) => [c.title, c.date])).toEqual([
      ['Di', '2027-01-05'],
      ['So', '2027-01-10'],
    ])
    expect(copies[0].id).not.toBe(tue.id)
    expect(copies[0].blocks[0].id).not.toBe(tue.blocks[0].id)
  })

  it('makes templates and sessions from them', async () => {
    const { createSession, sessionFromData, sessionFromTemplate, templateFromSession } = await import('./session')
    const s = { ...createSession(1, '2026-12-08'), title: 'Dienstag' }
    const t = templateFromSession(s, 'Standard-Dienstag', 5)
    expect(t).toMatchObject({ title: 'Standard-Dienstag', date: '', template: true })
    expect(sessionFromData(JSON.parse(JSON.stringify(t)))?.template).toBe(true)
    const n = sessionFromTemplate(t, '2026-12-15', 6)
    expect(n).toMatchObject({ title: 'Standard-Dienstag', date: '2026-12-15' })
    expect(n.template).toBeUndefined()
  })
})

describe('session list from today on', () => {
  it('puts today and the next sessions first, then the past ones, then the undated ones', () => {
    const s = (id: string, date: string, updatedAt = 1) => ({ id, date, updatedAt })
    const list = [s('past1', '2026-12-01'), s('today', '2026-12-11'), s('next2', '2026-12-20'), s('none', '', 5), s('next1', '2026-12-13'), s('past2', '2026-12-10'), s('none2', '', 9)]
    const g = sessionListGroups(list, '2026-12-11')
    expect(g.upcoming.map((x) => x.id)).toEqual(['today', 'next1', 'next2'])
    expect(g.past.map((x) => x.id)).toEqual(['past2', 'past1'])
    expect(g.undated.map((x) => x.id)).toEqual(['none2', 'none'])
  })
})
