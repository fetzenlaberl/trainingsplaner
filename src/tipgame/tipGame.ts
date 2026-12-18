// Tip game ("🎯 Tippspiel"), independent of any league: the game master keeps competitions with
// own teams, match days and fellow players on this device and enters their tips and the results.
// Points per match (default like the old fetzenlaberl tip game): right tendency 3, plus 1 each for
// the right home and away goals and optionally for the right goal difference – the extra points
// only with the right tendency. Optional joker: per match day one match per player counts twice.

import { bonusFromData, bonusPoints, type BonusQuestion } from './tipBonus'
import { expertBonusPoints, expertFromData, type TipExpert } from './tipExpert'
import { badgeStyleFromData, maxPickFromData, tintFromData, type BadgeStyle } from './badges'

export interface TipRules {
  tendency: number
  homeGoals: number
  awayGoals: number
  difference: number
}

export interface TipTeam {
  id: string
  name: string
  /** Up to 4 characters for the badge */
  short: string
  color: string
  /** League of the team, e.g. "Bundesliga" (optional) */
  league?: string
  /** Country, e.g. "Österreich" – useful for international matches (optional) */
  country?: string
}

export interface Score {
  home: number
  away: number
}

export interface TipMatch {
  id: string
  home: string
  away: string
  /** YYYY-MM-DD, empty = not known */
  date: string
  /** HH:MM, empty = not known */
  time: string
  result: Score | null
  /** Competition, e.g. "Bundesliga", "Champions League", "Länderspiel" (missing = none / the game's league) */
  competition?: string
  /** Imported from "🌍 Spiele der Woche": source id (e.g. "espn:401915511") to fetch the result later */
  ext?: string
}

export interface TipDay {
  id: string
  name: string
  matches: TipMatch[]
}

export interface TipPlayer {
  id: string
  name: string
}

export interface TipLink {
  url: string
  label?: string
}

export interface TipGame {
  id: string
  name: string
  season: string
  rules: TipRules
  teams: TipTeam[]
  days: TipDay[]
  players: TipPlayer[]
  /** Tip per match id and player id */
  tips: Record<string, Record<string, Score>>
  /** Season finished: the winners go into the Hall of Fame */
  closed?: true
  /** What there is to win (free text) */
  prizes?: string
  /** League-specific tip game: name of the league (its matches without competition belong to it) */
  league?: string
  /** Winners of earlier seasons entered by hand */
  honors?: Honor[]
  /** Joker allowed: per match day each player marks one match whose points count twice */
  jokerOn?: true
  /** Joker per match day id and player id: the match id */
  jokers?: Record<string, Record<string, string>>
  /** Special tips for the season (champion, top scorer …) */
  bonus?: BonusQuestion[]
  /** Put online for fellow players (see online.ts) */
  online?: TipOnline
  /** Color per competition (name as in competitionOf, '' = matches without one), e.g. { "Bundesliga": "#dc2626" } */
  colors?: Record<string, string>
  /** Expert tip: one extra tipper everybody plays against per match day (see tipExpert.ts) */
  expert?: TipExpert
  /** Shown next to team names instead of the crest: a ball (see badges.ts); missing = crest */
  badges?: Exclude<BadgeStyle, 'crest'>
  /** Most matches per tip round from "Spiele der Woche" (12 or 15; missing = 10) */
  maxPick?: 12 | 15
  /** One colour (#rrggbb) for all logos and coloured balls instead of each team's colour */
  badgeTint?: string
  /** Announcements of the game master for fellow players (news button; links become clickable, see tipNews.ts) */
  news?: string
  /** Picture for fellow players ("Bild" button): small JPEG as data address (see pictureCompress.ts) */
  picture?: string
  /** Link for fellow players ("LINK" button): web address and optional button text */
  link?: TipLink
  createdAt: number
  updatedAt: number
}

/** Kept at the game master's tip game (`game.online`). */
export interface TipOnline {
  /** Id of the online game (uuid) */
  id: string
  /** Join code, 6 letters/digits */
  code: string
  /** Secret game-master key (only stored on this device and in the backup) */
  key: string
  /** Server time of the last fetch of tips (ISO), missing = fetch everything */
  since?: string
}

