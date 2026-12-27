// Online-Schocken (phase O2, "🌐 Online-Tisch"): the host puts the evening online and gets a short
// code; the others join with the code, their name (as entered for the evening) and a 4-digit PIN and
// throw on their own phone. The server (supabase/schocken.sql) rolls the dice and checks whose turn
// it is; the host's app books the revealed round with evening.ts and publishes the new state.
// Everything here is plain data handling; the network is onlineApi.ts.

import { diceRulesFrom, earlierFrom, isCovered, nextToUncover, startRound, type DiceRound, type DiceRules, type DiceTurn } from './dice'
import { activeIds, type CashEntry, type Evening } from './evening'
import { publicStats, publicStatsFrom, type PublicStat } from './eveningStats'

export const HASH_KEY = 'schockrunde'
const CODE_RE = /^[A-Z0-9]{6}$/

/** The online table of an evening (stored with the evening on the host's device). */
export interface SchockOnline {
  id: string
  code: string
  /** Secret host key (only on this device) */
  key: string
  /** Number of the last round booked from the server (so it is never booked twice) */
  booked?: number
  /** Number of a round taken back with "Rückgängig": it is not booked by itself again */
  hold?: number
}

/** "k7m 2qx" → "K7M2QX" (null when it cannot be a code) */
export function cleanCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return CODE_RE.test(code) ? code : null
}

/**
 * Raise when the invite preview (title, text, picture in public/schock/) changes: WhatsApp keeps a
 * preview per address for a long time, and the "?v…" part makes it a new address.
 */
export const INVITE_PREVIEW_VERSION = 1

/**
 * Short link for the group: "<app>schock/?v1#K7M2QX". That page has its own preview in WhatsApp
 * (title "Schocken", round Fetzenlaberl logo) and opens the app with "#schockrunde=K7M2QX".
 */
