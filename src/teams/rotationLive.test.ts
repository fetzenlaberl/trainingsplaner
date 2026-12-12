import { describe, expect, it } from 'vitest'
import type { Match, MatchPlayer } from './match'
import { matchPlayerStats } from './matchStats'
import { doChange, dueText, markHandled, nextChange, playedMinutes } from './rotationLive'

const MIN = 60_000

function player(id: string, role: 'starter' | 'bench'): MatchPlayer {
  return { playerId: id, name: id.toUpperCase(), number: id.slice(1), role }
}

function match(extra: Partial<Match> = {}): Match {
  const players = [player('p1', 'starter'), player('p2', 'starter'), player('p3', 'bench'), player('p4', 'bench')]
  return {
    id: 'm1',
    teamId: 't1',
    date: '2026-12-09',
    time: '',
    competition: '',
    opponent: 'Gegner',
    venue: 'home',
    goalsFor: null,
    goalsAgainst: null,
    halfFor: null,
    halfAgainst: null,
    players,
    events: [],
    notes: '',
    durationMin: 40,
    // 2 on the pitch, changes every 10 minutes: p1+p2, p3+p4, p1+p2, p3+p4
    rotation: {
      onField: 2,
      everyMin: 10,
      keeperId: null,
      periods: [
        { start: 0, end: 10, ids: ['p1', 'p2'] },
        { start: 10, end: 20, ids: ['p3', 'p4'] },
        { start: 20, end: 30, ids: ['p1', 'p2'] },
        { start: 30, end: 40, ids: ['p3', 'p4'] },
      ],
    },
    createdAt: 1,
    updatedAt: 1,
    ...extra,
  }
}

describe('substitution plan in the live match', () => {
  it('counts the played minutes, stoppage time stays at the end of the half', () => {
    expect(playedMinutes(match(), 0)).toBe(0)
    expect(playedMinutes(match({ live: { phase: 'first', kickoffAt: 0 } }), 7.5 * MIN)).toBe(7.5)
    expect(playedMinutes(match({ live: { phase: 'first', kickoffAt: 0 } }), 23 * MIN)).toBe(20)
    expect(playedMinutes(match({ live: { phase: 'second', kickoffAt: 0 } }), 5 * MIN)).toBe(25)
  })

  it('shows the next change with the players to swap and when it is due', () => {
    const m = match({ live: { phase: 'first', kickoffAt: 0 } })
    const next = nextChange(m, 7 * MIN)!
    expect(next.change.minute).toBe(10)
    expect(next.on.map((p) => p.playerId)).toEqual(['p3', 'p4'])
    expect(next.off.map((p) => p.playerId)).toEqual(['p1', 'p2'])
    expect(dueText(next)).toBe('in 3 Min.')
    expect(dueText(nextChange(m, 10.2 * MIN)!)).toBe('jetzt')
    // Snoozed by two minutes.
    expect(dueText(nextChange(m, 10.2 * MIN, { 10: 12 })!)).toBe('in 2 Min.')
  })

  it('turns the change into substitutions and goes on with the next one', () => {
    let m = match({ live: { phase: 'first', kickoffAt: 0 } })
    m = { ...m, ...doChange(m, nextChange(m, 10 * MIN)!, '11') }
    expect(m.events.map((e) => [e.kind, e.minute, e.playerId, e.otherId])).toEqual([
      ['sub', '11', 'p1', 'p3'],
      ['sub', '11', 'p2', 'p4'],
    ])
    expect(m.rotation?.handled).toEqual([10])
    // The half-time change is due in the break, not during stoppage time.
    const atHalf = nextChange(m, 21 * MIN)!
    expect(atHalf.atHalfTime).toBe(true)
    expect(dueText(atHalf)).toBe('zur Halbzeit')
    expect(dueText(nextChange({ ...m, live: { phase: 'halftime', kickoffAt: null } }, 21 * MIN)!)).toBe('jetzt')
    // Skipping leaves the pitch as it is.
    const skipped = { ...m, ...markHandled(m, 20) }
    expect(nextChange(skipped, 21 * MIN)!.change.minute).toBe(30)
    // The substitutions feed the playing minutes.
    const stats = matchPlayerStats({ ...m, events: m.events.map((e) => ({ ...e, minute: '10' })) })
    expect(stats.find((s) => s.playerId === 'p1')?.minutes).toBe(10)
    expect(stats.find((s) => s.playerId === 'p3')?.minutes).toBe(30)
  })

  it('follows the real pitch: a player sent off is not brought back', () => {
    const m = match({
      live: { phase: 'first', kickoffAt: 0 },
      events: [{ id: 'r', minute: '5', kind: 'red', playerId: 'p2', otherId: null }],
    })
    const next = nextChange(m, 9 * MIN)!
    expect(next.off.map((p) => p.playerId)).toEqual(['p1'])
    expect(next.on.map((p) => p.playerId)).toEqual(['p3', 'p4'])
    expect(nextChange(match({ rotation: undefined }), 0)).toBeNull()
  })
})
