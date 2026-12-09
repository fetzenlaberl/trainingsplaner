import { describe, expect, it } from 'vitest'
import { matchFromData, matchScore, type Match, type MatchPlayer } from './match'
import {
  addLiveEvent,
  clockText,
  liveMinute,
  nextPhase,
  pitchLineup,
  removeLiveEvent,
  shiftClock,
} from './liveMatch'

const MIN = 60_000

function player(id: string, role: 'starter' | 'bench'): MatchPlayer {
  return { playerId: id, name: id.toUpperCase(), number: id.slice(1), role }
}

function match(extra: Partial<Match> = {}): Match {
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
    players: [player('p1', 'starter'), player('p2', 'starter'), player('p3', 'bench'), player('p4', 'bench')],
    events: [],
    notes: '',
    createdAt: 1,
    updatedAt: 1,
    ...extra,
  }
}

describe('live clock', () => {
  it('goes from kick-off through half-time to the final whistle', () => {
    let m = match()
    expect(liveMinute(m, 0)).toBe('')
    m = { ...m, ...nextPhase(m, 1000) }
    expect(m.live).toEqual({ phase: 'first', kickoffAt: 1000 })
    expect(liveMinute(m, 1000 + 30_000)).toBe('1')
    expect(liveMinute(m, 1000 + 22 * MIN + 5000)).toBe('23')
    expect(clockText(m, 1000 + 22 * MIN + 14_000)).toBe('22:14')
    expect(liveMinute(m, 1000 + 46 * MIN + 1)).toBe('45+2')
    m = { ...m, ...nextPhase(m, 2000) }
    expect(m.live).toEqual({ phase: 'halftime', kickoffAt: null })
    expect(liveMinute(m, 0)).toBe('45')
    m = { ...m, ...nextPhase(m, 10_000) }
    expect(liveMinute(m, 10_000 + 10)).toBe('46')
    expect(clockText(m, 10_000 + 2 * MIN + 5000)).toBe('47:05')
    expect(liveMinute(m, 10_000 + 47 * MIN)).toBe('90+3')
    m = { ...m, ...nextPhase(m, 20_000) }
    expect(m.live?.phase).toBe('ended')
    expect(liveMinute(m, 0)).toBe('90')
  })

  it('uses whole-minute halves for odd match lengths', () => {
    const m = match({ durationMin: 25, live: { phase: 'second', kickoffAt: 0 } })
    expect(liveMinute(m, 10)).toBe('14')
    expect(liveMinute(m, 12 * MIN + 10)).toBe('25+1')
  })

  it('fills in the half-time score unless it was entered by hand', () => {
    const m = match({ live: { phase: 'first', kickoffAt: 0 } })
    const withGoal = { ...m, ...addLiveEvent(m, 'goal', '10', 'p1').change }
    expect(nextPhase(withGoal, 0)).toMatchObject({ halfFor: 1, halfAgainst: 0 })
    expect(nextPhase({ ...withGoal, halfFor: 2, halfAgainst: 2 }, 0)).not.toHaveProperty('halfFor')
  })

  it('moves the clock by minutes but never into the future', () => {
    const m = match({ live: { phase: 'first', kickoffAt: 10 * MIN } })
    expect(shiftClock(m, 1, 20 * MIN).live?.kickoffAt).toBe(9 * MIN)
    expect(shiftClock(m, -20, 20 * MIN).live?.kickoffAt).toBe(20 * MIN)
    expect(shiftClock(match(), 1, 0)).toEqual({})
  })

  it('keeps a valid clock when loading and drops a broken one', () => {
    const data = JSON.parse(JSON.stringify(match({ live: { phase: 'second', kickoffAt: 5 } })))
    expect(matchFromData(data)?.live).toEqual({ phase: 'second', kickoffAt: 5 })
    expect(matchFromData({ ...data, live: { phase: 'first', kickoffAt: null } })?.live).toBeUndefined()
    expect(matchFromData({ ...data, live: { phase: 'pause' } })?.live).toBeUndefined()
    expect(matchFromData({ ...data, live: { phase: 'halftime', kickoffAt: 7 } })?.live).toEqual({ phase: 'halftime', kickoffAt: null })
  })
})

describe('live events', () => {
  it('knows who is on the pitch after substitutions and sendings-off', () => {
    let m = match()
    m = { ...m, ...addLiveEvent(m, 'sub', '30', 'p1', 'p3').change }
    m = { ...m, ...addLiveEvent(m, 'red', '40', 'p2').change }
    const lineup = pitchLineup(m)
    expect(lineup.onPitch.map((p) => p.playerId)).toEqual(['p3'])
    expect(lineup.bench.map((p) => p.playerId)).toEqual(['p1', 'p4'])
    expect(lineup.sentOff.map((p) => p.playerId)).toEqual(['p2'])
  })

  it('turns a second yellow card into yellow-red', () => {
    let m = match()
    m = { ...m, ...addLiveEvent(m, 'yellow', '10', 'p1').change }
    const second = addLiveEvent(m, 'yellow', '50', 'p1')
    expect(second.event.kind).toBe('yellowRed')
    expect(pitchLineup({ ...m, ...second.change }).sentOff.map((p) => p.playerId)).toEqual(['p1'])
  })

  it('counts goals and takes events back, also with a score entered by hand', () => {
    let m = match()
    const goal = addLiveEvent(m, 'goal', '12', 'p1', 'p2')
    m = { ...m, ...goal.change }
    m = { ...m, ...addLiveEvent(m, 'opponentGoal', '20', null).change }
    expect(matchScore(m)).toEqual({ for: 1, against: 1 })
    m = { ...m, ...removeLiveEvent(m, goal.event.id) }
    expect(matchScore(m)).toEqual({ for: 0, against: 1 })

    let typed = match({ goalsFor: 3, goalsAgainst: 0 })
    const g = addLiveEvent(typed, 'goal', '5', 'p1')
    typed = { ...typed, ...g.change }
    expect([typed.goalsFor, typed.goalsAgainst]).toEqual([4, 0])
    typed = { ...typed, ...removeLiveEvent(typed, g.event.id) }
    expect([typed.goalsFor, typed.goalsAgainst]).toEqual([3, 0])
    expect(removeLiveEvent(typed, 'nope')).toEqual({})
  })
})
