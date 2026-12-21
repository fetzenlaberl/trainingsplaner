// One Schocken evening at the table: real dice, the app keeps the discs, halves, final, the round
// log and the cash book. Rules: 13 discs; the loser of a round (worst throw) gets as many discs as
// the best throw is worth – from the middle while there are some, then from the best thrower.
// A half is lost with all 13 discs (or at once with "Schock aus"). Different losers of both halves
// play a final with 13 discs; the same loser of both halves loses the game without final.
// Equal throws: the one revealed first wins (reveal order). The loser of a round starts the next.

import type { DiceRound } from './dice'
import type { SchockOnline } from './online'
import type { DiceStat } from './eveningStats'
import { DEFAULT_PENALTIES, penaltyOf, SchockError, throwValue, type Penalties } from './rules'

export const DISCS = 13
const MAX_HISTORY = 40

export interface SchockPlayer {
  id: string
  name: string
  discs: number
  /** Lost rounds, halves ("dicke Scheibe"), games, own Schock aus */
  rounds: number
  halves: number
  games: number
  shocks: number
  /** Not at the table any more (kept for the cash book and the statistics) */
  away?: boolean
}

export type Fund = 'sau' | 'drinks'

export interface CashEntry {
  id: string
  playerId: string
  /** Name at the time of booking (stays readable in later evenings) */
  name: string
  reason: string
  cents: number
  paid: boolean
  fund: Fund
  /** Drinks round taken (only fund "drinks") */
  consumed?: boolean
  date: string
  paidDate?: string
}

export interface SchockThrow {
  playerId: string
  roll: string
  /** All three dice in one throw ("aus der Hand") */
  served?: boolean
}

export interface RoundInput {
  bestId: string
  worstId: string
  roll: string
  served?: boolean
  /** Further throws entered (for penalties and equal throws) */
  extras: SchockThrow[]
}

export interface Evening {
  id: string
  date: string
  players: SchockPlayer[]
  middle: number
  half: 1 | 2
  game: number
  phase: 'half' | 'final'
  starterId: string
  /** Section finished (half or final lost) */
  ended: boolean
  /** Losers of the halves of this game */
  losers: string[]
  finalPlayers: string[]
  /** Players without discs who throw along this round */
  entrants: string[]
  /** Order in which the throws were revealed (decides equal throws) */
  revealOrder: string[]
  /** "Bauchstich": everybody exactly one throw, all served */
  belly: boolean
  gameLoser?: string
  roundCount: number
  ledger: CashEntry[]
  log: string[]
  penalties: Penalties
  /** Snapshots for undo (JSON of the evening without history) */
  history: string[]
  /** Rounds are thrown with dice in the app (phase O1) instead of entered */
  diceMode?: boolean
  /** The round being thrown in the app (stored at every throw, so a reload cannot throw again) */
  diceRound?: DiceRound
  /** Online table of this evening (phase O2; host key only on this device) */
  online?: SchockOnline
  /** What each player threw in the app (phase O4, counted when a dice round is booked) */
  diceStats?: Record<string, DiceStat>
  createdAt: number
  updatedAt: number
}

const pad = (n: number) => String(n).padStart(2, '0')
export const todayText = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function createEvening(id: string, names: string[], starterIndex: number, newId: (p: string) => string, now: number, penalties: Penalties = DEFAULT_PENALTIES, date = todayText()): Evening {
  const clean = names.map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean)
  if (clean.length < 2) throw new SchockError('Mindestens zwei Namen eintragen.')
  if (new Set(clean.map((n) => n.toLocaleLowerCase('de'))).size !== clean.length) throw new SchockError('Jeder Name nur einmal.')
  const players = clean.map((name) => ({ id: newId('sp'), name, discs: 0, rounds: 0, halves: 0, games: 0, shocks: 0 }))
  const starter = players[Math.min(Math.max(0, starterIndex), players.length - 1)]
  return {
    id,
    date,
    players,
    middle: DISCS,
    half: 1,
    game: 1,
    phase: 'half',
    starterId: starter.id,
    ended: false,
    losers: [],
    finalPlayers: [],
    entrants: [],
    revealOrder: [],
    belly: false,
    roundCount: 0,
    ledger: [],
    log: [],
    penalties: { ...penalties },
    history: [],
    createdAt: now,
    updatedAt: now,
  }
}

