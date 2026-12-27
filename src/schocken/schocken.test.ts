import { describe, expect, it } from 'vitest'
import { addMovement, allTime, archiveCash, balance, closeEvening, drinksToSau, emptyData, reverseMovement, schockDataFrom, type SchockData } from './bank'
import { activeIds, addEntry, bookRound, changeEntry, createEvening, eveningTable, joinable, needsFinal, nextSection, preview, resolveThrows, setBelly, setRevealed, throwOrder, toggleEntrant, undo, type Evening } from './evening'
import { rollKey, SchockError, throwValue } from './rules'

let n = 0
const id = (p: string) => `${p}${++n}`
const start = () => createEvening('e1', ['Anna', 'Ben', 'Cem'], 0, id, 1, undefined, '2026-12-12')
const pid = (e: Evening, name: string) => e.players.find((p) => p.name === name)!.id
const round = (e: Evening, best: string, worst: string, roll: string, extra: Partial<Parameters<typeof bookRound>[1]> = {}) =>
  bookRound(e, { bestId: pid(e, best), worstId: pid(e, worst), roll, extras: [], ...extra }, 2, id)

describe('throws', () => {
  it('ranks the combinations like the house rules', () => {
    const order = ['111', '124', '116', '115', '114', '555', '113', '666', '222', '112', '456', '345', '234', '123', '665', '621', '122']
    const ranks = order.map((r) => throwValue(r).rank)
    expect([...ranks].sort((a, b) => b - a)).toEqual(ranks)
    expect([throwValue('421').name, throwValue('421').discs, throwValue('652').name, throwValue('311').discs]).toEqual(['Jule', 7, 'Hausnummer 652', 3])
    expect(rollKey('6-4 2')).toBe('246')
    expect(() => throwValue('7')).toThrow(SchockError)
  })
})

