// Online tip game ("🌐 Online"): the game master puts a tip game online and gets a short code;
// fellow players join with the code, their name and a 4-digit PIN and tip directly on their phone.
// The game master's app sends the game (without tips) to the server after changes and fetches
// new members and their tips. Everything here is plain data handling; the network is onlineApi.ts.

import { tipGameFromData, type Score, type TipGame } from './tipGame'

export type { TipOnline } from './tipGame'

export const HASH_KEY = 'tipprunde'
const CODE_RE = /^[A-Z0-9]{6}$/

/** "k7m 2qx" → "K7M2QX" (null when it cannot be a code) */
export function cleanCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return CODE_RE.test(code) ? code : null
}

/**
 * Raise when the invite preview (title, text, picture in public/tipp/) changes: WhatsApp keeps a
 * preview per address for a long time, and the "?v…" part makes it a new address.
 */
export const INVITE_PREVIEW_VERSION = 2

/**
 * Short link for the group: "<app>tipp/?v2#K7M2QX". That page has its own preview in WhatsApp
 * (title "Tippspiel", a ball) and opens the app with "#tipprunde=K7M2QX".
 */
export function joinLink(code: string, base: string): string {
  const app = base.replace(/[#?].*$/, '').replace(/[^/]*$/, '')
  return `${app}tipp/?v${INVITE_PREVIEW_VERSION}#${code}`
}

/** The code of a join link in the address, null without. */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${HASH_KEY}=([A-Za-z0-9-]+)`).exec(hash)
  return m ? cleanCode(m[1]) : null
}

/** What the server keeps of a tip game: everything but tips, jokers, special tips and prizes. */
/**
 * What fellow players get. The expert's tips only go along when the server hides them until kick-off
 * (`withExpert`, server function tip_features since the expert tip).
 */
export function publicGameData(game: TipGame, withExpert = false) {
  return {
    name: game.name,
    season: game.season,
    rules: game.rules,
    teams: game.teams,
    days: game.days,
    players: game.players,
    ...(game.league ? { league: game.league } : {}),
    ...(game.jokerOn ? { jokerOn: true } : {}),
    ...(game.colors ? { colors: game.colors } : {}),
    ...(game.badges ? { badges: game.badges } : {}),
    ...(withExpert && game.expert ? { expert: game.expert } : {}),
  }
}

// ---------------------------------------------------------------- game master: fetch tips

export interface OwnerPull {
  now: string
  members: { p: string; n: string }[]
  tips: { m: string; p: string; h: number | null; a: number | null }[]
  jokers: { d: string; p: string; m: string | null }[]
}

export interface PullSummary {
  newPlayers: string[]
  tips: number
}

const isGoal = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 99

/**
 * Adds new members as fellow players (the server keeps the id of a player the game master had
 * entered) and takes over their tips and jokers. Tips of unknown matches are skipped.
 */
export function applyPull(game: TipGame, pull: OwnerPull, now: number): { game: TipGame; summary: PullSummary } {
  const players = [...game.players]
  const newPlayers: string[] = []
  for (const m of pull.members ?? []) {
    if (typeof m?.p !== 'string' || typeof m.n !== 'string' || players.some((p) => p.id === m.p)) continue
    players.push({ id: m.p, name: m.n.slice(0, 80) })
    newPlayers.push(m.n)
  }
  const playerIds = new Set(players.map((p) => p.id))
  const matchDay = new Map<string, string>()
  for (const d of game.days) for (const m of d.matches) matchDay.set(m.id, d.id)
  const tips = { ...game.tips }
  let changed = 0
  for (const t of pull.tips ?? []) {
    if (!t || !matchDay.has(t.m) || !playerIds.has(t.p)) continue
    const before = tips[t.m]?.[t.p]
    const byPlayer = { ...(tips[t.m] ?? {}) }
    if (isGoal(t.h) && isGoal(t.a)) {
      if (before && before.home === t.h && before.away === t.a) continue
      byPlayer[t.p] = { home: t.h, away: t.a } satisfies Score
    } else {
      if (!before) continue
      delete byPlayer[t.p]
    }
    changed++
    if (Object.keys(byPlayer).length) tips[t.m] = byPlayer
    else delete tips[t.m]
  }
  const jokers: Record<string, Record<string, string>> = { ...(game.jokers ?? {}) }
  for (const j of pull.jokers ?? []) {
    if (!j || !playerIds.has(j.p) || !game.days.some((d) => d.id === j.d)) continue
    const byPlayer = { ...(jokers[j.d] ?? {}) }
    if (j.m && matchDay.get(j.m) === j.d) byPlayer[j.p] = j.m
    else delete byPlayer[j.p]
    if (Object.keys(byPlayer).length) jokers[j.d] = byPlayer
    else delete jokers[j.d]
  }
  const next: TipGame = {
    ...game,
    players,
    tips,
    ...(Object.keys(jokers).length ? { jokers } : {}),
    ...(game.online ? { online: { ...game.online, since: pull.now } } : {}),
  }
  if (!Object.keys(jokers).length) delete next.jokers
  if (newPlayers.length || changed || JSON.stringify(next.jokers ?? {}) !== JSON.stringify(game.jokers ?? {})) next.updatedAt = now
  return { game: next, summary: { newPlayers, tips: changed } }
}

// ---------------------------------------------------------------- fellow player

export interface MemberState {
  now: string
  player: string
  name: string
  data: Record<string, unknown>
  tips: { m: string; h: number; a: number }[]
  jokers: Record<string, string>
}

/** The game as the fellow player sees it: a normal TipGame with only the own tips. */
export function memberGame(gameId: string, state: MemberState): TipGame | null {
  const tips: Record<string, Record<string, Score>> = {}
  for (const t of state.tips ?? []) if (isGoal(t.h) && isGoal(t.a)) tips[t.m] = { [state.player]: { home: t.h, away: t.a } }
  const jokers: Record<string, Record<string, string>> = {}
  for (const [day, match] of Object.entries(state.jokers ?? {})) jokers[day] = { [state.player]: match }
  const data = state.data ?? {}
  const players = Array.isArray(data.players) ? (data.players as unknown[]) : []
  const withMe = players.some((p) => (p as { id?: unknown })?.id === state.player) ? players : [...players, { id: state.player, name: state.name }]
  return tipGameFromData({ ...data, id: gameId, players: withMe, tips, jokers })
}

/** A tip game this device has joined (localStorage). */
export interface JoinedGame {
  game: string
  code: string
  name: string
  player: string
  token: string
  /** Name of the tip game when it was last opened */
  title: string
}

const JOINED_KEY = 'trainingsplaner.tipOnlineJoined'

export function loadJoined(): JoinedGame[] {
  try {
    const list = JSON.parse(localStorage.getItem(JOINED_KEY) ?? '[]') as unknown
    return Array.isArray(list)
      ? list.filter((j): j is JoinedGame => !!j && typeof j === 'object' && ['game', 'code', 'name', 'player', 'token'].every((k) => typeof (j as Record<string, unknown>)[k] === 'string'))
      : []
  } catch {
    return []
  }
}

export function saveJoined(list: JoinedGame[]): void {
  try {
    localStorage.setItem(JOINED_KEY, JSON.stringify(list.slice(0, 30)))
  } catch {
    // storage full – the player can join again with name and PIN
  }
}

/** Adds or replaces the entry of that online game (newest first). */
export function withJoined(list: JoinedGame[], entry: JoinedGame): JoinedGame[] {
  return [entry, ...list.filter((j) => j.game !== entry.game)]
}