export const playerName = (e: Evening, id: string) => e.players.find((p) => p.id === id)?.name ?? '?'
const discsOf = (e: Evening, id: string) => e.players.find((p) => p.id === id)?.discs ?? 0

/** Players allowed in this section (in the final only the final players). */
export const eligible = (e: Evening) => e.players.filter((p) => !p.away && (e.phase !== 'final' || e.finalPlayers.includes(p.id))).map((p) => p.id)

/** Players in the current round: while discs are in the middle everybody, then only those with discs (plus entrants). */
export const activeIds = (e: Evening) => eligible(e).filter((id) => e.middle > 0 || discsOf(e, id) > 0 || e.entrants.includes(id))

/** Throwing order from the starter round the table. */
export function throwOrder(e: Evening): string[] {
  const ids = e.players.filter((p) => !p.away).map((p) => p.id)
  const start = Math.max(0, ids.indexOf(e.starterId))
  const active = activeIds(e)
  return [...ids.slice(start), ...ids.slice(0, start)].filter((id) => active.includes(id))
}

/** Players without discs who may still throw along this round. */
export function joinable(e: Evening): string[] {
  if (e.ended) return []
  return e.players
    .filter((p) => p.discs === 0)
    .map((p) => p.id)
    .filter((id) => (e.middle === 0 && eligible(e).includes(id)) || (e.phase === 'final' && !e.losers.includes(id) && (!e.finalPlayers.includes(id) || e.entrants.includes(id))))
}

const snapshot = (e: Evening) => [...e.history, JSON.stringify({ ...e, history: [] })].slice(-MAX_HISTORY)

/** Takes a player without discs into the round (or out again). */
export function toggleEntrant(e: Evening, id: string, now: number): Evening {
  if (!joinable(e).includes(id)) throw new SchockError('Nur Spieler ohne Scheiben können zusätzlich mitwürfeln.')
  const n: Evening = { ...e, history: snapshot(e), updatedAt: now }
  if (e.entrants.includes(id)) {
    if (e.revealOrder.includes(id)) throw new SchockError('Wer schon aufgedeckt hat, bleibt diese Runde dabei.')
    n.entrants = e.entrants.filter((x) => x !== id)
    if (e.phase === 'final' && !e.losers.includes(id)) n.finalPlayers = e.finalPlayers.filter((x) => x !== id)
  } else {
    n.entrants = [...e.entrants, id]
    if (e.phase === 'final' && !e.finalPlayers.includes(id)) n.finalPlayers = [...e.finalPlayers, id]
  }
  return n
}

export function setRevealed(e: Evening, order: string[], now: number): Evening {
  const active = activeIds(e)
  const clean = order.filter((id, i) => active.includes(id) && order.indexOf(id) === i)
  if (e.belly && clean.length && clean[0] !== e.starterId) throw new SchockError('Beim Bauchstich deckt der Starter zuerst auf.')
  return { ...e, revealOrder: clean, updatedAt: now }
}

export const setBelly = (e: Evening, belly: boolean, now: number): Evening => ({ ...e, belly, history: snapshot(e), updatedAt: now })

/** > 0 when a is better than b; equal throws: revealed first is better. */
export function compareThrows(e: Evening, a: SchockThrow, b: SchockThrow): number {
  const d = throwValue(a.roll).rank - throwValue(b.roll).rank
  if (d || a.playerId === b.playerId) return d
  const ai = e.revealOrder.indexOf(a.playerId)
  const bi = e.revealOrder.indexOf(b.playerId)
  if (ai < 0 || bi < 0) throw new SchockError('Gleiche Würfe: bitte die Reihenfolge des Aufdeckens antippen.')
  return bi - ai
}

