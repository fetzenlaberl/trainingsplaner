// Schocken with dice in the app (phase O1): the device passes round the table, every player rolls
// on screen. The rules of the throws (limit, keeping dice, turning sixes, hidden until revealed)
// live here; who wins and how many discs move is decided by evening.ts as before: a finished
// round becomes the reveal order plus the list of throws for resolveThrows/bookRound.

import { bookRound, preview, resolveThrows, setRevealed, throwOrder, type Evening, type RoundInput, type SchockThrow } from './evening'
import { SchockError } from './rules'
import { addDiceStats } from './eveningStats'

export type KeepRule = 'any' | 'ones'

export interface DiceRules {
  /** Throws per player, 1–3 */
  maxThrows: number
  /** The starter's number of throws is the limit for everybody else */
  starterSetsLimit: boolean
  /** Which dice may be put aside: any or only ones */
  keep: KeepRule
  /** Two sixes from one throw may become a one, three sixes two ones */
  turnSixes: boolean
  /** The last possible throw of a turn stays covered until its player uncovers it */
  hidden: boolean
}

export const DEFAULT_DICE_RULES: DiceRules = {
  maxThrows: 3,
  starterSetsLimit: true,
  keep: 'any',
  turnSixes: true,
  hidden: true,
}

/** An open throw before the current one, with the dice put aside for the next throw. */
export interface EarlierThrow {
  dice: number[]
  kept: boolean[]
}

export interface DiceTurn {
  playerId: string
  /** Three dice 1–6 (0 = not thrown yet) */
  dice: number[]
  /** Put aside (stay until the end of the turn) */
  kept: boolean[]
  throws: number
  /** The last throw rolled all three dice ("aus der Hand") */
  served: boolean
  done: boolean
  /** Sixes were turned: the turn must throw again before it can end */
  mustRoll?: boolean
  /** The throws before the current one (everybody may see them) */
  earlier?: EarlierThrow[]
  /** The covered last throw was uncovered by its player */
  shown?: boolean
}

export interface DiceRound {
  /** Throwing order (= reveal order) from the starter */
  order: string[]
  /** Throws allowed per player in this round */
  limit: number
  belly: boolean
  turns: DiceTurn[]
  /** Position of the player throwing now (order.length = all done) */
  index: number
  revealed: boolean
  rules: DiceRules
  /** "Stop" was pressed: nobody throws and nothing is booked until "Weiter" */
  paused?: boolean
}

/** One die 1–6 from the browser's crypto random numbers (no modulo bias). */
export function cryptoDie(): number {
  const buf = new Uint8Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < 252) return (buf[0] % 6) + 1
  }
}

const clampThrows = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 3 ? n : DEFAULT_DICE_RULES.maxThrows)

export function diceRulesFrom(v: unknown): DiceRules {
  const r = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  return {
    maxThrows: clampThrows(r.maxThrows),
    starterSetsLimit: typeof r.starterSetsLimit === 'boolean' ? r.starterSetsLimit : DEFAULT_DICE_RULES.starterSetsLimit,
    keep: r.keep === 'ones' ? 'ones' : 'any',
    turnSixes: typeof r.turnSixes === 'boolean' ? r.turnSixes : DEFAULT_DICE_RULES.turnSixes,
    hidden: typeof r.hidden === 'boolean' ? r.hidden : DEFAULT_DICE_RULES.hidden,
  }
}

/** A new round for the current evening: order from the starter, Bauchstich = one throw each. */
export function startRound(e: Evening, rules: DiceRules): DiceRound {
  if (e.ended) throw new SchockError('Dieser Abschnitt ist beendet.')
  const order = throwOrder(e)
  if (order.length < 2) throw new SchockError('Mindestens zwei Spieler müssen würfeln.')
  return {
    order,
    limit: e.belly ? 1 : 3,
    belly: e.belly,
    turns: order.map((playerId) => ({
      playerId,
      dice: [0, 0, 0],
      kept: [false, false, false],
      throws: 0,
      served: false,
      done: false,
    })),
    index: 0,
    revealed: false,
    rules: { ...rules },
  }
}