function tipOnlineFromData(v: unknown): TipOnline | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  if (typeof o.id !== 'string' || typeof o.code !== 'string' || typeof o.key !== 'string' || !/^[A-Z0-9]{6}$/.test(o.code) || !o.key) return undefined
  return { id: o.id.slice(0, 60), code: o.code, key: o.key.slice(0, 100), ...(typeof o.since === 'string' ? { since: o.since.slice(0, 40) } : {}) }
}

export interface Honor {
  id: string
  season: string
  places: { rank: number; name: string; points: number }[]
}

export const DEFAULT_RULES: TipRules = { tendency: 3, homeGoals: 1, awayGoals: 1, difference: 0 }
export const MAX_GOALS = 99
export const MAX_POINTS_RULE = 20
export const TEAM_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#7c3aed', '#0891b2', '#ea580c', '#db2777', '#334155', '#65a30d', '#0f766e', '#a16207']

const LIMITS = { teams: 200, days: 80, matches: 60, players: 200, name: 80 }
export const MAX_COMPETITION = 60

export function createTipGame(id: string, now: number, season = ''): TipGame {
  return { id, name: 'Tippspiel', season, rules: { ...DEFAULT_RULES }, teams: [], days: [], players: [], tips: {}, createdAt: now, updatedAt: now }
}

// ---------------------------------------------------------------- loading

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const goals = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_GOALS ? v : null)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)

export function scoreFromData(v: unknown): Score | null {
  if (!isRecord(v)) return null
  const home = goals(v.home)
  const away = goals(v.away)
  return home === null || away === null ? null : { home, away }
}

function rulesFromData(v: unknown): TipRules {
  const r = isRecord(v) ? v : {}
  const n = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_POINTS_RULE ? x : fallback)
  return { tendency: n(r.tendency, DEFAULT_RULES.tendency), homeGoals: n(r.homeGoals, DEFAULT_RULES.homeGoals), awayGoals: n(r.awayGoals, DEFAULT_RULES.awayGoals), difference: n(r.difference, DEFAULT_RULES.difference) }
}