/** Best and worst among the entered throws (needs the reveal order for equal throws). */
export function resolveThrows(e: Evening, throws: SchockThrow[]): { best: SchockThrow; worst: SchockThrow } {
  if (throws.length < 2) throw new SchockError('Mindestens zwei Würfe eintragen.')
  const sorted = [...throws].sort((a, b) => compareThrows(e, b, a))
  return { best: sorted[0], worst: sorted[sorted.length - 1] }
}

const servedOf = (e: Evening, t: SchockThrow) => !!t.served || e.belly

function check(e: Evening, r: RoundInput): SchockThrow[] {
  if (e.ended) throw new SchockError('Dieser Abschnitt ist beendet.')
  const active = activeIds(e)
  if (r.bestId === r.worstId || !active.includes(r.bestId) || !active.includes(r.worstId)) throw new SchockError('Zwei verschiedene Spieler der Runde wählen.')
  if (e.belly && e.revealOrder.length && e.revealOrder[0] !== e.starterId) throw new SchockError('Beim Bauchstich deckt der Starter zuerst auf.')
  const throws: SchockThrow[] = [{ playerId: r.bestId, roll: r.roll, served: r.served }, ...r.extras]
  if (new Set(throws.map((t) => t.playerId)).size !== throws.length) throw new SchockError('Jeden Spieler nur einmal je Runde eintragen.')
  for (const t of throws) {
    if (!active.includes(t.playerId)) throw new SchockError('Spieler ohne Scheiben zuerst für diese Runde aufnehmen.')
    throwValue(t.roll)
    if (compareThrows(e, t, throws[0]) > 0) throw new SchockError(`${playerName(e, t.playerId)} hat einen besseren Wurf – „Besten und Schlechtesten bestimmen“ nutzen.`)
  }
  const worst = throws.find((t) => t.playerId === r.worstId)
  if (worst && throws.some((t) => compareThrows(e, t, worst) < 0)) throw new SchockError(`Ein eingetragener Wurf ist schlechter als der von ${playerName(e, r.worstId)}.`)
  return throws
}

/** What booking the round would do, as a sentence (or the reason why it cannot be booked). */
export function preview(e: Evening, r: RoundInput): string {
  const throws = check(e, r)
  const v = throwValue(r.roll)
  const worst = playerName(e, r.worstId)
  const action =
    v.key === '111'
      ? `${worst} verliert sofort ${e.phase === 'final' ? 'das Finale' : `die ${e.half}. Hälfte`}.`
      : `${worst} bekommt ${Math.min(v.discs, e.middle || discsOf(e, r.bestId))} Scheibe${Math.min(v.discs, e.middle || discsOf(e, r.bestId)) === 1 ? '' : 'n'} ${e.middle ? 'aus der Mitte' : `von ${playerName(e, r.bestId)}`}.`
  const fines = throws.flatMap((t) => {
    const c = penaltyOf(throwValue(t.roll), servedOf(e, t), e.penalties)
    return c ? [`${playerName(e, t.playerId)} zahlt ${(c / 100).toLocaleString('de-AT')} €`] : []
  })
  return fines.length ? `${action} ${fines.join(', ')}.` : action
}

function addFine(n: Evening, playerId: string, reason: string, cents: number, fund: Fund = 'sau', id: string) {
  n.ledger = [...n.ledger, { id, playerId, name: playerName(n, playerId), reason, cents, paid: false, fund, date: n.date }]
}

