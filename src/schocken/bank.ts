// The lasting cash of the Schocken table: the "Sau" (paid penalties plus deposits, minus
// withdrawals and transfers), the players' fund (filled by transfers from the Sau) and the drinks
// fund (bought-off rounds). Booked evenings are archived here with their cash entries and results.

import { diceRoundFrom, diceRulesFrom, type DiceRules } from './dice'
import { diceStatsFrom } from './eveningStats'
import { schockOnlineFrom, type SchockOnline } from './online'
import { DEFAULT_PENALTIES, SchockError, type Penalties } from './rules'
import { type CashEntry, type Evening, type Fund, createEvening, eveningTable } from './evening'

export type MovementKind = 'deposit' | 'withdrawal' | 'transfer'

export interface Movement {
  id: string
  kind: MovementKind
  cents: number
  date: string
  reason: string
  /** Cancelled (stays visible in the log) */
  reversed?: boolean
}

export interface PastEvening {
  id: string
  date: string
  rows: { name: string; rounds: number; halves: number; games: number; shocks: number }[]
}

/** A frozen cash status ("Kassenabschluss"): the balances at that moment were zeroed. */
export interface CashArchive {
  id: string
  date: string
  /** Balances in cents that were archived and set back to 0 */
  sau: number
  players: number
  drinks: number
  /** Still unpaid at that moment (stays open, not reset) */
  openSau: number
  openDrinks: number
}

export interface SchockData {
  id: 'main'
  evening: Evening | null
  /** Cash entries of earlier evenings */
  entries: CashEntry[]
  movements: Movement[]
  past: PastEvening[]
  /** Archived cash statuses; the balances shown are the raw sums minus these amounts */
  cashArchive?: CashArchive[]
  penalties: Penalties
  /** Rules for throwing in the app (missing = DEFAULT_DICE_RULES) */
  diceRules?: DiceRules
  updatedAt: number
}

export const emptyData = (): SchockData => ({ id: 'main', evening: null, entries: [], movements: [], past: [], penalties: { ...DEFAULT_PENALTIES }, updatedAt: 0 })

export const allEntries = (d: Pick<SchockData, 'entries' | 'evening'>): CashEntry[] => [...d.entries, ...(d.evening?.ledger ?? [])]

/** Paid, available money of a fund in cents. */
export function balance(d: Pick<SchockData, 'entries' | 'evening' | 'movements' | 'cashArchive'>, fund: Fund | 'players'): number {
  return rawBalance(d, fund) - (d.cashArchive ?? []).reduce((a, c) => a + c[fund], 0)
}

function rawBalance(d: Pick<SchockData, 'entries' | 'evening' | 'movements'>, fund: Fund | 'players'): number {
  const paid = allEntries(d)
    .filter((e) => e.fund === fund && e.paid && !e.consumed)
    .reduce((a, e) => a + e.cents, 0)
  return d.movements
    .filter((m) => !m.reversed)
    .reduce((a, m) => {
      if (fund === 'sau') return a + (m.kind === 'deposit' ? m.cents : -m.cents)
      if (fund === 'players') return a + (m.kind === 'transfer' ? m.cents : 0)
      return a
    }, paid)
}

export const openCents = (d: Pick<SchockData, 'entries' | 'evening'>, fund: Fund) =>
  allEntries(d)
    .filter((e) => e.fund === fund && !e.paid)
    .reduce((a, e) => a + e.cents, 0)