/** A tip game read from storage or a backup (null when broken). Unknown teams/matches/players are dropped. */
export function tipGameFromData(value: unknown): TipGame | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const v = value
  const teams: TipTeam[] = []
  for (const t of Array.isArray(v.teams) ? v.teams : []) {
    if (!isRecord(t) || typeof t.id !== 'string' || teams.length >= LIMITS.teams || teams.some((x) => x.id === t.id)) continue
    const name = text(t.name, LIMITS.name)
    if (!name) continue
    const league = text(t.league, MAX_COMPETITION).trim()
    const country = text(t.country, 40).trim()
    teams.push({
      id: t.id,
      name,
      short: text(t.short, 4) || shortName(name),
      color: typeof t.color === 'string' && /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : TEAM_COLORS[teams.length % TEAM_COLORS.length],
      ...(league ? { league } : {}),
      ...(country ? { country } : {}),
    })
  }
  const teamIds = new Set(teams.map((t) => t.id))
  const days: TipDay[] = []
  const matchIds = new Set<string>()
  for (const d of Array.isArray(v.days) ? v.days : []) {
    if (!isRecord(d) || typeof d.id !== 'string' || days.length >= LIMITS.days) continue
    const matches: TipMatch[] = []
    for (const m of Array.isArray(d.matches) ? d.matches : []) {
      if (!isRecord(m) || typeof m.id !== 'string' || matchIds.has(m.id) || matches.length >= LIMITS.matches) continue
      if (typeof m.home !== 'string' || typeof m.away !== 'string' || !teamIds.has(m.home) || !teamIds.has(m.away) || m.home === m.away) continue
      matchIds.add(m.id)
      const competition = text(m.competition, MAX_COMPETITION).trim()
      const ext = text(m.ext, 120)
      matches.push({ id: m.id, home: m.home, away: m.away, date: isDate(m.date) ? m.date : '', time: isTime(m.time) ? m.time : '', result: scoreFromData(m.result), ...(competition ? { competition } : {}), ...(ext ? { ext } : {}) })
    }
    days.push({ id: d.id, name: text(d.name, LIMITS.name) || `${days.length + 1}. Spieltag`, matches })
  }
  const players: TipPlayer[] = []
  for (const p of Array.isArray(v.players) ? v.players : []) {
    if (!isRecord(p) || typeof p.id !== 'string' || players.length >= LIMITS.players || players.some((x) => x.id === p.id)) continue
    const name = text(p.name, LIMITS.name)
    if (name) players.push({ id: p.id, name })
  }
  const playerIds = new Set(players.map((p) => p.id))
  const tips: TipGame['tips'] = {}
  if (isRecord(v.tips))
    for (const [matchId, byPlayer] of Object.entries(v.tips)) {
      if (!matchIds.has(matchId) || !isRecord(byPlayer)) continue
      const clean: Record<string, Score> = {}
      for (const [playerId, s] of Object.entries(byPlayer)) {
        const score = scoreFromData(s)
        if (score && playerIds.has(playerId)) clean[playerId] = score
      }
      if (Object.keys(clean).length) tips[matchId] = clean
    }
  const honors: Honor[] = []
  for (const h of Array.isArray(v.honors) ? v.honors : []) {
    if (!isRecord(h) || typeof h.id !== 'string' || honors.length >= 50) continue
    const places = (Array.isArray(h.places) ? h.places : []).flatMap((p) =>
      isRecord(p) && text(p.name, LIMITS.name) && typeof p.rank === 'number' && Number.isInteger(p.rank) && p.rank >= 1 && p.rank <= 99
        ? [{ rank: p.rank, name: text(p.name, LIMITS.name), points: typeof p.points === 'number' && Number.isInteger(p.points) && p.points >= 0 ? p.points : 0 }]
        : [],
    )
    if (places.length) honors.push({ id: h.id, season: text(h.season, 40), places: places.slice(0, 10) })
  }
  const prizes = text(v.prizes, 2000)
  const jokers: Record<string, Record<string, string>> = {}
  if (isRecord(v.jokers))
    for (const [dayId, byPlayer] of Object.entries(v.jokers)) {
      const day = days.find((d) => d.id === dayId)
      if (!day || !isRecord(byPlayer)) continue
      const clean: Record<string, string> = {}
      for (const [playerId, matchId] of Object.entries(byPlayer)) if (playerIds.has(playerId) && typeof matchId === 'string' && day.matches.some((m) => m.id === matchId)) clean[playerId] = matchId
      if (Object.keys(clean).length) jokers[dayId] = clean
    }
  const bonus = bonusFromData(v.bonus, playerIds)
  const gameLeague = text(v.league, MAX_COMPETITION).trim()
  const online = tipOnlineFromData(v.online)
  const colors: Record<string, string> = {}
  if (isRecord(v.colors))
    for (const [name, color] of Object.entries(v.colors))
      if (name.length <= MAX_COMPETITION && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) && Object.keys(colors).length < MAX_COLORS) colors[name] = color.toLowerCase()
  const expert = expertFromData(v.expert, new Set(days.flatMap((d) => d.matches.map((m) => m.id))))
  const badges = badgeStyleFromData(v.badges)
  const maxPick = maxPickFromData(v.maxPick)
  const badgeTint = tintFromData(v.badgeTint)
  const news = text(v.news, MAX_NEWS).trim()
  const picture = typeof v.picture === 'string' && v.picture.length <= MAX_PICTURE && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.picture) ? v.picture : ''
  const link = linkFromData(v.link)
  return {
    id: value.id as string,
    name: text(v.name, LIMITS.name) || 'Tippspiel',
    season: text(v.season, 40),
    rules: rulesFromData(v.rules),
    teams,
    days,
    players,
    tips,
    ...(v.closed === true ? { closed: true as const } : {}),
    ...(prizes ? { prizes } : {}),
    ...(gameLeague ? { league: gameLeague } : {}),
    ...(honors.length ? { honors } : {}),
    ...(v.jokerOn === true ? { jokerOn: true as const } : {}),
    ...(Object.keys(jokers).length ? { jokers } : {}),
    ...(bonus.length ? { bonus } : {}),
    ...(online ? { online } : {}),
    ...(Object.keys(colors).length ? { colors } : {}),
    ...(expert ? { expert } : {}),
    ...(badges ? { badges } : {}),
    ...(maxPick ? { maxPick } : {}),
    ...(badgeTint ? { badgeTint } : {}),
    ...(news ? { news } : {}),
    ...(picture ? { picture } : {}),
    ...(link ? { link } : {}),
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,
  }
}

