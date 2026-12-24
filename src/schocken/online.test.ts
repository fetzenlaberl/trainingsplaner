import { describe, expect, it } from 'vitest'
import { emptyData, schockDataFrom } from './bank'
import { bookDiceRound, DEFAULT_DICE_RULES, diceRoundFrom } from './dice'
import { createEvening } from './evening'
import { canKeepOnline, cleanCode, codeFromHash, coveredFor, joinLink, onlineRoundFrom, presenceFrom, publicTable, publicTableFrom, roundRequest, sixesOnline, tableStateFrom, uncovering, withJoined, type JoinedTable } from './online'
import { OnlineError, rpc } from './onlineApi'

let n = 0
const id = (p: string) => `${p}${++n}`
const start = () => createEvening('e1', ['Anna', 'Ben', 'Cem'], 0, id, 1, undefined, '2026-12-17')

/** A round as the server sends it after Anna (2 throws) is done and Ben is throwing. */
function serverRound(e: ReturnType<typeof start>, hiddenFirst = true) {
  const [a, b, c] = e.players.map((p) => p.id)
  return {
    order: [a, b, c],
    limit: 2,
    belly: false,
    index: 1,
    revealed: false,
    rules: { ...DEFAULT_DICE_RULES, keep: 'any' },
    turns: [
      hiddenFirst
        ? { playerId: a, dice: [0, 0, 0], kept: [false, false, false], throws: 2, served: false, done: true, hidden: true }
        : { playerId: a, dice: [1, 1, 3], kept: [true, false, false], throws: 2, served: false, done: true },
      { playerId: b, dice: [6, 6, 2], kept: [false, false, false], throws: 1, served: true, done: false },
      { playerId: c, dice: [0, 0, 0], kept: [false, false, false], throws: 0, served: false, done: false },
    ],
  }
}