describe('an evening', () => {
  it('moves discs from the middle, then between players; the loser starts', () => {
    let e = start()
    e = round(e, 'Anna', 'Ben', '116')
    expect([e.middle, e.players.map((p) => p.discs)]).toEqual([7, [0, 6, 0]])
    expect(e.starterId).toBe(pid(e, 'Ben'))
    expect(throwOrder(e).map((x) => e.players.find((p) => p.id === x)!.name)).toEqual(['Ben', 'Cem', 'Anna'])
    e = round(e, 'Cem', 'Anna', '124')
    expect([e.middle, e.players.map((p) => p.discs)]).toEqual([0, [7, 6, 0]])
    // middle empty: Cem without discs is out, unless he throws along
    expect(activeIds(e).map((x) => e.players.find((p) => p.id === x)!.name)).toEqual(['Anna', 'Ben'])
    expect(joinable(e)).toEqual([pid(e, 'Cem')])
    e = round(e, 'Anna', 'Ben', '456')
    expect(e.players.map((p) => p.discs)).toEqual([5, 8, 0])
    expect(() => round(e, 'Cem', 'Ben', '111')).toThrow(/aufnehmen|Spieler der Runde/)
    e = toggleEntrant(e, pid(e, 'Cem'), 3)
    e = round(e, 'Ben', 'Cem', '112')
    // Cem got 2 discs from Ben
    expect(e.players.map((p) => p.discs)).toEqual([5, 6, 2])
    expect(e.entrants).toEqual([])
  })

  it('ends a half with all 13 or with Schock aus, books penalties, plays a final', () => {
    let e = start()
    e = round(e, 'Anna', 'Ben', '111', { served: true, extras: [{ playerId: pid(e, 'Cem'), roll: '122' }] })
    const s0 = start()
    expect(preview(s0, { bestId: pid(s0, 'Anna'), worstId: pid(s0, 'Ben'), roll: '111', extras: [] })).toContain('verliert sofort die 1. Hälfte')
    expect([e.ended, e.losers, e.players.map((p) => [p.discs, p.halves, p.shocks])]).toEqual([true, [pid(e, 'Ben')], [[0, 0, 1], [13, 1, 0], [0, 0, 0]]])
    expect(e.ledger.map((x) => [x.name, x.reason, x.cents])).toEqual([
      ['Anna', 'Schock aus · aus der Hand', 200],
      ['Cem', '1-2-2', 100],
    ])
    e = nextSection(e, 3)
    expect([e.half, e.middle, e.players.map((p) => p.discs)]).toEqual([2, 13, [0, 0, 0]])
    e = round(e, 'Ben', 'Cem', '111')
    expect(needsFinal(e)).toBe(true)
    e = nextSection(e, 4)
    expect([e.phase, e.finalPlayers.map((x) => e.players.find((p) => p.id === x)!.name)]).toEqual(['final', ['Ben', 'Cem']])
    expect(activeIds(e)).toEqual(e.finalPlayers)
    // Anna (no half lost) may join the final
    expect(joinable(e)).toEqual([pid(e, 'Anna')])
    e = round(e, 'Ben', 'Cem', '111')
    expect([e.ended, e.gameLoser, e.players.find((p) => p.name === 'Cem')!.games]).toEqual([true, pid(e, 'Cem'), 1])
    e = nextSection(e, 5)
    expect([e.game, e.half, e.phase, e.losers]).toEqual([2, 1, 'half', []])
    expect(eveningTable(e).map((r) => [r.name, r.rounds, r.halves, r.games, r.open])).toEqual([
      ['Cem', 2, 1, 1, 100],
      ['Ben', 1, 1, 0, 200],
      ['Anna', 0, 0, 0, 200],
    ])
  })

  it('the same loser of both halves loses without final', () => {
    let e = round(start(), 'Anna', 'Ben', '111')
    e = nextSection(e, 3)
    e = round(e, 'Cem', 'Ben', '111')
    expect([needsFinal(e), e.gameLoser]).toEqual([false, pid(e, 'Ben')])
  })

  it('needs the reveal order for equal throws and finds best and worst', () => {
    let e = start()
    const t = [
      { playerId: pid(e, 'Anna'), roll: '665' },
      { playerId: pid(e, 'Ben'), roll: '566' },
      { playerId: pid(e, 'Cem'), roll: '122' },
    ]
    expect(() => resolveThrows(e, t)).toThrow(/Reihenfolge/)
    e = setRevealed(e, [pid(e, 'Ben'), pid(e, 'Anna')], 2)
    const r = resolveThrows(e, t)
    expect([r.best.playerId, r.worst.playerId]).toEqual([pid(e, 'Ben'), pid(e, 'Cem')])
    // a better extra throw is refused
    expect(() => round(e, 'Anna', 'Cem', '665', { extras: [{ playerId: pid(e, 'Ben'), roll: '566' }] })).toThrow(/besseren Wurf/)
    // Bauchstich: starter reveals first, Schock aus counts as served
    e = setBelly(start(), true, 2)
    expect(() => setRevealed(e, [pid(e, 'Ben')], 3)).toThrow(/Starter/)
    e = round(e, 'Ben', 'Cem', '111')
    expect(e.ledger[0].cents).toBe(200)
  })

  it('undoes step by step', () => {
    const a = start()
    const b = round(a, 'Anna', 'Ben', '116')
    const c = round(b, 'Anna', 'Ben', '113')
    expect(undo(c).players.map((p) => p.discs)).toEqual(b.players.map((p) => p.discs))
    expect(undo(undo(c)).middle).toBe(13)
  })
})

describe('cash', () => {
  it('keeps the Sau over evenings: paid penalties, deposits, withdrawals, transfers', () => {
    let e = round(start(), 'Anna', 'Ben', '111')
    e = addEntry(e, { playerId: pid(e, 'Cem'), reason: 'Freikaufen', cents: 500, fund: 'drinks' }, 'x1', 3)
    e = changeEntry(e, e.ledger[0].id, { paid: true }, 4, '2026-12-12')
    e = changeEntry(e, 'x1', { paid: true }, 4, '2026-12-12')
    let d: SchockData = { ...emptyData(), evening: e }
    expect([balance(d, 'sau'), balance(d, 'drinks')]).toEqual([100, 500])
    d = drinksToSau(d, 'x1', 5)
    expect([balance(d, 'sau'), balance(d, 'drinks')]).toEqual([600, 0])
    d = addMovement(d, { kind: 'deposit', cents: 1000, date: '2026-12-12', reason: 'Anfangsbestand' }, 'm1', 6)
    d = addMovement(d, { kind: 'transfer', cents: 1500, date: '2026-12-12', reason: '' }, 'm2', 7)
    expect([balance(d, 'sau'), balance(d, 'players')]).toEqual([100, 1500])
    expect(() => addMovement(d, { kind: 'withdrawal', cents: 200, date: '2026-12-12', reason: 'Rechnung' }, 'm3', 8)).toThrow(/nicht in der Sau/)
    expect(() => reverseMovement(d, 'm1', 9)).toThrow(/stornieren/)
    d = closeEvening(d, 10)
    expect([d.evening, d.entries.length, balance(d, 'sau'), d.past[0].rows[0].name]).toEqual([null, 2, 100, 'Ben'])
    expect(allTime(d)[0]).toMatchObject({ name: 'Ben', evenings: 1, halves: 1 })
    const back = schockDataFrom(JSON.parse(JSON.stringify(d)))
    expect(back).toEqual(d)
    expect(schockDataFrom({ evening: { ...e, middle: 5 } }).evening).toBeNull()
  })
})