// ---------------------------------------------------------------- editing helpers

/** "SV Zettelberg" → "SVZ", "Rapid" → "RAP" */
export function shortName(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 3).toLocaleUpperCase('de')
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toLocaleUpperCase('de')
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '')

/** The team with this name (ignoring case, accents and punctuation) or its short name. */
export function findTeam(game: Pick<TipGame, 'teams'>, name: string): TipTeam | undefined {
  const f = fold(name)
  if (!f) return undefined
  return game.teams.find((t) => fold(t.name) === f) ?? game.teams.find((t) => fold(t.short) === f)
}

export const touch = (game: TipGame, now: number): TipGame => ({ ...game, updatedAt: now })

export function withTip(game: TipGame, matchId: string, playerId: string, tip: Score | null, now: number): TipGame {
  const byPlayer = { ...(game.tips[matchId] ?? {}) }
  if (tip) byPlayer[playerId] = { home: clampGoals(tip.home), away: clampGoals(tip.away) }
  else delete byPlayer[playerId]
  const tips = { ...game.tips }
  if (Object.keys(byPlayer).length) tips[matchId] = byPlayer
  else delete tips[matchId]
  return { ...game, tips, updatedAt: now }
}

export function withMatch(game: TipGame, dayId: string, matchId: string, change: Partial<TipMatch>, now: number): TipGame {
  return {
    ...game,
    days: game.days.map((d) => (d.id !== dayId ? d : { ...d, matches: d.matches.map((m) => (m.id === matchId ? { ...m, ...change } : m)) })),
    updatedAt: now,
  }
}

/** Removes a match with its tips. */
export function withoutMatch(game: TipGame, dayId: string, matchId: string, now: number): TipGame {
  const tips = { ...game.tips }
  delete tips[matchId]
  const jokers = cleanJokers(game.jokers, (dayKey, m) => !(dayKey === dayId && m === matchId))
  return { ...game, jokers, days: game.days.map((d) => (d.id !== dayId ? d : { ...d, matches: d.matches.filter((m) => m.id !== matchId) })), tips, updatedAt: now }
}

/** Removes a match day with all its matches and tips. */
export function withoutDay(game: TipGame, dayId: string, now: number): TipGame {
  const day = game.days.find((d) => d.id === dayId)
  const tips = { ...game.tips }
  for (const m of day?.matches ?? []) delete tips[m.id]
  const jokers = cleanJokers(game.jokers, (dayKey) => dayKey !== dayId)
  return { ...game, jokers, days: game.days.filter((d) => d.id !== dayId), tips, updatedAt: now }
}

/** Removes a fellow player with all tips. */
export function withoutPlayer(game: TipGame, playerId: string, now: number): TipGame {
  const tips: TipGame['tips'] = {}
  for (const [matchId, byPlayer] of Object.entries(game.tips)) {
    const { [playerId]: _gone, ...rest } = byPlayer
    if (Object.keys(rest).length) tips[matchId] = rest
  }
  const jokers = cleanJokers(game.jokers, (_d, _m, p) => p !== playerId)
  const bonus = game.bonus?.map((q) => {
    const { [playerId]: _tip, ...rest } = q.tips
    return { ...q, tips: rest }
  })
  return { ...game, players: game.players.filter((p) => p.id !== playerId), tips, jokers, ...(bonus ? { bonus } : {}), updatedAt: now }
}

/** Keeps the jokers for which `keep(dayId, matchId, playerId)` is true (undefined when none are left). */
function cleanJokers(jokers: TipGame['jokers'], keep: (dayId: string, matchId: string, playerId: string) => boolean): TipGame['jokers'] {
  if (!jokers) return undefined
  const out: NonNullable<TipGame['jokers']> = {}
  for (const [dayId, byPlayer] of Object.entries(jokers)) {
    const clean = Object.fromEntries(Object.entries(byPlayer).filter(([p, m]) => keep(dayId, m, p)))
    if (Object.keys(clean).length) out[dayId] = clean
  }
  return Object.keys(out).length ? out : undefined
}