/** Books a round: discs move, penalties are booked, the section may end. */
export function bookRound(e: Evening, r: RoundInput, now: number, newId: (p: string) => string): Evening {
  const throws = check(e, r)
  const v = throwValue(r.roll)
  const n: Evening = { ...e, players: e.players.map((p) => ({ ...p })), history: snapshot(e), updatedAt: now, roundCount: e.roundCount + 1 }
  const player = (id: string) => n.players.find((p) => p.id === id)!
  player(r.worstId).rounds++
  for (const t of throws) {
    const tv = throwValue(t.roll)
    const cents = penaltyOf(tv, servedOf(e, t), e.penalties)
    if (cents) addFine(n, t.playerId, `${tv.name}${tv.key === '111' && servedOf(e, t) ? ' · aus der Hand' : ''}`, cents, 'sau', newId('se'))
    if (tv.key === '111') player(t.playerId).shocks++
  }
  if (v.key === '111') {
    n.middle = 0
    for (const p of n.players) p.discs = 0
    player(r.worstId).discs = DISCS
  } else {
    const count = Math.min(v.discs, n.middle || player(r.bestId).discs)
    if (n.middle) n.middle -= count
    else player(r.bestId).discs -= count
    player(r.worstId).discs += count
  }
  const section = e.phase === 'final' ? 'Finale' : `${e.half}. Hälfte`
  n.log = [
    ...e.log,
    `Partie ${e.game} · ${section}: ${preview(e, r)} Würfe: ${throws.map((t) => `${playerName(e, t.playerId)} ${t.roll}${servedOf(e, t) ? ' (aus der Hand)' : ''}`).join(', ')}${e.entrants.length ? ` · mitgewürfelt: ${e.entrants.map((id) => playerName(e, id)).join(', ')}` : ''}`,
  ]
  n.starterId = r.worstId
  n.belly = false
  n.entrants = []
  n.revealOrder = []
  if (player(r.worstId).discs === DISCS) {
    n.ended = true
    if (n.phase === 'final') {
      n.gameLoser = r.worstId
      player(r.worstId).games++
    } else {
      player(r.worstId).halves++
      n.losers = [...n.losers, r.worstId]
      if (n.half === 2 && n.losers[0] === n.losers[1]) {
        n.gameLoser = r.worstId
        player(r.worstId).games++
      }
    }
  }
  assertDiscs(n)
  return n
}

/** Both halves lost by different players: a final follows. */
export const needsFinal = (e: Evening) => e.phase !== 'final' && e.half === 2 && e.ended && e.losers.length === 2 && e.losers[0] !== e.losers[1]

/**
 * Changes who sits at the table, only between two games. `names` is the new seating order;
 * players not listed go "away" (their cash and statistics stay), new names are added, an
 * earlier player coming back is reactivated.
 */
export function setTable(e: Evening, names: string[], now: number, newId: (p: string) => string): Evening {
  const gameDone = e.ended && (e.phase === 'final' || (e.half === 2 && !needsFinal(e)))
  if (!gameDone) throw new SchockError('Spieler lassen sich nur zwischen zwei Partien ändern.')
  if (e.online) throw new SchockError('Erst den Online-Tisch schließen, dann die Spieler ändern.')
  const clean = names.map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean)
  if (clean.length < 2) throw new SchockError('Mindestens zwei Namen eintragen.')
  const key = (n: string) => n.toLocaleLowerCase('de')
  if (new Set(clean.map(key)).size !== clean.length) throw new SchockError('Jeder Name nur einmal.')
  const used = new Set<string>()
  const seated: SchockPlayer[] = clean.map((name) => {
    const old = e.players.find((p) => key(p.name) === key(name))
    if (old) {
      used.add(old.id)
      const { away: _away, ...rest } = old
      return { ...rest, name: old.name }
    }
    return { id: newId('sp'), name, discs: 0, rounds: 0, halves: 0, games: 0, shocks: 0 }
  })
  const gone = e.players.filter((p) => !used.has(p.id)).map((p) => ({ ...p, away: true }))
  const players = [...seated, ...gone]
  const starterId = seated.some((p) => p.id === e.starterId) ? e.starterId : seated[0].id
  return { ...e, players, starterId, history: snapshot(e), updatedAt: now }
}