export function joinLink(code: string, base: string): string {
  const app = base.replace(/[#?].*$/, '').replace(/[^/]*$/, '')
  return `${app}schock/?v${INVITE_PREVIEW_VERSION}#${code}`
}

/** The code of a join link in the address, null without. */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${HASH_KEY}=([A-Za-z0-9-]+)`).exec(hash)
  return m ? cleanCode(m[1]) : null
}

export function schockOnlineFrom(v: unknown): SchockOnline | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  return typeof o.id === 'string' && typeof o.code === 'string' && CODE_RE.test(o.code) && typeof o.key === 'string' && o.key
    ? { id: o.id, code: o.code, key: o.key, ...(typeof o.booked === 'number' ? { booked: o.booked } : {}), ...(typeof o.hold === 'number' ? { hold: o.hold } : {}) }
    : undefined
}

// ---------------------------------------------------------------- what everybody sees

export interface PublicPlayer {
  id: string
  name: string
  discs: number
  /** throws along this round */
  active: boolean
}

export interface PublicTable {
  date: string
  players: PublicPlayer[]
  middle: number
  half: 1 | 2
  phase: 'half' | 'final'
  game: number
  starterId: string
  belly: boolean
  ended: boolean
  roundCount: number
  /** newest first */
  log: string[]
  /** Cash of the players (only who has something): penalties of tonight and open amounts */
  cash?: PublicCash[]
  /** Statistics of the evening (phase O4), once a round is booked */
  stats?: PublicStat[]
}

export interface PublicCash {
  /** player id of tonight */
  id: string
  /** penalties tonight in cents: into the Sau / for drinks */
  sau: number
  drinks: number
  /** not paid yet: from tonight and from earlier evenings */
  open: number
  earlier: number
}

const nameKey = (s: string) => s.trim().toLocaleLowerCase('de')

/** Penalties of tonight per player and what each still owes from earlier evenings (matched by name). */
export function publicCash(e: Evening, earlierEntries: CashEntry[] = []): PublicCash[] {
  const earlier = new Map<string, number>()
  for (const x of earlierEntries) if (!x.paid) earlier.set(nameKey(x.name), (earlier.get(nameKey(x.name)) ?? 0) + x.cents)
  return e.players
    .map((p) => {
      const own = e.ledger.filter((x) => x.playerId === p.id)
      const sum = (list: CashEntry[]) => list.reduce((n, x) => n + x.cents, 0)
      return {
        id: p.id,
        sau: sum(own.filter((x) => x.fund === 'sau')),
        drinks: sum(own.filter((x) => x.fund === 'drinks')),
        open: sum(own.filter((x) => !x.paid)),
        earlier: earlier.get(nameKey(p.name)) ?? 0,
      }
    })
    .filter((c) => c.sau || c.drinks || c.open || c.earlier)
}

const LOG_LINES = 6

/** What the host publishes: discs, last results and the cash of the players (no movements, no history). */
export function publicTable(e: Evening, earlierEntries: CashEntry[] = []): PublicTable {
  const active = activeIds(e)
  const cash = publicCash(e, earlierEntries)
  return {
    date: e.date,
    players: e.players.map((p) => ({ id: p.id, name: p.name, discs: p.discs, active: active.includes(p.id) })),
    middle: e.middle,
    half: e.half,
    phase: e.phase,
    game: e.game,
    starterId: e.starterId,
    belly: e.belly,
    ended: e.ended,
    roundCount: e.roundCount,
    log: e.log.slice(-LOG_LINES).reverse(),
    ...(cash.length ? { cash } : {}),
    ...(e.roundCount > 0 ? { stats: publicStats(e) } : {}),
  }
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function publicTableFrom(v: unknown): PublicTable | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (!Array.isArray(o.players)) return null
  return {
    date: str(o.date),
    players: o.players
      .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && typeof (p as { id?: unknown }).id === 'string')
      .map((p) => ({ id: p.id as string, name: str(p.name) || '?', discs: num(p.discs), active: p.active !== false })),
    middle: num(o.middle),
    half: o.half === 2 ? 2 : 1,
    phase: o.phase === 'final' ? 'final' : 'half',
    game: num(o.game, 1),
    starterId: str(o.starterId),
    belly: o.belly === true,
    ended: o.ended === true,
    roundCount: num(o.roundCount),
    log: Array.isArray(o.log) ? o.log.filter((l): l is string => typeof l === 'string') : [],
    ...(Array.isArray(o.cash)
      ? {
          cash: o.cash
            .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string')
            .map((c) => ({ id: c.id as string, sau: num(c.sau), drinks: num(c.drinks), open: num(c.open), earlier: num(c.earlier) })),
        }
      : {}),
    ...(publicStatsFrom(o.stats) ? { stats: publicStatsFrom(o.stats) } : {}),
  }
}

// ---------------------------------------------------------------- round from the server

/** A turn as the server sends it: finished throws of others can come covered. */
export type OnlineTurn = DiceTurn & { hidden?: boolean }
/** `called`: Bauchstich announced at the table (by the starter's phone), not by the host's evening. */
export type OnlineRound = Omit<DiceRound, 'turns'> & { turns: OnlineTurn[]; called?: true }

const dieList = (v: unknown) => (Array.isArray(v) && v.length === 3 ? v.map((d) => (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6 ? d : 0)) : [0, 0, 0])

/** Reads the round of the server for showing it (covered throws stay covered). */
export function onlineRoundFrom(v: unknown): OnlineRound | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Record<string, unknown>
  if (!Array.isArray(r.order) || !Array.isArray(r.turns) || r.turns.length !== r.order.length) return null
  const turns: OnlineTurn[] = r.turns.map((x) => {
    const t = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    return {
      playerId: str(t.playerId),
      dice: dieList(t.dice),
      kept: Array.isArray(t.kept) && t.kept.length === 3 ? t.kept.map((k) => k === true) : [false, false, false],
      throws: num(t.throws),
      served: t.served === true,
      done: t.done === true,
      ...(t.mustRoll === true ? { mustRoll: true } : {}),
      ...(t.hidden === true ? { hidden: true } : {}),
      ...(earlierFrom(t.earlier) ? { earlier: earlierFrom(t.earlier) } : {}),
      ...(t.shown === true ? { shown: true } : {}),
    }
  })
  return {
    order: r.order.map(str),
    limit: Math.min(3, Math.max(1, num(r.limit, 3))),
    belly: r.belly === true,
    turns,
    index: Math.min(turns.length, Math.max(0, num(r.index))),
    revealed: r.revealed === true,
    rules: diceRulesFrom(r.rules),
    ...(r.called === true ? { called: true as const } : {}),
  }
}

/** The throw shows as a cup on this device (the own one is always visible). */
export const coveredFor = (r: OnlineRound, t: OnlineTurn, me?: string) => !!t.hidden || (isCovered(r, t) && t.playerId !== me)

/** Whose turn it is to uncover now, null while throwing or once everything is open. */
export const uncovering = (r: OnlineRound): OnlineTurn | null => nextToUncover(r)

/** Bauchstich can be announced now: starter's turn, nothing thrown yet. */
export const canCallBelly = (r: OnlineRound) => !r.belly && r.index === 0 && !!r.turns[0] && r.turns[0].throws === 0 && !r.turns[0].done

export interface TableState {
  version: number
  code: string
  roundNo: number
  table: PublicTable | null
  /** player ids with a phone at the table */
  members: string[]
  round: OnlineRound | null
  /** the own player id (members only) */
  me?: string
  /** "Stop" is on: pressed by this player id, null = the host */
  pause: { by: string | null } | null
  /** A covered throw the host just made for a player: shown once, only to that player */
  peek?: { playerId: string; dice: number[] }
}

const pauseFrom = (v: unknown) => (v && typeof v === 'object' ? { by: typeof (v as { by?: unknown }).by === 'string' ? (v as { by: string }).by : null } : null)

function peekFrom(v: unknown): { peek?: { playerId: string; dice: number[] } } {
  if (!v || typeof v !== 'object') return {}
  const p = v as { playerId?: unknown; dice?: unknown }
  const dice = dieList(p.dice)
  return typeof p.playerId === 'string' && dice.every((d) => d > 0) ? { peek: { playerId: p.playerId, dice } } : {}
}

/** The answer of schock_state/schock_act/schock_start_round; null for "nothing new" ({same: true}). */
export function tableStateFrom(v: unknown): TableState | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (o.same === true || typeof o.version !== 'number') return null
  return {
    version: o.version,
    code: str(o.code),
    roundNo: num(o.roundNo),
    table: publicTableFrom(o.data),
    members: Array.isArray(o.members) ? o.members.filter((m): m is string => typeof m === 'string') : [],
    round: onlineRoundFrom(o.round),
    ...(typeof o.me === 'string' ? { me: o.me } : {}),
    pause: pauseFrom(o.pause),
    ...peekFrom(o.peek),
  }
}

/** Who is there right now (null = the server does not tell: schocken.sql not run again yet). */
export interface Presence {
  /** the host's device has the table open */
  host: boolean
  /** players with a phone at the table that is not connected at the moment */
  away: string[]
}

/** A device that has not asked for this long is away (in the background it asks every 15 s). */
const AWAY_SECONDS = 25

/** Reads "seen" of any answer with the table, also of "nothing new". */
export function presenceFrom(v: unknown): Presence | null {
  const seen = v && typeof v === 'object' ? (v as { seen?: unknown }).seen : null
  if (!seen || typeof seen !== 'object') return null
  const { host, players } = seen as { host?: unknown; players?: unknown }
  const here = (s: unknown) => typeof s === 'number' && s < AWAY_SECONDS
  return {
    host: here(host),
    away: Object.entries(players && typeof players === 'object' ? players : {})
      .filter(([, s]) => !here(s))
      .map(([id]) => id)
      .sort(),
  }
}

export interface RoundRequest {
  order: string[]
  limit: number
  belly: boolean
  rules: DiceRules
  /** the players uncover their last throw themselves */
  uncover: true
  /** number of the round this one follows (the server refuses a second start) */
  after?: number
}

/** What the host sends to start the next round (the server starts the turns empty). */
export function roundRequest(e: Evening, rules: DiceRules, after?: number): RoundRequest {
  const r = startRound(e, rules)
  return { order: r.order, limit: r.limit, belly: r.belly, rules: r.rules, uncover: true, ...(after === undefined ? {} : { after }) }
}

/** Dice that may be put aside now (same rule as canKeep in dice.ts, for a round from the server). */
export function canKeepOnline(r: OnlineRound, i: number): boolean {
  const t = r.turns[r.index]
  if (!t || t.done || t.throws === 0 || t.throws >= r.limit) return false
  return t.kept[i] || r.rules.keep === 'any' || t.dice[i] === 1
}

/** How many sixes can be turned now (0 = none). */
export function sixesOnline(r: OnlineRound): number {
  const t = r.turns[r.index]
  if (!r.rules.turnSixes || !t || t.done || t.mustRoll || t.throws === 0 || t.throws >= r.limit) return 0
  const sixes = t.dice.filter((d, i) => d === 6 && !t.kept[i]).length
  return sixes === 3 ? 2 : sixes === 2 ? 1 : 0
}

// ---------------------------------------------------------------- seats of this phone

/** A table this phone has joined. */
export interface JoinedTable {
  table: string
  code: string
  player: string
  name: string
  token: string
}

const JOINED_KEY = 'trainingsplaner.schockOnlineJoined'

export function loadJoined(): JoinedTable[] {
  try {
    const v = JSON.parse(localStorage.getItem(JOINED_KEY) ?? '[]') as unknown
    return Array.isArray(v)
      ? v.filter((j): j is JoinedTable => !!j && typeof j === 'object' && ['table', 'code', 'player', 'name', 'token'].every((k) => typeof (j as Record<string, unknown>)[k] === 'string'))
      : []
  } catch {
    return []
  }
}

export function saveJoined(list: JoinedTable[]) {
  try {
    localStorage.setItem(JOINED_KEY, JSON.stringify(list.slice(0, 10)))
  } catch {
    // storage full or blocked: the seat is only lost on this phone
  }
}

/** Newest first, one entry per table. */
export const withJoined = (list: JoinedTable[], j: JoinedTable) => [j, ...list.filter((x) => x.table !== j.table)]