/** The joker match of a player on a day (only while jokers are switched on). */
export const jokerOf = (game: Pick<TipGame, 'jokerOn' | 'jokers'>, dayId: string, playerId: string): string | undefined => (game.jokerOn ? game.jokers?.[dayId]?.[playerId] : undefined)

/** Sets (matchId) or removes (null) the joker of a player on a day. */
export function withJoker(game: TipGame, dayId: string, playerId: string, matchId: string | null, now: number): TipGame {
  const byPlayer = { ...(game.jokers?.[dayId] ?? {}) }
  if (matchId) byPlayer[playerId] = matchId
  else delete byPlayer[playerId]
  const jokers = { ...(game.jokers ?? {}) }
  if (Object.keys(byPlayer).length) jokers[dayId] = byPlayer
  else delete jokers[dayId]
  const next: TipGame = { ...game, jokers, updatedAt: now }
  if (!Object.keys(jokers).length) delete next.jokers
  return next
}

/** Teams used in a match cannot be removed. */
export const teamInUse = (game: TipGame, teamId: string) => game.days.some((d) => d.matches.some((m) => m.home === teamId || m.away === teamId))

const clampGoals = (n: number) => Math.min(MAX_GOALS, Math.max(0, Math.round(n)))

// ---------------------------------------------------------------- points

const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0)

export interface TipPoints {
  points: number
  tendency: boolean
  /** Exact result */
  exact: boolean
}

/** Points of one tip for a result. */
export function tipPoints(rules: TipRules, tip: Score, result: Score): TipPoints {
  const tendency = sign(tip.home - tip.away) === sign(result.home - result.away)
  const exact = tip.home === result.home && tip.away === result.away
  if (!tendency) return { points: 0, tendency, exact }
  let points = rules.tendency
  if (tip.home === result.home) points += rules.homeGoals
  if (tip.away === result.away) points += rules.awayGoals
  if (tip.home - tip.away === result.home - result.away) points += rules.difference
  return { points, tendency, exact }
}

/** Points of a player's tip on a match of a day, doubled with the joker. */
export function matchPoints(game: TipGame, dayId: string, matchId: string, playerId: string, tip: Score, result: Score): TipPoints & { joker: boolean } {
  const p = tipPoints(game.rules, tip, result)
  const joker = jokerOf(game, dayId, playerId) === matchId
  return { ...p, points: joker ? p.points * 2 : p.points, joker }
}

/** Most points one match can give. */
export const maxMatchPoints = (r: TipRules) => r.tendency + r.homeGoals + r.awayGoals + r.difference

/** Points of every player on one match day (only finished matches count). */
export function dayPoints(game: TipGame, day: TipDay): Record<string, number> {
  const points: Record<string, number> = Object.fromEntries(game.players.map((p) => [p.id, 0]))
  for (const m of day.matches) {
    if (!m.result) continue
    for (const [playerId, tip] of Object.entries(game.tips[m.id] ?? {})) if (playerId in points) points[playerId] += matchPoints(game, day.id, m.id, playerId, tip, m.result).points
  }
  return points
}

/** Players with the most points on a day (only when the day has a result and someone tipped). */
export function dayWinners(game: TipGame, day: TipDay): string[] {
  if (!day.matches.some((m) => m.result)) return []
  const points = dayPoints(game, day)
  const tipped = game.players.filter((p) => day.matches.some((m) => m.result && game.tips[m.id]?.[p.id]))
  const best = Math.max(0, ...tipped.map((p) => points[p.id]))
  if (best === 0) return []
  return tipped.filter((p) => points[p.id] === best).map((p) => p.id)
}

export interface RankingRow {
  playerId: string
  name: string
  /** Shared rank for equal points and exact hits */
  rank: number
  points: number
  /** Tips on finished matches */
  tipped: number
  tendencies: number
  exact: number
  /** Right tendency in percent of tipped finished matches, null without */
  quote: number | null
  /** Match days with at least one tip */
  daysTipped: number
  dayWins: number
  /** Points from special tips (included in `points`) */
  bonus: number
  /** Bonus points for match days the player beat the expert (included in points) */
  duel: number
}