describe('online Schocken', () => {
  it('reads codes and links', () => {
    expect(cleanCode(' k7m-2qx ')).toBe('K7M2QX')
    expect(cleanCode('K7M')).toBeNull()
    expect(joinLink('K7M2QX', 'https://x.github.io/app/?a=1#tippschein=1')).toBe('https://x.github.io/app/#schockrunde=K7M2QX')
    expect(codeFromHash('#schockrunde=k7m2qx')).toBe('K7M2QX')
    expect(codeFromHash('#tipprunde=K7M2QX')).toBeNull()
  })

  it('publishes discs and log, but no cash or history', () => {
    const e = { ...start(), log: ['1', '2', '3', '4', '5', '6', '7'], ledger: [{ id: 'x' } as never] }
    const t = publicTable(e)
    expect(t).not.toHaveProperty('ledger')
    expect(t).not.toHaveProperty('history')
    expect(t.players.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Cem'])
    expect(t.log).toEqual(['7', '6', '5', '4', '3', '2'])
    expect(publicTableFrom(JSON.parse(JSON.stringify(t)))).toEqual(t)
  })

  it('shows covered throws and allows the same moves as at the device', () => {
    const e = start()
    const r = onlineRoundFrom(serverRound(e))!
    expect(r.turns[0]).toMatchObject({ hidden: true, done: true, throws: 2 })
    expect(sixesOnline(r)).toBe(1)
    expect([0, 1, 2].map((i) => canKeepOnline(r, i))).toEqual([true, true, true])
    expect(canKeepOnline({ ...r, rules: { ...r.rules, keep: 'ones' } }, 0)).toBe(false)
    // a covered round cannot be booked: the full loader refuses it
    expect(diceRoundFrom(serverRound(e), new Set(e.players.map((p) => p.id)))).toBeUndefined()
  })

  it('shows the earlier throws of a covered turn, who uncovers and who pressed Stop', () => {
    const e = start()
    const raw = serverRound(e)
    const earlier = [{ dice: [1, 4, 6], kept: [true, false, false] }]
    const r = onlineRoundFrom({ ...raw, turns: [{ ...raw.turns[0], earlier: [...earlier, { dice: [9, 0, 0] }] }, ...raw.turns.slice(1)] })!
    expect(r.turns[0].earlier).toEqual(earlier)
    expect(coveredFor(r, r.turns[0], e.players[0].id)).toBe(true)
    // the own covered throw comes with dice and stays readable
    const own = onlineRoundFrom(serverRound(e, false))!
    expect([coveredFor(own, own.turns[0], own.turns[0].playerId), coveredFor(own, own.turns[0], 'x'), uncovering(own)]).toEqual([false, true, null])
    const all = { ...own, index: 3, turns: own.turns.map((t) => ({ ...t, throws: 2, done: true })) }
    expect(uncovering(all)?.playerId).toBe(own.order[0])
    expect(uncovering({ ...all, turns: all.turns.map((t) => ({ ...t, shown: true })) })).toBeNull()
    expect(tableStateFrom({ version: 1, round: null })!.pause).toBeNull()
    expect(tableStateFrom({ version: 1, round: null, pause: { by: null } })!.pause).toEqual({ by: null })
    expect(tableStateFrom({ version: 1, round: null, pause: { by: 'p1' }, peek: { playerId: 'p2', dice: [1, 2, 3] } })).toMatchObject({ pause: { by: 'p1' }, peek: { playerId: 'p2', dice: [1, 2, 3] } })
    expect(roundRequest(e, DEFAULT_DICE_RULES, 4)).toMatchObject({ uncover: true, after: 4 })
  })

  it('reads the state answer and ignores "nothing new"', () => {
    const e = start()
    expect(tableStateFrom({ version: 4, same: true })).toBeNull()
    const s = tableStateFrom({ version: 5, code: 'K7M2QX', roundNo: 2, data: publicTable(e), members: [e.players[1].id, 7], round: serverRound(e), me: e.players[1].id })!
    expect(s.members).toEqual([e.players[1].id])
    expect(s.round?.index).toBe(1)
    expect(s.me).toBe(e.players[1].id)
  })

  it('knows who is connected, also from "nothing new" and with an old server', () => {
    expect(presenceFrom({ version: 4, same: true })).toBeNull()
    expect(presenceFrom({ version: 4, same: true, seen: { host: 2, players: { b: 24, c: 25, a: null } } })).toEqual({ host: true, away: ['a', 'c'] })
    expect(presenceFrom({ version: 4, seen: { host: 60, players: {} } })).toEqual({ host: false, away: [] })
    expect(presenceFrom({ version: 4, seen: { host: null } })).toEqual({ host: false, away: [] })
  })

  it('books a revealed round from the server with the usual rules', () => {
    const e = start()
    const raw = { ...serverRound(e, false), index: 3, revealed: true }
    raw.turns[1] = { ...raw.turns[1], dice: [6, 6, 2], throws: 2, done: true }
    raw.turns[2] = { ...raw.turns[2], dice: [4, 2, 2], throws: 1, served: true, done: true }
    const full = diceRoundFrom(raw, new Set(e.players.map((p) => p.id)))!
    expect(full).toBeDefined()
    const next = bookDiceRound({ ...e, diceRound: full }, 2, id)
    // Anna 1-1-3 ("Schock 3" = 3 discs), Cem 4-2-2 loses
    expect(next.players.find((p) => p.name === 'Cem')?.discs).toBe(3)
    expect(next.diceRound).toBeUndefined()
    expect(roundRequest(next, DEFAULT_DICE_RULES).order[0]).toBe(next.players.find((p) => p.name === 'Cem')?.id)
  })

  it('keeps the online table of the evening in storage', () => {
    const e = { ...start(), online: { id: 'u1', code: 'K7M2QX', key: 'secret' } }
    const back = schockDataFrom(JSON.parse(JSON.stringify({ ...emptyData(), evening: e })))
    expect(back.evening?.online).toEqual({ id: 'u1', code: 'K7M2QX', key: 'secret' })
    expect(schockDataFrom({ ...emptyData(), evening: { ...e, online: { id: 'u1', code: 'nope', key: 'x' } } }).evening?.online).toBeUndefined()
  })

  it('remembers one seat per table, newest first', () => {
    const j = (table: string, name: string): JoinedTable => ({ table, code: 'K7M2QX', player: 'p', name, token: 't' })
    expect(withJoined([j('a', 'Anna'), j('b', 'Ben')], j('b', 'Ben2')).map((x) => x.name)).toEqual(['Ben2', 'Anna'])
  })

  it('turns server errors into German sentences', async () => {
    const fetcher = async () => new Response(JSON.stringify({ error: 'seat' }), { status: 200 })
    const err = await rpc('schock_join', {}, { url: 'https://x.supabase.co', key: 'k' }, fetcher).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(OnlineError)
    expect((err as OnlineError).code).toBe('seat')
    expect((err as OnlineError).message).toMatch(/Namen gibt es an diesem Tisch nicht/)
  })
})
