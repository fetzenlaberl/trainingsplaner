import { describe, expect, it } from 'vitest'
import { matchPlayerStats, playedStats, statsLine } from './matchStats'
import type { MatchEvent, MatchPlayer } from './match'

const p = (playerId: string, role: 'starter' | 'bench'): MatchPlayer => ({ playerId, name: playerId.toUpperCase(), number: playerId.slice(1), role })
const e = (kind: MatchEvent['kind'], minute: string, playerId: string | null, otherId: string | null = null): MatchEvent => ({ id: kind + minute, kind, minute, playerId, otherId })
const players = [p('s1', 'starter'), p('s2', 'starter'), p('s3', 'starter'), p('b4', 'bench'), p('b5', 'bench')]
const byId = (list: ReturnType<typeof matchPlayerStats>) => Object.fromEntries(list.map((s) => [s.playerId, s]))

describe('match player stats', () => {
  it('counts minutes with substitutions and a sending-off', () => {
    const stats = byId(
      matchPlayerStats({
        players,
        events: [e('sub', '60', 's2', 'b4'), e('goal', '70', 'b4', 's1'), e('red', '80', 's3'), e('yellow', '30', 's1')],
      }),
    )
    expect(stats.s1).toMatchObject({ minutes: 90, assists: 1, yellow: 1, started: true })
    expect(stats.s2.minutes).toBe(60)
    expect(stats.b4).toMatchObject({ minutes: 30, goals: 1, appeared: true, started: false })
    expect(stats.s3).toMatchObject({ minutes: 80, red: 1 })
    expect(stats.b5).toMatchObject({ minutes: 0, appeared: false })
  })

  it('uses the match length, caps stoppage time and handles unknown minutes', () => {
    const stats = byId(matchPlayerStats({ players, durationMin: 70, events: [e('sub', '70+3', 's1', 'b4'), e('sub', '', 's2', 'b5')] }))
    expect(stats.s1.minutes).toBe(70)
    expect(stats.b4.minutes).toBe(0)
    expect(stats.s2.minutes).toBeNull()
    expect(stats.b5.minutes).toBeNull()
    expect(stats.s3.minutes).toBe(70)
  })

  it('lists players who played and summarises a line', () => {
    const list = matchPlayerStats({ players, events: [e('sub', '45', 's1', 'b4'), e('goal', '50', 'b4'), e('goal', '60', 'b4')] })
    expect(playedStats(list).map((s) => s.playerId)).toEqual(['s2', 's3', 's1', 'b4'])
    expect(statsLine(byId(list).b4)).toBe('2 Tore')
  })
})