export const currentTurn = (r: DiceRound): DiceTurn | null => r.turns[r.index] ?? null
export const roundComplete = (r: DiceRound) => r.turns.every((t) => t.done)
export const roundStarted = (r: DiceRound) => r.turns.some((t) => t.throws > 0)

/** The stored round still belongs to the evening as it is now (same players, order, Bauchstich). */
export function roundFits(e: Evening, r: DiceRound | undefined): r is DiceRound {
  if (!r || e.ended) return false
  const order = throwOrder(e)
  return r.belly === e.belly && r.order.length === order.length && r.order.every((id, i) => id === order[i])
}

/**
 * Dice the player may toggle before the next throw: a die lying aside can always be taken again
 * (all dice may be thrown in the 2nd and 3rd throw); a loose die may be put aside if the keep rule allows.
 */
export function canKeep(r: DiceRound, i: number): boolean {
  const t = currentTurn(r)
  if (!t || t.done || t.throws === 0 || t.throws >= r.limit) return false
  return t.kept[i] || r.rules.keep === 'any' || t.dice[i] === 1
}

function replaceTurn(r: DiceRound, t: DiceTurn): DiceRound {
  return { ...r, turns: r.turns.map((x, i) => (i === r.index ? t : x)) }
}

/** Open to everybody once all have thrown and no throw lies under a cup any more. */
const openIfDone = (r: DiceRound): DiceRound => (roundComplete(r) && !nextToUncover(r) ? { ...r, revealed: true } : r)

function endTurn(r: DiceRound, t: DiceTurn): DiceRound {
  const done = replaceTurn(r, { ...t, done: true, mustRoll: undefined })
  // everybody has all their throws: the starter no longer limits the others
  return openIfDone({ ...done, index: r.index + 1 })
}

/** The throw lies under the cup: last possible throw, not uncovered yet. Who stops earlier leaves an open throw.
 * Bauchstich (one throw) is never covered: the player who calls it uncovers at once. */
export const isCovered = (r: Pick<DiceRound, 'rules' | 'revealed' | 'limit'> & { belly?: boolean }, t: DiceTurn) =>
  r.rules.hidden && !r.belly && !r.revealed && t.done && t.throws >= r.limit && !t.shown

/** Whose turn it is to uncover (order of throwing) once everybody has thrown; null = nothing to uncover. */
export function nextToUncover<T extends DiceTurn>(r: Pick<DiceRound, 'rules' | 'revealed' | 'limit'> & { belly?: boolean } & { turns: T[] }): T | null {
  return r.turns.every((t) => t.done) ? (r.turns.find((t) => isCovered(r, t)) ?? null) : null
}

function notPaused(r: DiceRound) {
  if (r.paused) throw new SchockError('Gerade ist Stop – erst „Weiter“ drücken.')
}

/**
 * Throws the dice that are not aside. `keep` says which dice lie aside for this throw: `true` = aside,
 * `false` = thrown again (also a die that lay aside before, so all dice can be taken), missing = as before.
 * The turn ends by itself when the limit is reached.
 */
export function roll(r: DiceRound, keep: boolean[], die: () => number = cryptoDie): DiceRound {
  notPaused(r)
  const t = currentTurn(r)
  if (!t || t.done) throw new SchockError('Diese Runde ist fertig gewürfelt.')
  if (t.throws >= r.limit) throw new SchockError('Keine Würfe mehr – „Fertig“ drücken.')
  const kept = t.kept.map((k, i) => t.throws > 0 && (keep[i] === undefined ? k : !!keep[i]))
  kept.forEach((k, i) => {
    if (k && !t.kept[i] && !canKeep(r, i)) throw new SchockError('Beiseitelegen dürft ihr nur Einser.')
  })
  if (kept.every(Boolean)) throw new SchockError('Alle Würfel liegen schon – „Fertig“ drücken.')
  const dice = t.dice.map((d, i) => (kept[i] ? d : die()))
  if (dice.some((d) => !Number.isInteger(d) || d < 1 || d > 6)) throw new SchockError('Würfel kaputt.')
  const next: DiceTurn = {
    ...t,
    dice,
    kept,
    throws: t.throws + 1,
    served: !kept.some(Boolean),
    mustRoll: undefined,
    ...(t.throws > 0 ? { earlier: [...(t.earlier ?? []), { dice: t.dice, kept }] } : {}),
  }
  return next.throws >= r.limit ? endTurn(r, next) : replaceTurn(r, next)
}

