import { describe, expect, it } from 'vitest'
import { contentSessions, contentSummary, periodRange, rangeWeeks, sessionTeams, weeklyContent } from './content'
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
