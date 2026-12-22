import { describe, expect, it } from 'vitest'
import { openTips, whenText } from './tipReminder'

const m = (id: string, date: string, time: string, result = false) => ({ id, home: 'a', away: 'b', date, time, result: result ? { home: 1, away: 0 } : null })
const game = {
  days: [{ id: 'd1', name: 'R1', matches: [m('1', '2026-12-20', '15:00'), m('2', '2026-12-22', '20:00'), m('3', '2026-12-21', '18:00'), m('4', '2026-12-19', '15:00', true)] }],
  tips: { '2': { p: { home: 1, away: 1 } } } as Record<string, Record<string, { home: number; away: number }>>,
}

describe('openTips', () => {
  it('lists open matches without own tip, soonest first', () => {
    const r = openTips(game, 'p', '2026-12-20T10:00')
    expect(r.matches.map((x) => x.id)).toEqual(['1', '3'])
    expect(r.next?.id).toBe('1')
  })
  it('skips started matches', () => {
    expect(openTips(game, 'p', '2026-12-20T16:00').matches.map((x) => x.id)).toEqual(['3'])
  })
  it('counts everything for a player without tips', () => {
    expect(openTips(game, 'q', '2026-12-20T10:00').matches).toHaveLength(3)
  })
})

describe('whenText', () => {
  it('says heute and morgen', () => {
    expect(whenText({ date: '2026-12-20', time: '15:00' }, '2026-12-20')).toBe('heute 15:00')
    expect(whenText({ date: '2026-12-21', time: '' }, '2026-12-20')).toBe('morgen')
    expect(whenText({ date: '2027-01-01', time: '18:00' }, '2026-12-31')).toBe('morgen 18:00')
  })
})
