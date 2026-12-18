import { describe, expect, it } from 'vitest'
import { createEvening, type CashEntry, type Evening } from './evening'
import { canCallBelly, onlineRoundFrom, publicCash, publicTable, publicTableFrom } from './online'
import { actionError, OnlineError } from './onlineApi'

let n = 0
const id = (p: string) => `${p}${++n}`
const entry = (x: Partial<CashEntry>): CashEntry => ({ id: id('c'), playerId: '', name: '', reason: 'Strafe', cents: 50, paid: false, fund: 'sau', date: '2026-12-18', ...x })

function evening(): Evening {
  const e = createEvening('e1', ['Anna', 'Ben', 'Cem'], 0, id, 1, undefined, '2026-12-18')
  const [a, b] = e.players
  return {
    ...e,
    ledger: [
      entry({ playerId: a.id, name: 'Anna', cents: 100 }),
      entry({ playerId: a.id, name: 'Anna', cents: 200, fund: 'drinks', paid: true }),
      entry({ playerId: b.id, name: 'Ben', cents: 50 }),
    ],
  }
}

describe('online Schocken: cash and Bauchstich', () => {
  it('publishes penalties of tonight and open amounts from earlier evenings', () => {
    const e = evening()
    const earlier = [entry({ name: 'cem', cents: 300 }), entry({ name: 'Ben', cents: 70, paid: true }), entry({ name: 'Otto', cents: 999 })]
    const cash = publicCash(e, earlier)
    expect(cash.map((c) => [e.players.find((p) => p.id === c.id)?.name, c.sau, c.drinks, c.open, c.earlier])).toEqual([
      ['Anna', 100, 200, 100, 0],
      ['Ben', 50, 0, 50, 0],
      ['Cem', 0, 0, 0, 300],
    ])
    const back = publicTableFrom(JSON.parse(JSON.stringify(publicTable(e, earlier))))
    expect(back?.cash).toEqual(cash)
  })

  it('leaves the cash out when nothing is booked', () => {
    const e = createEvening('e2', ['Anna', 'Ben'], 0, id, 1, undefined, '2026-12-18')
    expect(publicTable(e).cash).toBeUndefined()
    expect(publicTableFrom({ players: [], cash: [null, { id: 'x', sau: 'a' }] })?.cash).toEqual([{ id: 'x', sau: 0, drinks: 0, open: 0, earlier: 0 }])
  })

  it('knows when the starter may announce Bauchstich', () => {
    const turn = (throws: number) => ({ playerId: 'a', dice: throws ? [1, 2, 3] : [0, 0, 0], kept: [false, false, false], throws, served: true, done: false })
    const raw = { order: ['a', 'b'], limit: 3, belly: false, index: 0, revealed: false, rules: {}, turns: [turn(0), { ...turn(0), playerId: 'b' }] }
    expect(canCallBelly(onlineRoundFrom(raw)!)).toBe(true)
    expect(canCallBelly(onlineRoundFrom({ ...raw, turns: [turn(1), raw.turns[1]] })!)).toBe(false)
    const called = onlineRoundFrom({ ...raw, belly: true, limit: 1, called: true })!
    expect(called.called).toBe(true)
    expect(canCallBelly(called)).toBe(false)
    expect(onlineRoundFrom(raw)!.called).toBeUndefined()
  })

  it('explains an old server that does not know Bauchstich', () => {
    const old = new OnlineError('data', 'Die Daten sind ungültig.')
    expect((actionError(old, 'belly') as OnlineError).code).toBe('update')
    expect(actionError(old, 'roll')).toBe(old)
  })
})
