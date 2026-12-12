import { describe, expect, it } from 'vitest'
import { applyResults, readResults } from './resultsImport'
import { bonusHits, bonusPoints, createBonus, withBonusTip } from './tipBonus'
import { createTipGame, dayPoints, ranking, tipGameFromData, withJoker, withoutDay, withoutPlayer, type TipGame } from './tipGame'
import { applyReplies, decodeSlipHash, encodeSlipHash, readReplies, replyMessage, slipFromGame } from './tipSlip'

const base = (): TipGame => ({
  ...createTipGame('g1', 1, '2026/27'),
  teams: [
    { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
    { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
    { id: 'c', name: '1. FC Köln', short: 'KOE', color: '#16a34a' },
    { id: 'n', name: 'Neustadt', short: 'NEU', color: '#eab308' },
  ],
  days: [
    {
      id: 'd1',
      name: '1. Spieltag',
      matches: [
        { id: 'm1', home: 'a', away: 'b', date: '2026-09-12', time: '15:30', result: null },
        { id: 'm2', home: 'c', away: 'n', date: '2026-09-13', time: '10:30', result: null },
      ],
    },
    { id: 'd2', name: '2. Spieltag', matches: [{ id: 'm3', home: 'b', away: 'a', date: '2026-09-19', time: '15:30', result: null }] },
  ],
  players: [
    { id: 'p', name: 'Pia' },
    { id: 'q', name: 'Quentin' },
  ],
})

describe('reading results', () => {
  it('finds both teams anywhere in the line and skips times and half-time scores', () => {
    const g = base()
    const r = readResults(
      ['Sa 12.09. 15:30 SV Alpha - FC Beta 2:1 (1:0)', '1. FC Köln 0-3 Neustadt', 'Gerüchte: SV Alpha 4:4'].join('\n'),
      g,
      g.days[0],
    )
    expect(r.results.map((x) => [x.matchId, x.result])).toEqual([
      ['m1', { home: 2, away: 1 }],
      ['m2', { home: 0, away: 3 }],
    ])
    expect(r.unread).toEqual(['Gerüchte: SV Alpha 4:4'])
  })

  it('turns a reversed pairing round, reads CSV and chat lines, takes the right day', () => {
    const g = base()
    const r = readResults('FC Beta;SV Alpha;1;2\n[19.09.26, 17:25] Pia: Neustadt - 1. FC Köln 1:1', g, g.days[1])
    // Beta – Alpha is m3 of the shown day (not swapped); Neustadt – Köln is m2 turned round
    expect(r.results.map((x) => [x.dayId, x.matchId, x.result])).toEqual([
      ['d2', 'm3', { home: 1, away: 2 }],
      ['d1', 'm2', { home: 1, away: 1 }],
    ])
    const next = applyResults(g, r.results, 5)
    expect(next.days[0].matches[1].result).toEqual({ home: 1, away: 1 })
    expect(next.days[1].matches[0].result).toEqual({ home: 1, away: 2 })
  })
})

describe('joker', () => {
  it('doubles the points of one match per day and player only while switched on', () => {
    let g: TipGame = { ...base(), tips: { m1: { p: { home: 2, away: 1 }, q: { home: 1, away: 0 } } } }
    g.days[0].matches[0].result = { home: 2, away: 1 }
    g = withJoker(g, 'd1', 'p', 'm1', 2)
    expect(dayPoints(g, g.days[0])).toEqual({ p: 5, q: 3 })
    g = { ...g, jokerOn: true }
    expect(dayPoints(g, g.days[0])).toEqual({ p: 10, q: 3 })
    expect(ranking(g)[0]).toMatchObject({ name: 'Pia', points: 10 })
    const back = tipGameFromData(JSON.parse(JSON.stringify({ ...g, jokers: { ...g.jokers, d1: { ...g.jokers!.d1, x: 'm1' }, zz: { p: 'm1' } } })))!
    expect(back.jokers).toEqual({ d1: { p: 'm1' } })
    expect(withoutPlayer(g, 'p', 3).jokers).toBeUndefined()
    expect(withoutDay(g, 'd1', 3).jokers).toBeUndefined()
  })

  it('travels in the tip slip and the reply code', () => {
    const g = { ...base(), jokerOn: true as const }
    const slip = slipFromGame(g, g.days[0])
    expect(decodeSlipHash(encodeSlipHash(slip)).joker).toBe(true)
    const msg = replyMessage(slip, { game: 'g1', day: 'd1', playerId: 'p', name: 'Pia', at: '2026-09-10T10:00', tips: [{ match: 'm1', score: { home: 1, away: 1 } }], joker: 'm1' })
    expect(msg).toContain('🃏 Joker')
    const read = readReplies(msg, g, g.days[0])
    expect(read.replies[0]).toMatchObject({ joker: 'm1', jokerLate: false })
    expect(applyReplies(g, read.replies, false, 5, (x) => x).game.jokers).toEqual({ d1: { p: 'm1' } })
    // plain text with a joker mark
    const plain = readReplies('Name: Quentin\nSV Alpha - FC Beta 2:0 🃏\n1. FC Köln - Neustadt 1:1', g, g.days[0])
    expect(plain.replies[0]).toMatchObject({ playerId: 'q', joker: 'm1' })
    expect(plain.replies[0].tips).toHaveLength(2)
  })
})

describe('special tips', () => {
  it('gives points per right answer once the answer is known', () => {
    const q = { ...createBonus('b1', 'Wer steigt ab?', 3), tips: { p: 'Neustadt; FC Beta', q: 'neustadt;Neustadt;SV Alpha;FC Beta' } }
    expect(bonusHits(q, q.tips.p)).toBeNull()
    const done = { ...q, answer: 'Neustadt; FC Beta' }
    // Quentin: doubles count once, only as many items as there are answers (Neustadt, SV Alpha)
    expect([bonusHits(done, done.tips.p), bonusHits(done, done.tips.q)]).toEqual([2, 1])
    const g = { ...base(), bonus: [done] }
    expect(bonusPoints(g)).toEqual({ p: 6, q: 3 })
    expect(ranking(g).map((r) => [r.name, r.points, r.bonus])).toEqual([
      ['Pia', 6, 6],
      ['Quentin', 3, 3],
    ])
    const back = tipGameFromData(JSON.parse(JSON.stringify({ ...g, bonus: [{ ...done, tips: { ...done.tips, ghost: 'X' }, points: 999 }] })))!
    expect(back.bonus![0]).toMatchObject({ points: 5, tips: { p: 'Neustadt; FC Beta' } })
    expect(withBonusTip(g, 'b1', 'p', '', 2).bonus![0].tips).toEqual({ q: done.tips.q })
    expect(withoutPlayer(g, 'q', 2).bonus![0].tips).toEqual({ p: done.tips.p })
  })
})
