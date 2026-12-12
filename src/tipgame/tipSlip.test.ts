import { describe, expect, it } from 'vitest'
import { missingTippers, rankingMessage, reminderMessage } from './tipFormat'
import { createTipGame, type TipGame } from './tipGame'
import { applyReplies, decodeSlipHash, encodeSlipHash, hasSlipHash, readReplies, replyCode, replyMessage, slipFromGame, slipMessage, slipUrl, TipSlipError, type TipReply } from './tipSlip'

const game: TipGame = {
  ...createTipGame('g1', 1, '2026/27'),
  name: 'Stammtisch-Tipp',
  teams: [
    { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
    { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
    { id: 'c', name: 'Union Gamma', short: 'UG', color: '#16a34a' },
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
  ],
  players: [
    { id: 'p', name: 'Pia' },
    { id: 'q', name: 'Quentin' },
  ],
}
const day = game.days[0]

describe('tip slip link', () => {
  it('packs the match day into the link and reads it back', () => {
    const slip = slipFromGame(game, day)
    const url = slipUrl(slip, 'https://example.org/app/#alt')
    expect(url.startsWith('https://example.org/app/#tippschein=1.')).toBe(true)
    const hash = url.slice(url.indexOf('#'))
    expect(hasSlipHash(hash)).toBe(true)
    expect(decodeSlipHash(hash)).toEqual(slip)
    expect(slip.matches[0]).toEqual({ id: 'm1', home: { name: 'SV Alpha', short: 'SVA', color: '#dc2626' }, away: { name: 'FC Beta', short: 'FCB', color: '#2563eb' }, date: '2026-09-12', time: '15:30' })
    expect(() => decodeSlipHash('#tippschein=1.kaputt')).toThrow(TipSlipError)
    expect(() => decodeSlipHash('#tippschein=9.abc')).toThrow(/neueren Version/)
  })

  it('writes the group message', () => {
    const text = slipMessage(slipFromGame(game, day), 'https://x/#tippschein=1.abc', 'Sa 12.09. 15:30')
    expect(text).toContain('Tipps bitte bis Sa 12.09. 15:30!')
    expect(text).toContain('SV Alpha – FC Beta')
    expect(text).toContain('https://x/#tippschein=1.abc')
  })
})

describe('reading the tips back', () => {
  const slip = slipFromGame(game, day)
  const reply = (over: Partial<TipReply> = {}): TipReply => ({
    game: 'g1',
    day: 'd1',
    playerId: 'p',
    name: 'Pia',
    at: '2026-09-11T20:00',
    tips: [
      { match: 'm1', score: { home: 2, away: 1 } },
      { match: 'm2', score: { home: 0, away: 0 } },
    ],
    ...over,
  })

  it('reads coded messages, also from a WhatsApp export, and marks late tips', () => {
    const msg = replyMessage(slip, reply())
    expect(msg.split('\n').slice(0, 4)).toEqual(['🎯 Meine Tipps · Stammtisch-Tipp · 1. Spieltag', 'Name: Pia', 'SV Alpha – FC Beta 2:1', 'Union Gamma – Neustadt 0:0'])
    const chat = [
      `[11.09.26, 20:01] Pia: ${msg.split('\n').join('\n')}`,
      `[13.09.26, 09:00] Max: 🎯 Meine Tipps\nName: Max\n${replyCode(reply({ playerId: '', name: 'Max', at: '2026-09-13T09:00' }))}`,
      `[12.09.26, 10:00] Quentin: ${replyCode(reply({ game: 'other' }))}`,
    ].join('\n')
    const read = readReplies(chat, game, day)
    expect(read.otherGame).toBe(1)
    expect(read.replies).toEqual([
      {
        playerId: 'p',
        name: 'Pia',
        dayId: 'd1',
        at: '2026-09-11T20:01',
        coded: true,
        tips: [
          { matchId: 'm1', score: { home: 2, away: 1 }, late: false },
          { matchId: 'm2', score: { home: 0, away: 0 }, late: false },
        ],
      },
      {
        playerId: null,
        name: 'Max',
        dayId: 'd1',
        at: '2026-09-13T09:00',
        coded: true,
        tips: [
          { matchId: 'm1', score: { home: 2, away: 1 }, late: true },
          { matchId: 'm2', score: { home: 0, away: 0 }, late: false },
        ],
      },
    ])
    expect(readReplies('TIPP1.zerbrochen', game, day).broken).toBe(1)
  })

  it('reads plain lines with the WhatsApp sender or a name line; the latest message wins', () => {
    const chat = [
      '[10.09.26, 18:00] Quentin: Alpha - Beta 1:1',
      '[11.09.26, 19:00] Quentin: SV Alpha – FC Beta 3:0',
      'Union Gamma - Neustadt 2:2',
      '[12.09.26, 16:00] Pia: Union Gamma vs Neustadt 1:0',
    ].join('\n')
    const read = readReplies(chat, game, day)
    expect(read.replies.map((r) => [r.name, r.playerId, r.tips.map((t) => `${t.matchId} ${t.score.home}:${t.score.away}${t.late ? ' spät' : ''}`)])).toEqual([
      ['Quentin', 'q', ['m1 3:0', 'm2 2:2']],
      ['Pia', 'p', ['m2 1:0']],
    ])
    const pasted = readReplies('Name: Rudi\nFC Beta - SV Alpha 1:0\nSV Alpha - FC Beta 0:2\n\nName: Pia\nUnion Gamma - Neustadt 3:3', game, day)
    expect(pasted.replies.map((r) => [r.name, r.tips.length, r.at])).toEqual([
      ['Rudi', 1, ''],
      ['Pia', 1, ''],
    ])
  })

  it('stores the tips, adds new players and leaves late tips out unless wanted', () => {
    const read = readReplies(`[13.09.26, 09:00] Max: ${replyCode(reply({ playerId: '', name: 'Max' }))}`, game, day)
    const { game: g, stored, added } = applyReplies(game, read.replies, false, 5, (p) => `${p}-neu`)
    expect(added).toEqual(['Max'])
    expect(stored).toBe(1)
    expect(g.players.at(-1)).toEqual({ id: 'tp-neu', name: 'Max' })
    expect(g.tips).toEqual({ m2: { 'tp-neu': { home: 0, away: 0 } } })
    expect(applyReplies(game, read.replies, true, 5, (p) => `${p}-neu`).stored).toBe(2)
  })
})

it('slip hashes are recognised', () => {
  expect(hasSlipHash('#uebung=1.abc')).toBe(false)
  expect(encodeSlipHash(slipFromGame(game, day)).length).toBeLessThan(600)
})

describe('messages of the game master', () => {
  it('names who is missing and sends the ranking', () => {
    const g: TipGame = {
      ...game,
      days: [{ ...day, matches: day.matches.map((m) => (m.id === 'm1' ? { ...m, result: { home: 2, away: 1 } } : m)) }],
      tips: { m1: { p: { home: 2, away: 1 }, q: { home: 0, away: 1 } }, m2: { p: { home: 1, away: 1 } } },
    }
    expect(missingTippers(g, g.days[0])).toEqual(['Quentin'])
    expect(reminderMessage(g, g.days[0], 'Sa 12.09. 15:30', 'https://x').split('\n').slice(0, 3)).toEqual(['⏰ Stammtisch-Tipp – 1. Spieltag', 'Tipps bis Sa 12.09. 15:30!', 'Noch offen: Quentin'])
    expect(rankingMessage(g, g.days[0])).toBe(
      ['🎯 Stammtisch-Tipp 2026/27', '', '1. Spieltag:', 'SV Alpha – FC Beta 2:1', 'Union Gamma – Neustadt –', '🏅 Spieltagssieg: Pia (5)', '', 'Rangliste:', '1. Pia – 5 P. (1× genau)', '2. Quentin – 0 P.'].join('\n'),
    )
  })
})