/** How many sixes of the last throw can be turned into ones now (0 = none). */
export function sixesToTurn(r: DiceRound): number {
  const t = currentTurn(r)
  if (!r.rules.turnSixes || !t || t.done || t.mustRoll || t.throws === 0 || t.throws >= r.limit) return 0
  const sixes = t.dice.filter((d, i) => d === 6 && !t.kept[i]).length
  return sixes === 3 ? 2 : sixes === 2 ? 1 : 0
}

/** Two sixes → one one (aside), three sixes → two ones; the other six must be thrown again. */
export function turnSixes(r: DiceRound): DiceRound {
  notPaused(r)
  const ones = sixesToTurn(r)
  if (!ones) throw new SchockError('Tauschen geht nur mit zwei oder drei Sechsern aus dem letzten Wurf.')
  const t = currentTurn(r)!
  const dice = [...t.dice]
  const kept = [...t.kept]
  let left = ones
  dice.forEach((d, i) => {
    if (left && d === 6 && !kept[i]) {
      dice[i] = 1
      kept[i] = true
      left--
    }
  })
  return replaceTurn(r, { ...t, dice, kept, served: false, mustRoll: true })
}

/** Stops throwing; the starter's number of throws becomes the limit for the others. */
export function finishTurn(r: DiceRound): DiceRound {
  notPaused(r)
  const t = currentTurn(r)
  if (!t || t.done) throw new SchockError('Diese Runde ist fertig gewürfelt.')
  if (!t.throws) throw new SchockError('Erst einmal würfeln.')
  if (t.mustRoll) throw new SchockError('Nach dem Tauschen noch einmal würfeln.')
  return endTurn(r, t)
}

/** The next player lifts the cup; after the last one the round is revealed. */
export function uncoverNext(r: DiceRound): DiceRound {
  notPaused(r)
  if (!roundComplete(r)) throw new SchockError('Es haben noch nicht alle gewürfelt.')
  const next = nextToUncover(r)
  return openIfDone({ ...r, turns: r.turns.map((t) => (t === next ? { ...t, shown: true } : t)) })
}

/** The throw of a turn as text, highest die first ("641"). */
export const turnRoll = (t: DiceTurn) => [...t.dice].sort((a, b) => b - a).join('')

/** All throws of a finished round in reveal order. */
export function roundThrows(r: DiceRound): SchockThrow[] {
  if (!roundComplete(r)) throw new SchockError('Es haben noch nicht alle gewürfelt.')
  return r.turns.map((t) => ({
    playerId: t.playerId,
    roll: turnRoll(t),
    served: t.served,
  }))
}

/** The evening with the reveal order of the round and the input bookRound needs. */
export function diceRoundInput(e: Evening, r: DiceRound, now: number): { evening: Evening; input: RoundInput } {
  if (!roundFits(e, r)) throw new SchockError('Die Runde passt nicht mehr zum Spielstand – bitte neu starten.')
  const throws = roundThrows(r)
  const evening = setRevealed(e, r.order, now)
  const { best, worst } = resolveThrows(evening, throws)
  return {
    evening,
    input: {
      bestId: best.playerId,
      worstId: worst.playerId,
      roll: best.roll,
      served: best.served,
      extras: throws.filter((t) => t.playerId !== best.playerId),
    },
  }
}

/** What booking the finished round would do (sentence of evening.preview). */
export function previewDiceRound(e: Evening, r: DiceRound, now: number): string {
  const { evening, input } = diceRoundInput(e, r, now)
  return preview(evening, input)
}

