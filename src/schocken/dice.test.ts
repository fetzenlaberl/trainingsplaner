import { describe, expect, it } from 'vitest'
import { emptyData, schockDataFrom } from './bank'
import { bookAndContinue, bookDiceRound, canKeep, cryptoDie, currentTurn, DEFAULT_DICE_RULES, diceRoundFrom, finishTurn, holdRound, isCovered, nextToUncover, previewDiceRound, roll, roundComplete, roundFits, roundThrows, sixesToTurn, startRound, turnSixes, uncoverNext, type DiceRound } from './dice'
import { createEvening, setBelly, toggleEntrant, undo, type Evening } from './evening'
import { SchockError } from './rules'

let n = 0
const id = (p: string) => `${p}${++n}`
const start = () => createEvening('e1', ['Anna', 'Ben', 'Cem'], 0, id, 1, undefined, '2026-12-17')
const pid = (e: Evening, name: string) => e.players.find((p) => p.name === name)!.id
/** Dice that come out in this order */
const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++]
}

describe('throwing in the app', () => {
  it('gives every player three throws, whatever the starter did', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    expect([r.order[0], r.limit]).toEqual([pid(e, 'Anna'), 3])
    r = roll(r, [], seq(6, 4, 2))
    expect(currentTurn(r)!.served).toBe(true)
    r = roll(r, [false, false, false], seq(5, 5, 3))
    r = finishTurn(r)
    expect([r.index, r.limit]).toEqual([1, 3])
    r = roll(r, [], seq(1, 2, 3))
    r = roll(r, [true, false, false], seq(1, 1))
    expect(r.index).toBe(1)
    r = roll(r, [], seq(1, 1))
    expect(r.turns[1]).toMatchObject({
      dice: [1, 1, 1],
      throws: 3,
      done: true,
      served: false,
    })
  })

  it('lets the player take all dice again in the 2nd and 3rd throw', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    r = roll(r, [], seq(1, 4, 6))
    r = roll(r, [true, false, false], seq(2, 3))
    expect(currentTurn(r)).toMatchObject({ dice: [1, 2, 3], kept: [true, false, false] })
    expect(canKeep(r, 0)).toBe(true)
    const all = roll(r, [false, false, false], seq(5, 5, 5))
    expect(all.turns[0]).toMatchObject({ dice: [5, 5, 5], kept: [false, false, false], throws: 3, served: true })
  })

  it('keeps dice aside for the rest of the turn and checks the keep rule', () => {
    const e = start()
    let r = startRound(e, { ...DEFAULT_DICE_RULES, keep: 'ones' })
    r = roll(r, [], seq(1, 4, 6))
    expect([canKeep(r, 0), canKeep(r, 1)]).toEqual([true, false])
    expect(() => roll(r, [false, true, false], seq(2, 2))).toThrow(SchockError)
    r = roll(r, [true, false, false], seq(1, 5))
    expect(currentTurn(r)!.dice).toEqual([1, 1, 5])
    expect(roll(r, [true, true, false], seq(3)).turns[0].dice).toEqual([1, 1, 3])
    expect(roll(r, [], seq(3, 3)).turns[0].dice).toEqual([1, 3, 3])
  })

  it('turns two sixes into a one and three sixes into two ones, then a throw is a must', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    r = roll(r, [], seq(6, 6, 3))
    expect(sixesToTurn(r)).toBe(1)
    r = turnSixes(r)
    expect(currentTurn(r)).toMatchObject({
      dice: [1, 6, 3],
      kept: [true, false, false],
      mustRoll: true,
    })
    expect(() => finishTurn(r)).toThrow(SchockError)
    expect(sixesToTurn(r)).toBe(0)
    r = roll(r, [], seq(1, 2))
    expect(currentTurn(r)?.dice ?? r.turns[0].dice).toEqual([1, 1, 2])

    let s = startRound(e, DEFAULT_DICE_RULES)
    s = roll(s, [], seq(6, 6, 6))
    expect(sixesToTurn(s)).toBe(2)
    s = turnSixes(s)
    expect(currentTurn(s)!.dice).toEqual([1, 1, 6])
    expect(sixesToTurn(startRound(e, { ...DEFAULT_DICE_RULES, turnSixes: false }))).toBe(0)
  })

  it('gives one throw each in a Bauchstich and counts every throw as served', () => {
    const e = setBelly(start(), true, 2)
    let r = startRound(e, DEFAULT_DICE_RULES)
    expect(r.limit).toBe(1)
    r = roll(roll(roll(r, [], seq(1, 1, 1)), [], seq(4, 5, 6)), [], seq(2, 2, 1))
    expect(roundComplete(r)).toBe(true)
    const booked = bookDiceRound({ ...e, diceRound: r }, 3, id)
    expect(booked.ledger.map((x) => [x.name, x.cents])).toEqual([
      ['Anna', 200],
      ['Cem', 100],
    ])
    expect(booked.ended).toBe(true)
  })

  it('books the finished round with the usual rules: worst gets the discs of the best', () => {
    let e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    r = roll(r, [], seq(1, 1, 6))
    r = finishTurn(r)
    r = finishTurn(roll(r, [], seq(6, 5, 2)))
    r = finishTurn(roll(r, [], seq(4, 5, 6)))
    expect(() => previewDiceRound(e, r, 2)).not.toThrow()
    e = { ...e, diceRound: r }
    expect(previewDiceRound(e, r, 2)).toBe('Ben bekommt 6 Scheiben aus der Mitte.')
    const booked = bookDiceRound(e, 2, id)
    expect([booked.middle, booked.players.map((p) => p.discs), booked.diceRound]).toEqual([7, [0, 6, 0], undefined])
    expect(booked.starterId).toBe(pid(e, 'Ben'))
    const back = undo(booked)
    expect(back.diceRound && roundComplete(back.diceRound)).toBe(true)
  })

  it('leaves open throws visible and covers only the last possible one until it is uncovered', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    r = roll(r, [], seq(1, 4, 6))
    r = roll(r, [true, false, false], seq(5, 2))
    r = roll(r, [true, true, false], seq(3))
    expect(r.turns[0]).toMatchObject({ dice: [1, 5, 3], earlier: [{ dice: [1, 4, 6], kept: [true, false, false] }, { dice: [1, 5, 2], kept: [true, true, false] }] })
    expect(isCovered(r, r.turns[0])).toBe(true)
    r = finishTurn(roll(r, [], seq(6, 5, 2)))
    expect(isCovered(r, r.turns[1])).toBe(false)
    expect(nextToUncover(r)).toBeNull()
    for (let i = 0; i < 3; i++) r = roll(r, [], seq(2, 2, 4))
    expect([r.revealed, nextToUncover(r)?.playerId]).toEqual([false, pid(e, 'Anna')])
    r = uncoverNext(r)
    expect([r.revealed, nextToUncover(r)?.playerId]).toEqual([false, pid(e, 'Cem')])
    // stored in between: the same player still has to uncover
    expect(diceRoundFrom(JSON.parse(JSON.stringify(r)), new Set(r.order))).toEqual(r)
    r = uncoverNext(r)
    expect(r.revealed).toBe(true)
  })

  it('uncovers the single throw of a Bauchstich at once', () => {
    let r = startRound(setBelly(start(), true, 2), DEFAULT_DICE_RULES)
    r = roll(r, [], seq(1, 4, 6))
    expect(isCovered(r, r.turns[0])).toBe(false)
    expect(nextToUncover(r)).toBeNull()
    for (let i = 0; i < 2; i++) r = roll(r, [], seq(2, 2, 4))
    expect(r.revealed).toBe(true)
  })

  it('opens at once when nobody has a covered throw', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    for (let i = 0; i < 3; i++) r = finishTurn(roll(r, [], seq(6, 4, i + 1)))
    expect(r.revealed).toBe(true)
    let open = startRound(e, { ...DEFAULT_DICE_RULES, hidden: false })
    for (let i = 0; i < 9; i++) open = roll(open, [], seq(6, 4, 1))
    expect(open.revealed).toBe(true)
  })

  it('books and starts the next round, waits at the end of a half, and Stop blocks everything', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    for (const d of [2, 3, 1]) r = finishTurn(roll(r, [], seq(6, 5, d)))
    const stopped = { ...e, diceRound: { ...r, paused: true } }
    expect(bookAndContinue(stopped, DEFAULT_DICE_RULES, 2, id)).toBe(stopped)
    const next = bookAndContinue({ ...e, diceRound: r }, DEFAULT_DICE_RULES, 2, id)
    expect([next.roundCount, next.diceRound?.order[0], next.diceRound?.index]).toEqual([1, next.starterId, 0])
    expect(() => roll({ ...next.diceRound!, paused: true }, [])).toThrow(SchockError)
    // taken back: the finished round waits instead of being booked again
    expect(holdRound(undo(next)).diceRound).toMatchObject({ paused: true, revealed: true })
    let out = startRound(e, DEFAULT_DICE_RULES)
    for (const d of [[1, 1, 1], [6, 5, 2], [6, 5, 3]]) out = finishTurn(roll(out, [], seq(...d)))
    const half = bookAndContinue({ ...e, diceRound: out }, DEFAULT_DICE_RULES, 2, id)
    expect([half.ended, half.diceRound]).toEqual([true, undefined])
  })

  it('decides equal throws by the order round the table', () => {
    const e = start()
    let r = startRound(e, DEFAULT_DICE_RULES)
    r = finishTurn(roll(r, [], seq(6, 4, 2)))
    r = finishTurn(roll(r, [], seq(2, 4, 6)))
    r = finishTurn(roll(r, [], seq(5, 5, 6)))
    expect(roundThrows(r).map((t) => t.roll)).toEqual(['642', '642', '655'])
    const booked = bookDiceRound({ ...e, diceRound: r }, 2, id)
    expect(booked.players.map((p) => p.discs)).toEqual([0, 1, 0])
  })

  it('notices when the table changed and the round does not fit any more', () => {
    let e = start()
    const r = startRound(e, DEFAULT_DICE_RULES)
    expect(roundFits(e, r)).toBe(true)
    e = setBelly(e, true, 2)
    expect(roundFits(e, r)).toBe(false)
    const nobody = createEvening('e2', ['A', 'B'], 0, id, 1)
    expect(() => toggleEntrant(nobody, nobody.players[0].id, 2)).toThrow(SchockError)
  })

  it('stores the round with the evening and drops broken rounds', () => {
    const e = start()
    let r: DiceRound = startRound(e, { ...DEFAULT_DICE_RULES, hidden: false })
    r = roll(r, [], seq(3, 2, 1))
    const data = schockDataFrom(
      JSON.parse(
        JSON.stringify({
          ...emptyData(),
          evening: { ...e, diceMode: true, diceRound: r },
          diceRules: { maxThrows: 2, keep: 'ones' },
        }),
      ),
    )
    expect(data.evening?.diceRound).toEqual(r)
    expect(data.evening?.diceMode).toBe(true)
    expect(data.diceRules).toEqual({
      ...DEFAULT_DICE_RULES,
      maxThrows: 2,
      keep: 'ones',
    })
    const ids = new Set(e.players.map((p) => p.id))
    expect(diceRoundFrom({ ...r, order: ['x', 'y'] }, ids)).toBeUndefined()
    expect(
      diceRoundFrom(
        {
          ...r,
          turns: r.turns.map((t, i) => (i ? t : { ...t, dice: [9, 9, 9] })),
        },
        ids,
      ),
    ).toBeUndefined()
  })

  it('rolls fair dice from crypto random numbers', () => {
    const seen = new Set(Array.from({ length: 300 }, cryptoDie))
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6])
  })
})