export function addMovement(d: SchockData, m: Omit<Movement, 'id' | 'reversed'>, id: string, now: number): SchockData {
  if (!Number.isSafeInteger(m.cents) || m.cents <= 0) throw new SchockError('Einen Betrag über 0 eintragen.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date)) throw new SchockError('Ein Datum eintragen.')
  const reason = (m.kind === 'transfer' ? m.reason.trim() || 'In die Spielerkassa' : m.reason.trim()).slice(0, 160)
  if (!reason) throw new SchockError('Einen Grund eintragen.')
  if (m.kind !== 'deposit' && m.cents > balance(d, 'sau')) throw new SchockError('So viel bezahltes Geld ist nicht in der Sau.')
  return { ...d, movements: [...d.movements, { ...m, reason, id }], updatedAt: now }
}

export function reverseMovement(d: SchockData, id: string, now: number): SchockData {
  const next = { ...d, movements: d.movements.map((m) => (m.id === id ? { ...m, reversed: true } : m)), updatedAt: now }
  if (balance(next, 'sau') < 0) throw new SchockError('Zuerst die späteren Entnahmen stornieren – sonst wäre die Sau im Minus.')
  return next
}

/** Paid drinks money not used yet moves into the Sau. */
export function drinksToSau(d: SchockData, entryId: string, now: number): SchockData {
  const move = (list: CashEntry[]) => list.map((e) => (e.id === entryId && e.fund === 'drinks' && !e.consumed ? { ...e, fund: 'sau' as const, reason: `${e.reason} · in die Sau` } : e))
  return { ...d, entries: move(d.entries), evening: d.evening ? { ...d.evening, ledger: move(d.evening.ledger) } : null, updatedAt: now }
}

/** Changes an archived entry (paid / consumed). */
export function changeArchived(d: SchockData, id: string, change: Partial<Pick<CashEntry, 'paid' | 'consumed'>>, today: string, now: number): SchockData {
  return {
    ...d,
    entries: d.entries.map((e) => {
      if (e.id !== id) return e
      const next = { ...e, ...change }
      if (change.paid === true && !e.paid) next.paidDate = today
      if (change.paid === false) delete next.paidDate
      return next
    }),
    updatedAt: now,
  }
}

/** Archives the current balances with the date and sets all three funds back to 0 (open fines stay). */
export function archiveCash(d: SchockData, id: string, date: string, now: number): SchockData {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new SchockError('Ein Datum eintragen.')
  const sau = balance(d, 'sau')
  const players = balance(d, 'players')
  const drinks = balance(d, 'drinks')
  if (sau === 0 && players === 0 && drinks === 0) throw new SchockError('Alle Kassen stehen schon auf 0.')
  const entry: CashArchive = { id, date, sau, players, drinks, openSau: openCents(d, 'sau'), openDrinks: openCents(d, 'drinks') }
  return { ...d, cashArchive: [entry, ...(d.cashArchive ?? [])].slice(0, 200), updatedAt: now }
}

/** Ends the evening: cash entries go into the lasting book, the results into the past evenings. */
export function closeEvening(d: SchockData, now: number): SchockData {
  const e = d.evening
  if (!e) return d
  const played = e.roundCount > 0
  return {
    ...d,
    evening: null,
    entries: [...d.entries, ...e.ledger],
    past: played ? [{ id: e.id, date: e.date, rows: eveningTable(e).map((r) => ({ name: r.name, rounds: r.rounds, halves: r.halves, games: r.games, shocks: r.shocks })) }, ...d.past].slice(0, 200) : d.past,
    updatedAt: now,
  }
}

/**
 * Starts the game over. The running evening is closed first (cash and results stay, as with
 * "Abend beenden"), then a fresh one begins with `names` (seating order) and the same penalties.
 */
export function restartEvening(d: SchockData, names: string[], newId: (p: string) => string, now: number): SchockData {
  const e = d.evening
  if (e?.online) throw new SchockError('Erst den Online-Tisch schließen, dann neu starten.')
  const fresh = createEvening(newId('sa'), names, 0, newId, now, d.penalties)
  const closed = closeEvening(d, now)
  return { ...closed, evening: fresh, updatedAt: now }
}

export interface AllTimeRow {
  name: string
  evenings: number
  rounds: number
  halves: number
  games: number
  shocks: number
}

/** Results over all past evenings (and the running one), by name. */
export function allTime(d: Pick<SchockData, 'past' | 'evening'>): AllTimeRow[] {
  const map = new Map<string, AllTimeRow>()
  const rows = [...d.past.flatMap((p) => p.rows), ...(d.evening && d.evening.roundCount ? eveningTable(d.evening) : [])]
  for (const r of rows) {
    const key = r.name.toLocaleLowerCase('de')
    const x = map.get(key) ?? { name: r.name, evenings: 0, rounds: 0, halves: 0, games: 0, shocks: 0 }
    x.evenings++
    x.rounds += r.rounds
    x.halves += r.halves
    x.games += r.games
    x.shocks += r.shocks
    map.set(key, x)
  }
  return [...map.values()].sort((a, b) => b.games - a.games || b.halves - a.halves || b.rounds - a.rounds || a.name.localeCompare(b.name, 'de'))
}

// ---------------------------------------------------------------- loading

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const int = (v: unknown, min = 0, max = 1_000_000_000) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max ? v : null)
/** Time stamps in ms (far above the 1 billion limit of `int`) */
const time = (v: unknown) => int(v, 0, Number.MAX_SAFE_INTEGER) ?? 0
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

function entryFrom(v: unknown): CashEntry | null {
  if (!isRecord(v) || typeof v.id !== 'string') return null
  const cents = int(v.cents, 1)
  if (cents === null || (v.fund !== 'sau' && v.fund !== 'drinks')) return null
  const e: CashEntry = { id: v.id, playerId: str(v.playerId, 80), name: str(v.name, 40), reason: str(v.reason, 160), cents, paid: v.paid === true, fund: v.fund, date: date(v.date) }
  if (v.consumed === true && e.fund === 'drinks') e.consumed = true
  if (date(v.paidDate)) e.paidDate = date(v.paidDate)
  return e
}

function penaltiesFrom(v: unknown): Penalties {
  const r = isRecord(v) ? v : {}
  const c = (k: keyof Penalties) => int(r[k], 0, 100_000) ?? DEFAULT_PENALTIES[k]
  return { schockAus: c('schockAus'), schockAusServed: c('schockAusServed'), fiveGeneral: c('fiveGeneral'), oneTwoTwo: c('oneTwoTwo') }
}