/** After a finished section: second half, final or the next game. */
export function nextSection(e: Evening, now: number): Evening {
  if (!e.ended) throw new SchockError('Dieser Abschnitt läuft noch.')
  const n: Evening = { ...e, players: e.players.map((p) => ({ ...p, discs: 0 })), history: snapshot(e), updatedAt: now, middle: DISCS, ended: false, belly: false, entrants: [], revealOrder: [] }
  if (needsFinal(e)) {
    n.phase = 'final'
    n.finalPlayers = [...e.losers]
  } else if (e.phase === 'final' || e.half === 2) {
    n.game = e.game + 1
    n.half = 1
    n.phase = 'half'
    n.losers = []
    n.finalPlayers = []
    delete n.gameLoser
  } else n.half = 2
  return n
}

export function undo(e: Evening): Evening {
  if (!e.history.length) return e
  const prev = JSON.parse(e.history[e.history.length - 1]) as Evening
  return { ...prev, history: e.history.slice(0, -1) }
}

export function assertDiscs(e: Evening) {
  const sum = e.middle + e.players.reduce((a, p) => a + p.discs, 0)
  if (sum !== DISCS || e.middle < 0 || e.players.some((p) => p.discs < 0)) throw new SchockError('Die Scheiben ergeben nicht 13.')
}

// ---------------------------------------------------------------- cash book of the evening

export function addEntry(e: Evening, entry: Omit<CashEntry, 'id' | 'name' | 'paid' | 'date'> & { date?: string }, id: string, now: number): Evening {
  if (!Number.isSafeInteger(entry.cents) || entry.cents <= 0) throw new SchockError('Einen Betrag über 0 eintragen.')
  if (!e.players.some((p) => p.id === entry.playerId)) throw new SchockError('Spieler wählen.')
  const reason = entry.reason.trim().slice(0, 160)
  if (!reason) throw new SchockError('Einen Grund eintragen.')
  return { ...e, history: snapshot(e), ledger: [...e.ledger, { ...entry, reason, id, name: playerName(e, entry.playerId), paid: false, date: entry.date || e.date }], updatedAt: now }
}

export function changeEntry(e: Evening, id: string, change: Partial<Pick<CashEntry, 'paid' | 'consumed' | 'fund'>>, now: number, today = todayText()): Evening {
  return {
    ...e,
    history: snapshot(e),
    ledger: e.ledger.map((x) => {
      if (x.id !== id) return x
      const next: CashEntry = { ...x, ...change }
      if (change.paid === true && !x.paid) next.paidDate = today
      if (change.paid === false) delete next.paidDate
      if (next.fund !== 'drinks') delete next.consumed
      return next
    }),
    updatedAt: now,
  }
}

export const removeEntry = (e: Evening, id: string, now: number): Evening => ({ ...e, history: snapshot(e), ledger: e.ledger.filter((x) => x.id !== id), updatedAt: now })

// ---------------------------------------------------------------- evening table

export interface EveningRow {
  id: string
  name: string
  rounds: number
  halves: number
  games: number
  shocks: number
  open: number
  paid: number
}

/** Per player: lost rounds, halves, games, Schock aus and cash (open/paid), most lost rounds first. */
export function eveningTable(e: Evening): EveningRow[] {
  return e.players
    .map((p) => {
      const own = e.ledger.filter((x) => x.playerId === p.id)
      return { id: p.id, name: p.name, rounds: p.rounds, halves: p.halves, games: p.games, shocks: p.shocks, open: own.filter((x) => !x.paid).reduce((a, x) => a + x.cents, 0), paid: own.filter((x) => x.paid).reduce((a, x) => a + x.cents, 0) }
    })
    .sort((a, b) => b.rounds - a.rounds || b.halves - a.halves || a.name.localeCompare(b.name, 'de'))
}
