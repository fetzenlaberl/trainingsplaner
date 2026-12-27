import { describe, expect, it } from 'vitest'
import { compareUnits, sessionFromUnit, sessionText, unitFromSessionKeep } from './homeUnitCompare'
import type { TrainingSession } from '../sessions/session'

const session = (p: Partial<TrainingSession>): TrainingSession => ({
  id: 's1', title: 'A + Kraft · W1', date: '2026-12-28', startTime: '', kind: 'other', team: '', goal: 'Ausdauer', notes: 'locker laufen', blocks: [], createdAt: 0, updatedAt: 0, ...p,
})
const program = (units: { id: string; date: string; title: string; content: string; sessionId?: string }[]) => ({ from: '2026-12-28', to: '2027-01-03', units })

describe('compareUnits', () => {
  it('knows linked units that are the same or differ', () => {
    const s = session({})
    const same = compareUnits(program([{ id: 'u', date: s.date, title: s.title, content: sessionText(s), sessionId: 's1' }]), [s])
    expect(same.rows[0].state).toBe('same')
    const diff = compareUnits(program([{ id: 'u', date: '2026-12-29', title: s.title, content: 'x', sessionId: 's1' }]), [s])
    expect(diff.rows[0]).toMatchObject({ state: 'differs', diff: ['date', 'content'] })
  })
  it('finds gone sessions, matches and gaps', () => {
    const s = session({})
    const r = compareUnits(
      program([
        { id: 'a', date: '2026-12-30', title: 'B', content: '', sessionId: 'weg' },
        { id: 'b', date: s.date, title: ' a + kraft · w1 ', content: '' },
        { id: 'c', date: '2027-01-02', title: 'DP1', content: '' },
      ]),
      [s, session({ id: 's2', title: 'Heimprogramm DP1', date: '2027-01-01' }), session({ id: 's3', title: 'Training', kind: 'training', date: '2026-12-29' })],
    )
    expect(r.rows.map((x) => x.state)).toEqual(['match', 'gone', 'none'])
    expect(r.missing.map((x) => x.id)).toEqual(['s2'])
  })
  it('round-trips text between unit and session', () => {
    const s = session({})
    const u = unitFromSessionKeep({ id: 'u', date: '', title: '', content: '' }, s)
    expect(sessionFromUnit(s, u, 5)).toMatchObject({ goal: 'Ausdauer', notes: 'locker laufen', updatedAt: 5 })
    const back = sessionFromUnit(s, { ...u, title: 'B', content: 'Nur Ziel' }, 6)
    expect(back).toMatchObject({ title: 'B', goal: 'Nur Ziel', notes: '' })
  })
})