/** The ranking: points, then exact hits, then right tendencies, then name. */
export function ranking(game: TipGame): RankingRow[] {
  const rows: RankingRow[] = game.players.map((p) => ({ playerId: p.id, name: p.name, rank: 0, points: 0, tipped: 0, tendencies: 0, exact: 0, quote: null, daysTipped: 0, dayWins: 0, bonus: 0, duel: 0 }))
  const byId = new Map(rows.map((r) => [r.playerId, r]))
  for (const day of game.days) {
    const tippedDay = new Set<string>()
    for (const m of day.matches) {
      for (const [playerId, tip] of Object.entries(game.tips[m.id] ?? {})) {
        const row = byId.get(playerId)
        if (!row) continue
        tippedDay.add(playerId)
        if (!m.result) continue
        const p = matchPoints(game, day.id, m.id, playerId, tip, m.result)
        row.tipped++
        row.points += p.points
        if (p.tendency) row.tendencies++
        if (p.exact) row.exact++
      }
    }
    for (const id of tippedDay) byId.get(id)!.daysTipped++
    for (const id of dayWinners(game, day)) byId.get(id)!.dayWins++
  }
  const extra = bonusPoints(game)
  const duel = expertBonusPoints(game)
  for (const r of rows) {
    r.bonus = extra[r.playerId] ?? 0
    r.duel = duel[r.playerId] ?? 0
    r.points += r.bonus + r.duel
  }
  for (const r of rows) if (r.tipped) r.quote = Math.round((r.tendencies / r.tipped) * 100)
  rows.sort((a, b) => b.points - a.points || b.exact - a.exact || b.tendencies - a.tendencies || a.name.localeCompare(b.name, 'de'))
  rows.forEach((r, i) => {
    const before = rows[i - 1]
    r.rank = before && before.points === r.points && before.exact === r.exact && before.tendencies === r.tendencies ? before.rank : i + 1
  })
  return rows
}

// ---------------------------------------------------------------- league table

export type TableMode = 'all' | 'home' | 'away'