/** Books the finished round with the usual rules and clears it. Undo brings the finished round back. */
export function bookDiceRound(e: Evening, now: number, newId: (p: string) => string): Evening {
  if (!e.diceRound) throw new SchockError('Keine Runde gewürfelt.')
  const { evening, input } = diceRoundInput(e, e.diceRound, now)
  const booked = bookRound(evening, input, now, newId)
  const rest = { ...booked, diceStats: addDiceStats(e.diceStats, e.diceRound) }
  delete rest.diceRound
  return rest
}

/** Books the finished round and starts the next one at once, unless a half or the game is over. */
export function bookAndContinue(e: Evening, rules: DiceRules, now: number, newId: (p: string) => string): Evening {
  if (e.diceRound?.paused) return e
  const booked = bookDiceRound(e, now, newId)
  return booked.ended ? booked : { ...booked, diceRound: startRound(booked, rules) }
}

/** After "Rückgängig" a finished round is back: it waits with "Stop" instead of being booked again by itself. */
export const holdRound = (e: Evening): Evening => (e.diceRound && roundComplete(e.diceRound) ? { ...e, diceRound: { ...e.diceRound, paused: true } } : e)

const threeDice = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 && v.every((d) => Number.isInteger(d) && d >= 1 && d <= 6)

/** Reads the open throws before the current one (broken ones are left out). */
export function earlierFrom(v: unknown): EarlierThrow[] | undefined {
  if (!Array.isArray(v)) return undefined
  const list = v
    .filter((x): x is { dice: number[]; kept?: unknown } => !!x && typeof x === 'object' && threeDice((x as { dice?: unknown }).dice))
    .slice(0, 2)
    .map((x) => ({ dice: [...x.dice], kept: [0, 1, 2].map((i) => Array.isArray(x.kept) && x.kept[i] === true) }))
  return list.length ? list : undefined
}

/** Loads a stored round; anything broken drops the round (it is started again). */
export function diceRoundFrom(v: unknown, ids: Set<string>): DiceRound | undefined {
  if (!v || typeof v !== 'object') return undefined
  const r = v as Record<string, unknown>
  if (!Array.isArray(r.order) || !Array.isArray(r.turns) || r.order.length < 2 || r.turns.length !== r.order.length) return undefined
  const order = r.order.filter((id): id is string => typeof id === 'string' && ids.has(id))
  if (order.length !== r.order.length || new Set(order).size !== order.length) return undefined
  const rules = diceRulesFrom(r.rules)
  const limit = clampThrows(r.limit)
  const turns: DiceTurn[] = []
  for (let i = 0; i < order.length; i++) {
    const t = r.turns[i] as Record<string, unknown> | null
    if (!t || typeof t !== 'object' || t.playerId !== order[i] || !Array.isArray(t.dice) || !Array.isArray(t.kept)) return undefined
    const throws = typeof t.throws === 'number' && Number.isInteger(t.throws) && t.throws >= 0 && t.throws <= 3 ? t.throws : -1
    const dice = t.dice.map((d) => (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6 ? d : -1))
    if (throws < 0 || dice.length !== 3 || t.kept.length !== 3 || dice.some((d) => d < 0 || throws > 0 !== d > 0)) return undefined
    turns.push({
      playerId: order[i],
      dice,
      kept: t.kept.map((k) => k === true),
      throws,
      served: t.served === true,
      done: t.done === true && throws > 0,
      ...(t.mustRoll === true ? { mustRoll: true } : {}),
      ...(earlierFrom(t.earlier) ? { earlier: earlierFrom(t.earlier) } : {}),
      ...(t.shown === true ? { shown: true } : {}),
    })
  }
  const index = turns.findIndex((t) => !t.done)
  if (index >= 0 && turns.slice(index).some((t) => t.done)) return undefined
  return openIfDone({
    order,
    limit,
    belly: r.belly === true,
    turns,
    index: index < 0 ? turns.length : index,
    revealed: r.revealed === true && index < 0,
    rules,
    ...(r.paused === true ? { paused: true } : {}),
  })
}