describe('loading keeps real time stamps', () => {
  it('does not drop updatedAt/createdAt (needed for the backup)', () => {
    const now = Date.UTC(2026, 11, 18, 20, 0)
    const e = createEvening('e9', ['Anna', 'Ben'], 0, id, now, undefined, '2026-12-18')
    const d: SchockData = { ...emptyData(), evening: e, updatedAt: now + 5 }
    const back = schockDataFrom(JSON.parse(JSON.stringify(d)))
    expect([back.updatedAt, back.evening?.createdAt, back.evening?.updatedAt]).toEqual([now + 5, now, now])
  })
})

describe('setTable', () => {
  it('changes players only between games and keeps stats of those who leave', async () => {
    const { createEvening, setTable, throwOrder } = await import('./evening')
    let n = 0
    const id = (p: string) => `${p}${++n}`
    const e0 = createEvening('e', ['Anna', 'Ben', 'Cem'], 0, id, 1)
    expect(() => setTable(e0, ['Anna', 'Ben'], 2, id)).toThrow()
    const done = { ...e0, ended: true, phase: 'final' as const, finalPlayers: [e0.players[0].id, e0.players[1].id], losers: [e0.players[0].id, e0.players[1].id] }
    const e1 = setTable(done, ['Dora', 'Ben', 'Anna'], 3, id)
    expect(e1.players.map((p) => p.name)).toEqual(['Dora', 'Ben', 'Anna', 'Cem'])
    expect(e1.players[3].away).toBe(true)
    expect(e1.players[1].id).toBe(e0.players[1].id)
    expect(throwOrder({ ...e1, ended: false, middle: 13, phase: 'half' }).length).toBe(3)
    const e2 = setTable(e1, ['Cem', 'Ben'], 4, id)
    expect(e2.players.find((p) => p.name === 'Cem')?.away).toBeUndefined()
    expect(() => setTable(e2, ['Cem'], 5, id)).toThrow()
  })
})

describe('restartEvening', () => {
  it('closes the running evening and starts a new one', async () => {
    const { createEvening } = await import('./evening')
    const { restartEvening, schockDataFrom } = await import('./bank')
    let n = 0
    const id = (p: string) => `${p}${++n}`
    const d = { ...schockDataFrom(null), evening: createEvening('a', ['Anna', 'Ben'], 0, id, 1) }
    const r = restartEvening(d, ['Cem', 'Dora', 'Eva'], id, 2)
    expect(r.evening?.players.map((p) => p.name)).toEqual(['Cem', 'Dora', 'Eva'])
    expect(r.evening?.id).not.toBe('a')
    expect(() => restartEvening(r, ['Solo'], id, 3)).toThrow()
  })
})

describe('cash archive', () => {
  it('archives the balances, sets them to 0 and survives loading', () => {
    let d: SchockData = { ...emptyData(), evening: start() }
    d = addMovement(d, { kind: 'deposit', cents: 1000, date: '2026-12-12', reason: 'Anfang' }, 'm1', 1)
    d = addMovement(d, { kind: 'transfer', cents: 300, date: '2026-12-12', reason: '' }, 'm2', 2)
    expect([balance(d, 'sau'), balance(d, 'players')]).toEqual([700, 300])
    const a = archiveCash(d, 'k1', '2026-12-27', 3)
    expect([balance(a, 'sau'), balance(a, 'players'), balance(a, 'drinks')]).toEqual([0, 0, 0])
    expect(a.cashArchive).toHaveLength(1)
    expect(() => archiveCash(a, 'k2', '2026-12-27', 4)).toThrow(SchockError)
    const b = addMovement(a, { kind: 'deposit', cents: 500, date: '2026-12-28', reason: 'Neu' }, 'm3', 5)
    expect(balance(b, 'sau')).toBe(500)
    const loaded = schockDataFrom(JSON.parse(JSON.stringify(b)))
    expect(balance(loaded, 'sau')).toBe(500)
    expect(loaded.cashArchive?.[0]).toMatchObject({ sau: 700, players: 300, date: '2026-12-27' })
  })
})