export interface TableRow {
  teamId: string
  rank: number
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

/** League table from the results (3 points a win, 1 a draw); all, home or away matches. */
/** Competition of a match: its own, else the game's league, else '' (none). */
export const competitionOf = (game: Pick<TipGame, 'league'>, m: Pick<TipMatch, 'competition'>) => m.competition || game.league || ''

/** Longest picture (data address) of a tip game */
export const MAX_PICTURE = 180_000

/** "chat.whatsapp.com/x" → "https://chat.whatsapp.com/x"; null unless it is a web address (http/https only). */
export function cleanLinkUrl(input: string): string | null {
  const t = input.trim()
  if (!t || /\s/.test(t) || t.length > 500) return null
  const full = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`
  try {
    const u = new URL(full)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : null
  } catch {
    return null
  }
}

function linkFromData(v: unknown): TipLink | null {
  if (!isRecord(v) || typeof v.url !== 'string') return null
  const url = cleanLinkUrl(v.url)
  if (!url) return null
  const label = text(v.label, 30)
  return { url, ...(label ? { label } : {}) }
}

/** Longest news text of a tip game */
export const MAX_NEWS = 3000

/** Most competition colors kept per tip game */
export const MAX_COLORS = 40

/** Color of a match's competition chosen in the settings, undefined = none. */
export const competitionColor = (game: Pick<TipGame, 'league' | 'colors'>, m: Pick<TipMatch, 'competition'>): string | undefined => game.colors?.[competitionOf(game, m)]

/** Sets (or with null removes) the color of a competition. */
export function withCompetitionColor<T extends TipGame>(game: T, competition: string, color: string | null, now: number): T {
  const colors = { ...game.colors }
  if (color) colors[competition] = color
  else delete colors[competition]
  const next = { ...game, updatedAt: now }
  if (Object.keys(colors).length) next.colors = colors
  else delete next.colors
  return next
}

/** All competitions of the game in order of first appearance ('' = matches without one). */
export function competitions(game: TipGame): string[] {
  const out: string[] = []
  for (const d of game.days) for (const m of d.matches) if (!out.includes(competitionOf(game, m))) out.push(competitionOf(game, m))
  return out
}

/** Competition the main table is about: the game's league when other competitions are mixed in, else all matches (undefined). */
export function mainCompetition(game: TipGame): string | undefined {
  const list = competitions(game)
  return game.league && list.includes(game.league) && list.length > 1 ? game.league : undefined
}

/** League table; with `competition` only the matches of that competition (undefined = all matches). */
export function leagueTable(game: TipGame, mode: TableMode = 'all', competition?: string): TableRow[] {
  const rows = new Map<string, TableRow>(game.teams.map((t) => [t.id, { teamId: t.id, rank: 0, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }]))
  const add = (teamId: string, own: number, other: number) => {
    const r = rows.get(teamId)
    if (!r) return
    r.played++
    r.goalsFor += own
    r.goalsAgainst += other
    if (own > other) {
      r.won++
      r.points += 3
    } else if (own === other) {
      r.drawn++
      r.points += 1
    } else r.lost++
  }
  const counts = (m: TipMatch) => competition === undefined || competitionOf(game, m) === competition
  for (const d of game.days)
    for (const m of d.matches) {
      if (!m.result || !counts(m)) continue
      if (mode !== 'away') add(m.home, m.result.home, m.result.away)
      if (mode !== 'home') add(m.away, m.result.away, m.result.home)
    }
  const name = (id: string) => game.teams.find((t) => t.id === id)?.name ?? ''
  const used = new Set(game.days.flatMap((d) => d.matches.flatMap((m) => (counts(m) ? [m.home, m.away] : []))))
  const list = [...rows.values()].filter((r) => used.has(r.teamId))
  const diff = (r: TableRow) => r.goalsFor - r.goalsAgainst
  list.sort((a, b) => b.points - a.points || diff(b) - diff(a) || b.goalsFor - a.goalsFor || name(a.teamId).localeCompare(name(b.teamId), 'de'))
  list.forEach((r, i) => {
    const before = list[i - 1]
    r.rank = before && before.points === r.points && diff(before) === diff(r) && before.goalsFor === r.goalsFor ? before.rank : i + 1
  })
  return list
}

// ---------------------------------------------------------------- dates

/** Kick-off as comparable text "YYYY-MM-DDTHH:MM" (no time = start of the day), null without date. */
export const kickoff = (m: Pick<TipMatch, 'date' | 'time'>) => (m.date ? `${m.date}T${m.time || '00:00'}` : null)

/** The match has started (tips after this are late). `now` as "YYYY-MM-DDTHH:MM". */
export const started = (m: Pick<TipMatch, 'date' | 'time'>, now: string) => {
  const k = kickoff(m)
  return k !== null && k <= now
}

/** First kick-off of a day (deadline for the tips), null without dates. */
export function dayDeadline(day: TipDay): string | null {
  const all = day.matches.map(kickoff).filter((k): k is string => k !== null)
  return all.length ? all.sort()[0] : null
}

/** The day to show first: the first one with a match without result, else the last one. */
export function currentDay(game: TipGame): TipDay | undefined {
  return game.days.find((d) => d.matches.some((m) => !m.result)) ?? game.days.at(-1)
}

/** "So 12.01. 15:30" */
export function kickoffText(m: Pick<TipMatch, 'date' | 'time'>): string {
  if (!m.date) return ''
  const [y, mo, d] = m.date.split('-').map(Number)
  const day = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(y, mo - 1, d).getDay()]
  return `${day} ${String(d).padStart(2, '0')}.${String(mo).padStart(2, '0')}.${m.time ? ` ${m.time}` : ''}`
}

/** "1. Gekko 357" / "2. Herta-Pate [345]" lines of an earlier season (entered by hand). */
export function parseHonorLines(text: string): Honor['places'] {
  const places: Honor['places'] = []
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*(\d{1,2})\s*[.)]?\s+(.+?)(?:\s*[[(]?\s*(\d{1,5})\s*(?:p\.?|punkte)?\s*[\])]?)?\s*$/i.exec(raw)
    if (m && m[2].trim()) places.push({ rank: Number(m[1]), name: m[2].trim().slice(0, 80), points: m[3] ? Number(m[3]) : 0 })
  }
  return places.slice(0, 10)
}