function eveningFrom(v: unknown): Evening | null {
  if (!isRecord(v) || typeof v.id !== 'string' || !Array.isArray(v.players)) return null
  const players = v.players.flatMap((p) => {
    if (!isRecord(p) || typeof p.id !== 'string' || !str(p.name, 40)) return []
    return [{ id: p.id, name: str(p.name, 40), discs: int(p.discs, 0, 13) ?? 0, rounds: int(p.rounds) ?? 0, halves: int(p.halves) ?? 0, games: int(p.games) ?? 0, shocks: int(p.shocks) ?? 0 }]
  })
  if (players.length < 2) return null
  const ids = new Set(players.map((p) => p.id))
  const idList = (x: unknown) => (Array.isArray(x) ? x.filter((id): id is string => typeof id === 'string' && ids.has(id)) : [])
  const middle = int(v.middle, 0, 13) ?? 0
  if (middle + players.reduce((a, p) => a + p.discs, 0) !== 13) return null
  return {
    id: v.id,
    date: date(v.date),
    players,
    middle,
    half: v.half === 2 ? 2 : 1,
    game: int(v.game, 1) ?? 1,
    phase: v.phase === 'final' ? 'final' : 'half',
    starterId: typeof v.starterId === 'string' && ids.has(v.starterId) ? v.starterId : players[0].id,
    ended: v.ended === true,
    losers: idList(v.losers),
    finalPlayers: idList(v.finalPlayers),
    entrants: idList(v.entrants),
    revealOrder: idList(v.revealOrder),
    belly: v.belly === true,
    ...(typeof v.gameLoser === 'string' && ids.has(v.gameLoser) ? { gameLoser: v.gameLoser } : {}),
    roundCount: int(v.roundCount) ?? 0,
    ledger: (Array.isArray(v.ledger) ? v.ledger : []).map(entryFrom).filter((e): e is CashEntry => e !== null),
    log: (Array.isArray(v.log) ? v.log : []).filter((x): x is string => typeof x === 'string').slice(-2000),
    penalties: penaltiesFrom(v.penalties),
    history: (Array.isArray(v.history) ? v.history : []).filter((x): x is string => typeof x === 'string').slice(-40),
    createdAt: time(v.createdAt),
    updatedAt: time(v.updatedAt),
    ...(v.diceMode === true ? { diceMode: true } : {}),
    ...withRound(diceRoundFrom(v.diceRound, ids)),
    ...withOnline(schockOnlineFrom(v.online)),
    ...withStats(diceStatsFrom(v.diceStats, ids)),
  }
}

const withOnline = (o: SchockOnline | undefined) => (o ? { online: o } : {})
const withStats = (s: ReturnType<typeof diceStatsFrom>) => (s ? { diceStats: s } : {})
const withRound = (r: ReturnType<typeof diceRoundFrom>) => (r ? { diceRound: r } : {})

export function schockDataFrom(value: unknown): SchockData {
  if (!isRecord(value)) return emptyData()
  const movements = (Array.isArray(value.movements) ? value.movements : []).flatMap((m): Movement[] => {
    if (!isRecord(m) || typeof m.id !== 'string' || !['deposit', 'withdrawal', 'transfer'].includes(m.kind as string)) return []
    const cents = int(m.cents, 1)
    if (cents === null || !date(m.date)) return []
    return [{ id: m.id, kind: m.kind as MovementKind, cents, date: date(m.date), reason: str(m.reason, 160), ...(m.reversed === true ? { reversed: true } : {}) }]
  })
  const past = (Array.isArray(value.past) ? value.past : []).flatMap((p): PastEvening[] => {
    if (!isRecord(p) || typeof p.id !== 'string' || !Array.isArray(p.rows)) return []
    const rows = p.rows.flatMap((r) => (isRecord(r) && str(r.name, 40) ? [{ name: str(r.name, 40), rounds: int(r.rounds) ?? 0, halves: int(r.halves) ?? 0, games: int(r.games) ?? 0, shocks: int(r.shocks) ?? 0 }] : []))
    return rows.length ? [{ id: p.id, date: date(p.date), rows }] : []
  })
  const archive = (Array.isArray(value.cashArchive) ? value.cashArchive : []).flatMap((c): CashArchive[] => {
    if (!isRecord(c) || typeof c.id !== 'string' || !date(c.date)) return []
    return [{ id: c.id, date: date(c.date), sau: int(c.sau) ?? 0, players: int(c.players) ?? 0, drinks: int(c.drinks) ?? 0, openSau: int(c.openSau) ?? 0, openDrinks: int(c.openDrinks) ?? 0 }]
  })
  return {
    id: 'main',
    evening: eveningFrom(value.evening),
    entries: (Array.isArray(value.entries) ? value.entries : []).map(entryFrom).filter((e): e is CashEntry => e !== null),
    movements,
    past: past.slice(0, 200),
    ...(archive.length ? { cashArchive: archive.slice(0, 200) } : {}),
    penalties: penaltiesFrom(value.penalties),
    ...(value.diceRules !== undefined ? { diceRules: diceRulesFrom(value.diceRules) } : {}),
    updatedAt: time(value.updatedAt),
  }
}
