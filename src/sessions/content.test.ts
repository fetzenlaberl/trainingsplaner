import { describe, expect, it } from 'vitest'
import {
  contentGaps,
  contentSessions,
  contentSummary,
  lastTrained,
  nextPlannedSession,
  periodRange,
  rangeWeeks,
  sessionTeams,
  staleContent,
  suggestDrills,
  tagMinutes,
  targetFlag,
  targetSum,
  weeklyContent,
  withSuggestedDrill,
} from './content'
import { contentCsv } from './contentExport'
import { drillUsage } from '../library/libraryFind'
import { contentTargetsFromData } from '../teams/team'
import { createSession, freeBlock } from './session'
import { emptyDrill } from '../model/serialize'
import type { LibraryEntry } from '../library/library'
import type { Category } from '../model/types'

function entry(id: string, category: Category | null): LibraryEntry {
  return { id, drill: { ...emptyDrill(), category }, thumbnail: null, createdAt: 1, updatedAt: 1 }
}

const entries = [entry('pass', 'passing'), entry('game', 'game'), entry('plain', null)]

function block(drillId: string | null, minutes: number, phase?: 'warmup' | 'main' | 'cooldown' | 'break') {
  return { ...freeBlock('x', minutes), drillId, phase }
}

describe('training content', () => {
  const a = {
    ...createSession(1, '2026-12-08'),
    id: 'a',
    team: 'U13 ',
    blocks: [block('pass', 20, 'warmup'), block('game', 40, 'main'), block(null, 10, 'break'), block('plain', 15)],
  }
  const b = { ...createSession(1, '2026-12-01'), id: 'b', team: 'U15', blocks: [block('gone', 30, 'main')] }
  const match = { ...a, id: 'm', kind: 'match' as const }
  const template = { ...a, id: 't', template: true as const }
  const undated = { ...a, id: 'u', date: '' }

  it('sums minutes per category and phase, breaks only for the phases', () => {
    const sum = contentSummary([a, b], entries)
    expect(sum.sessions).toBe(2)
    expect(sum.minutes).toBe(105)
    expect(sum.byCategory.passing).toBe(20)
    expect(sum.byCategory.game).toBe(40)
    // drill without category, free block and deleted drill
    expect(sum.byCategory.none).toBe(45)
    expect(sum.byPhase).toEqual([
      { key: 'warmup', minutes: 20 },
      { key: 'main', minutes: 70 },
      { key: 'break', minutes: 10 },
      { key: 'none', minutes: 15 },
    ])
  })

  it('filters by range and team and leaves out matches, templates and undated sessions', () => {
    const all = [a, b, match, template, undated]
    expect(contentSessions(all, { from: '', to: '' }, null).map((s) => s.id)).toEqual(['a', 'b'])
    expect(contentSessions(all, { from: '2026-12-05', to: '2026-12-31' }, null).map((s) => s.id)).toEqual(['a'])
    expect(contentSessions(all, { from: '', to: '' }, 'U13').map((s) => s.id)).toEqual(['a'])
    expect(sessionTeams(all)).toEqual(['U13', 'U15'])
  })

  it('builds whole weeks for the periods', () => {
    // 11.12.2026 is a Friday
    expect(periodRange('4w', '2026-12-11')).toEqual({ from: '2026-11-16', to: '2026-12-13' })
    expect(periodRange('season', '2026-12-11')).toEqual({ from: '2026-07-01', to: '2026-12-13' })
    expect(rangeWeeks({ from: '2026-11-25', to: '2026-12-09' }, '2026-12-11')).toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
    expect(rangeWeeks({ from: '', to: '' }, '2026-12-11', 3)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
    const weekly = weeklyContent([a, b], entries, ['2026-11-30', '2026-12-07'])
    expect(weekly[0].none).toBe(30)
    expect(weekly[1].game).toBe(40)
  })
})

describe('content targets', () => {
  it('flags shares outside the tolerance and finds long untrained categories', () => {
    expect(targetFlag(15, 30)).toBe('low')
    expect(targetFlag(25, 30)).toBe('ok')
    expect(targetFlag(45, 30)).toBe('high')
    expect(targetFlag(45, undefined)).toBeNull()
    expect(targetSum({ game: 30, passing: 20 })).toBe(50)
    const s1 = { ...createSession(1, '2026-11-01'), id: '1', blocks: [block('pass', 20), block('game', 20)] }
    const s2 = { ...createSession(1, '2026-12-08'), id: '2', blocks: [block('game', 20), block('pass', 5, 'break')] }
    const future = { ...createSession(1, '2026-12-20'), id: '3', blocks: [block('pass', 20)] }
    const last = lastTrained([s1, s2, future], entries, '2026-12-11')
    expect(last.passing).toBe('2026-11-01')
    expect(last.game).toBe('2026-12-08')
    expect(last.shooting).toBeNull()
    expect(staleContent({ passing: 20, game: 30, shooting: 10 }, last, '2026-12-11')).toEqual([
      { category: 'shooting', last: null, days: null },
      { category: 'passing', last: '2026-11-01', days: 40 },
    ])
  })
})

describe('team content targets', () => {
  it('keeps whole percentages of known categories only', () => {
    expect(contentTargetsFromData({ game: 30, passing: 0, shooting: 12.5, tactics: 140, foo: 5, warmup: 10 })).toEqual({ game: 30, warmup: 10 })
    expect(contentTargetsFromData({ game: 0 })).toBeNull()
    expect(contentTargetsFromData('x')).toBeNull()
  })
})

describe('gaps, suggestions and tags', () => {
  const lib = [
    { ...entry('g1', 'shooting'), rating: 3 },
    { ...entry('g2', 'shooting'), rating: 5 },
    entry('g3', 'shooting'),
    entry('g4', 'shooting'),
    entry('g5', 'shooting'),
    { ...entry('t1', 'shooting'), drill: { ...entry('t1', 'shooting').drill, area: 'tactic' as const } },
    { ...entry('p1', 'passing'), tags: ['Umschalten', 'U13'] },
  ]
  const past = { ...createSession(1, '2026-11-02'), id: 'p', blocks: [block('g3', 15), block('p1', 20), block('p1', 5, 'break')] }
  const planned = { ...createSession(1, '2026-12-14'), id: 'n', startTime: '18:00', blocks: [block('g5', 15), block(null, 10, 'cooldown')] }
  const earlier = { ...createSession(1, '2026-12-14'), id: 'e', startTime: '09:00', team: 'U15', blocks: [] }

  it('suggests rated, long unused drills that are not planned yet', () => {
    const usage = drillUsage([past, planned], '2026-12-11')
    // g2 (5 stars), g1 (3), then unrated: g4 never used before g3; g5 is planned, t1 is tactics.
    expect(suggestDrills(lib, 'shooting', usage).map((e) => e.id)).toEqual(['g2', 'g1', 'g4'])
    // Drills already in the target session are left out.
    expect(suggestDrills(lib, 'shooting', usage, new Set(['g2'])).map((e) => e.id)).toEqual(['g1', 'g4', 'g3'])
  })

  it('finds the gaps and the next session and adds the drill before the closing part', () => {
    const summary = contentSummary([past], lib)
    const stale = [{ category: 'shooting' as const, last: null, days: null }]
    expect(contentGaps({ shooting: 20, passing: 70, game: 10 }, summary, stale)).toEqual(['shooting', 'passing'])
    expect(contentGaps(null, summary, stale)).toEqual([])
    expect(nextPlannedSession([past, planned, earlier], null, '2026-12-11')?.id).toBe('e')
    expect(nextPlannedSession([past, planned, earlier], 'U15', '2026-12-11')?.id).toBe('e')
    expect(nextPlannedSession([past], null, '2026-12-11')).toBeNull()
    const added = withSuggestedDrill(planned, lib[1], 5)
    expect(added.blocks.map((b) => b.drillId)).toEqual(['g5', 'g2', null])
    expect(added.blocks[1].phase).toBe('main')
    expect(added.updatedAt).toBe(5)
  })

  it('sums minutes per tag without breaks', () => {
    expect(tagMinutes([past], lib)).toEqual([
      { tag: 'U13', minutes: 20 },
      { tag: 'Umschalten', minutes: 20 },
    ])
  })

  it('writes a CSV with categories, targets and tags', () => {
    const csv = contentCsv(contentSummary([past], lib), { passing: 50 }, tagMinutes([past], lib))
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('﻿Kategorie;Minuten;Anteil %;Soll %;Hinweis')
    expect(lines).toContain('Passspiel;20;57,1;50;passt')
    expect(lines).toContain('Torschuss;15;42,9;;')
    expect(lines).toContain('Umschalten;20')
  })
})
