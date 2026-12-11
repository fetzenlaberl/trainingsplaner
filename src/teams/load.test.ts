import { describe, expect, it } from 'vitest'
import { dayLoad, lastWeeks, loadEntries, loadTrend, teamWeekLoads, weekStart, weekSums } from './load'
import { createSession, freeBlock } from '../sessions/session'
import { createMatch } from './match'

const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }

describe('training load', () => {
  const session = { ...createSession(1, '2026-12-08'), id: 's1', blocks: [freeBlock('A', 60), freeBlock('B', 30)] }
  const attendance = {
    id: 's1',
    teamId: 't',
    date: '2026-12-08',
    statuses: { a: 'present' as const, b: 'present' as const, c: 'absent' as const },
    rpe: { a: 6, b: 4, c: 9 },
    updatedAt: 1,
  }
  const match = {
    ...createMatch(team, 1),
    date: '2026-12-12',
    durationMin: 60,
    players: [
      { playerId: 'a', name: 'A', number: '1', role: 'starter' as const },
      { playerId: 'b', name: 'B', number: '2', role: 'bench' as const },
    ],
    rpe: { a: 8, b: 5 },
  }

  it('multiplies exertion by minutes for present players and match minutes', () => {
    const entries = loadEntries([attendance], [session], [match])
    expect(entries).toEqual([
      { playerId: 'a', date: '2026-12-08', load: 540, source: 'training' },
      { playerId: 'b', date: '2026-12-08', load: 360, source: 'training' },
      // b sat on the bench (0 minutes) and has no load from the match.
      { playerId: 'a', date: '2026-12-12', load: 480, source: 'match' },
    ])
    // The actual length wins over the planned one.
    expect(loadEntries([{ ...attendance, minutes: 60 }], [session], [])[0].load).toBe(360)
    // Without session and without length nothing is counted.
    expect(loadEntries([attendance], [], [])).toEqual([])
  })

  it('sums per week and averages for the team', () => {
    expect(weekStart('2026-12-12')).toBe('2026-12-07')
    const weeks = lastWeeks('2026-12-12', 3)
    expect(weeks).toEqual(['2026-11-23', '2026-11-30', '2026-12-07'])
    const entries = loadEntries([attendance], [session], [match])
    expect(weekSums(entries, weeks, 'a')).toEqual([0, 0, 1020])
    expect(weekSums(entries, weeks, null)).toEqual([0, 0, 1380])
    expect(teamWeekLoads(entries, weeks)).toEqual([0, 0, 690])
    expect(dayLoad(entries, '2026-12-08')).toBe(450)
    expect(dayLoad(entries, '2026-12-09')).toBe(0)
  })

  it('flags weeks well above or below the 4-week average', () => {
    expect(loadTrend([1000, 1000, 1000, 1000, 1400])).toEqual({ current: 1400, average: 1000, ratio: 1.4, flag: 'high' })
    expect(loadTrend([1000, 1000, 1000, 1000, 700]).flag).toBe('low')
    expect(loadTrend([1000, 1000, 1000, 1000, 1100]).flag).toBe('ok')
    expect(loadTrend([0, 0, 0, 900, 1500]).flag).toBe('unknown')
    expect(loadTrend([]).flag).toBe('unknown')
  })
})

describe('player load table', () => {
  it('builds rows, sorts conspicuous players first and writes CSV', async () => {
    const { playerLoadRows, sortLoadRows, loadCsv } = await import('./load')
    const weeks = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']
    const p = (id: string, number: string, name: string) => ({ id, number, name, position: null, starter: true })
    const entries = [
      ...weeks.slice(0, 4).flatMap((w) => [
        { playerId: 'a', date: w, load: 1000, source: 'training' as const },
        { playerId: 'b', date: w, load: 1000, source: 'training' as const },
      ]),
      { playerId: 'a', date: '2026-12-08', load: 1500, source: 'training' as const },
      { playerId: 'b', date: '2026-12-08', load: 1000, source: 'training' as const },
    ]
    const rows = playerLoadRows([p('b', '2', 'Ben'), p('a', '7', 'Ada'), p('c', '1', 'Cem')], entries, weeks)
    expect(rows[1].weeks).toEqual([1000, 1000, 1000, 1000, 1500])
    expect(rows[1].trend.flag).toBe('high')
    expect(rows[2].trend.flag).toBe('unknown')
    expect(sortLoadRows(rows, 'flag').map((r) => r.player.name)).toEqual(['Ada', 'Ben', 'Cem'])
    expect(sortLoadRows(rows, 'number').map((r) => r.player.name)).toEqual(['Cem', 'Ben', 'Ada'])
    const csv = loadCsv(rows, weeks)
    expect(csv.split('\r\n')[0]).toContain('Woche ab 09.11.2026')
    expect(csv).toContain('7;Ada;1000;1000;1000;1000;1500;1000;1,5;steigt schnell')
  })
})
