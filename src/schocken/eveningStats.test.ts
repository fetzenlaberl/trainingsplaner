import { describe, expect, it } from 'vitest'
import { schockDataFrom } from './bank'
import { bookDiceRound, type DiceRound } from './dice'
import { createEvening } from './evening'
import { addDiceStats, diceStatsFrom, inviteMessage, publicStatsFrom, reminderMessage, throwOfEvening } from './eveningStats'
import { publicTable, publicTableFrom } from './online'

const turn = (playerId: string, dice: number[], throws: number) => ({ playerId, dice, kept: [false, false, false], throws, served: throws === 1, done: true })
const round = (turns: ReturnType<typeof turn>[]): DiceRound => ({
  order: turns.map((t) => t.playerId),
  limit: 3,
  belly: false,
  turns,
  index: turns.length,
  revealed: true,
  rules: { maxThrows: 3, starterSetsLimit: true, keep: 'any', turnSixes: true, hidden: true },
})

describe('statistics of the evening', () => {
  it('counts the final throws of every booked round', () => {
    let s = addDiceStats(undefined, round([turn('a', [1, 1, 6], 2), turn('b', [4, 2, 1], 3)]))
    s = addDiceStats(s, round([turn('a', [5, 5, 5], 1), turn('b', [1, 1, 1], 3), turn('c', [0, 0, 0], 0)]))
    expect(s.a).toEqual({ turns: 2, throws: 3, best: '116', shockOut: 0, jules: 0, schocks: 1, generals: 1 })
    expect(s.b).toEqual({ turns: 2, throws: 6, best: '111', shockOut: 1, jules: 1, schocks: 0, generals: 0 })
    expect(s.c).toBeUndefined()
    expect(diceStatsFrom(JSON.parse(JSON.stringify(s)), new Set(['a']))).toEqual({ a: s.a })
    expect(diceStatsFrom({ a: { turns: -1, best: '9' } }, new Set(['a']))?.a).toEqual({ turns: 0, throws: 0, best: '', shockOut: 0, jules: 0, schocks: 0, generals: 0 })
    expect(diceStatsFrom('x', new Set())).toBeUndefined()
  })

  it('books the statistics with the round, publishes and loads them', () => {
    let n = 0
    const id = (p: string) => `${p}${++n}`
    const e0 = createEvening('e', ['Anna', 'Ben'], 0, id, 1, undefined, '2026-12-18')
    const [a, b] = e0.players.map((p) => p.id)
    const e = bookDiceRound({ ...e0, diceMode: true, diceRound: round([turn(a, [1, 2, 4], 3), turn(b, [6, 5, 2], 3)]) }, 2, id)
    expect(e.diceStats?.[a]?.jules).toBe(1)
    expect(schockDataFrom({ id: 'main', evening: e }).evening?.diceStats).toEqual(e.diceStats)
    const t = publicTableFrom(JSON.parse(JSON.stringify(publicTable(e))))
    expect(t?.stats?.map((s) => [s.id, s.rounds, s.dice?.best])).toEqual([
      [a, 0, '124'],
      [b, 1, '256'],
    ])
    expect(throwOfEvening(t!.stats!)).toEqual({ id: a, key: '124' })
    expect(publicTable(e0).stats).toBeUndefined()
    expect(publicStatsFrom([{ id: 'x', rounds: 'a', dice: { turns: 2 } }])).toEqual([{ id: 'x', rounds: 0, halves: 0, games: 0, shocks: 0, dice: { turns: 2, throws: 0, best: '', shockOut: 0, jules: 0, schocks: 0, generals: 0 } }])
  })

  it('writes the invitation and the reminder', () => {
    const msg = inviteMessage({ players: [{ name: 'Anna' }, { name: 'Ben' }, { name: 'Cem' }] as never }, 'https://x/#schockrunde=ABC234', 'ABC234', ' heute 20 Uhr ')
    expect(msg.split('\n')).toEqual([
      '🎲 Schocken – heute 20 Uhr',
      '',
      'Würfeln am eigenen Handy: Link öffnen, Namen genau so eingeben wie unten, eigene PIN (4 Ziffern) ausdenken.',
      'https://x/#schockrunde=ABC234',
      'Code: ABC234',
      '',
      'Namen genau so: Anna, Ben und Cem',
    ])
    expect(reminderMessage(['Cem'], 'L', 'ABC234')).toBe('🎲 Cem: Du fehlst noch am Online-Tisch! Link öffnen, Namen eingeben, PIN ausdenken – Code ABC234\nL')
  })
})
