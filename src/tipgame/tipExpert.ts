// Expert tip ("🎓 Experte"): one extra tipper the whole group plays against, round by round – like
// "everybody against the TV pundit". The game master types the expert's tips (e.g. from a pundit) or
// lets the app work them out from the results so far. The expert is not in the normal ranking; per
// match day each player either beats him, draws or loses, optionally with bonus points for a win.

import { dayPoints, tipPoints, type Score, type TipDay, type TipGame, type TipMatch } from './tipGame'

export interface TipExpert {
  /** Shown name, e.g. "Experte" or the pundit's name */
  name: string
  /** Tip per match id */
  tips: Record<string, Score>
  /** Points added to the ranking for every match day a player beats the expert (0 = none) */
  bonus?: number
  /**
   * Name of the expert of one match day (a different pundit each week, e.g. who sent his tips over a
   * link). A day without an entry belongs to `name`; while that is the neutral "Experte" the day's
   * expert is the calculator of that week: "Experte_181226" (see expertNameOf).
   */
  days?: Record<string, string>
  /**
   * Server time up to which the tips sent over expert links have been taken over (ISO). The next fetch
   * asks only for newer ones; none yet = ask for all. Independent of the fetch of players' tips, so a
   * link tip is not lost when that fetch moved on without it.
   */
  fetched?: string
}

export const EXPERT_NAME = 'Experte'
export const MAX_EXPERT_BONUS = 10
/** Bonus per beaten match day for an expert that is switched on now (existing experts keep theirs) */
export const DEFAULT_EXPERT_BONUS = 3

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const goals = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 99 ? v : null)

/** Reads a stored expert; tips to unknown matches are dropped. */
export function expertFromData(v: unknown, matchIds: Set<string>): TipExpert | undefined {
  if (!isRecord(v)) return undefined
  const tips: Record<string, Score> = {}
  if (isRecord(v.tips))
    for (const [id, s] of Object.entries(v.tips)) {
      if (!matchIds.has(id) || !isRecord(s)) continue
      const home = goals(s.home)
      const away = goals(s.away)
      if (home !== null && away !== null) tips[id] = { home, away }
    }
  const name = typeof v.name === 'string' ? v.name.trim().slice(0, 40) : ''
  const fetched = typeof v.fetched === 'string' && !Number.isNaN(Date.parse(v.fetched)) ? new Date(Date.parse(v.fetched)).toISOString() : undefined
  const days: Record<string, string> = {}
  if (isRecord(v.days))
    for (const [id, n] of Object.entries(v.days)) {
      const dayName = typeof n === 'string' ? n.trim().slice(0, 40) : ''
      if (dayName && id.length <= 80 && Object.keys(days).length < 200) days[id] = dayName
    }
  const bonus = typeof v.bonus === 'number' && Number.isInteger(v.bonus) ? Math.min(MAX_EXPERT_BONUS, Math.max(0, v.bonus)) : 0
  return { name: name || EXPERT_NAME, tips, ...(bonus ? { bonus } : {}), ...(Object.keys(days).length ? { days } : {}), ...(fetched ? { fetched } : {}) }
}

/** "181226" for 2026-12-18: the date of the match day's first match, null without dates. */
function dayStamp(day: TipDay): string | null {
  const first = day.matches.map((m) => m.date).filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()[0]
  return first ? `${first.slice(8, 10)}${first.slice(5, 7)}${first.slice(2, 4)}` : null
}

/** The neutral name of a calculated expert of one match day: "Experte_181226" (date of the day). */
export function calculatedExpertName(game: TipGame, day: TipDay): string {
  const stamp = dayStamp(day)
  return `${EXPERT_NAME}_${stamp ?? `Tag${game.days.indexOf(day) + 1}`}`
}

/**
 * Who the expert of a match day is: the name set for that day (a human pundit of the week), else the
 * season's expert when he has a name of his own, else the calculator of that day (Experte_ddmmyy) –
 * so every week of calculated tips is its own line in the experts' ranking.
 */
export function expertNameOf(game: TipGame, day: TipDay): string {
  const e = game.expert
  if (!e) return EXPERT_NAME
  return e.days?.[day.id] ?? (e.name !== EXPERT_NAME ? e.name : calculatedExpertName(game, day))
}

/** Sets (or with an empty name removes) the name of the expert of one match day. */
export function withExpertDayName<T extends TipGame>(game: T, dayId: string, name: string, now: number): T {
  if (!game.expert) return game
  const days = { ...(game.expert.days ?? {}) }
  const clean = name.trim().slice(0, 40)
  if (clean) days[dayId] = clean
  else delete days[dayId]
  const expert: TipExpert = { ...game.expert, days }
  if (!Object.keys(days).length) delete expert.days
  return { ...game, expert, updatedAt: now }
}

/** Switches the expert on (empty) or off. */
export function withExpertOn<T extends TipGame>(game: T, on: boolean, now: number): T {
  const next = { ...game, updatedAt: now }
  if (on) next.expert = game.expert ?? { name: EXPERT_NAME, tips: {}, bonus: DEFAULT_EXPERT_BONUS }
  else delete next.expert
  return next
}

export function withExpertSettings<T extends TipGame>(game: T, change: Partial<Pick<TipExpert, 'name' | 'bonus'>>, now: number): T {
  if (!game.expert) return game
  const expert = { ...game.expert, ...change }
  if (!expert.bonus) delete expert.bonus
  return { ...game, expert, updatedAt: now }
}

/** Sets (or with null removes) the expert's tip on a match. */
export function withExpertTip<T extends TipGame>(game: T, matchId: string, tip: Score | null, now: number): T {
  if (!game.expert) return game
  const tips = { ...game.expert.tips }
  if (tip) tips[matchId] = { home: Math.min(99, Math.max(0, Math.round(tip.home))), away: Math.min(99, Math.max(0, Math.round(tip.away))) }
  else delete tips[matchId]
  return { ...game, expert: { ...game.expert, tips }, updatedAt: now }
}

// ---------------------------------------------------------------- calculator

/** Goals per game in an average match (home, away) when nothing is known yet. */
const BASE = { home: 1.55, away: 1.2 }
/** How many matches a team needs before its own numbers count half */
const TRUST = 4

interface TeamForm {
  games: number
  scored: number
  conceded: number
}

/** Goals scored and conceded per team from all results of the tip game (before `before`, if given). */
function teamForms(game: TipGame, before?: TipMatch): Map<string, TeamForm> {
  const forms = new Map<string, TeamForm>()
  const add = (team: string, scored: number, conceded: number) => {
    const f = forms.get(team) ?? { games: 0, scored: 0, conceded: 0 }
    forms.set(team, { games: f.games + 1, scored: f.scored + scored, conceded: f.conceded + conceded })
  }
  const cut = before?.date ? `${before.date}T${before.time || '00:00'}` : null
  for (const d of game.days)
    for (const m of d.matches) {
      if (!m.result || m === before) continue
      if (cut && m.date && `${m.date}T${m.time || '00:00'}` >= cut) continue
      add(m.home, m.result.home, m.result.away)
      add(m.away, m.result.away, m.result.home)
    }
  return forms
}

/**
 * Works out a tip from the results in the tip game: expected goals of each side from how many the
 * team scores and the opponent concedes (both pulled towards the average while there are few
 * matches), with a home advantage, then rounded. Without any results: 2:1 for the home side.
 */
export function calculatedTip(game: TipGame, match: TipMatch): Score {
  const forms = teamForms(game, match)
  const all = [...forms.values()]
  const games = all.reduce((s, f) => s + f.games, 0)
  const avg = games ? all.reduce((s, f) => s + f.scored, 0) / games : (BASE.home + BASE.away) / 2
  // per-team rate, trusted more with more matches
  const rate = (f: TeamForm | undefined, key: 'scored' | 'conceded') => {
    if (!f?.games) return avg
    const w = f.games / (f.games + TRUST)
    return w * (f[key] / f.games) + (1 - w) * avg
  }
  const home = forms.get(match.home)
  const away = forms.get(match.away)
  const factor = avg > 0 ? 1 / avg : 1
  const homeXg = (BASE.home / ((BASE.home + BASE.away) / 2)) * rate(home, 'scored') * rate(away, 'conceded') * factor
  const awayXg = (BASE.away / ((BASE.home + BASE.away) / 2)) * rate(away, 'scored') * rate(home, 'conceded') * factor
  let h = Math.round(homeXg)
  let a = Math.round(awayXg)
  // a clear favourite should not end in a draw tip
  if (h === a && Math.abs(homeXg - awayXg) >= 0.35) {
    if (homeXg > awayXg) h++
    else a++
  }
  return { home: Math.min(9, h), away: Math.min(9, a) }
}

/** Fills the expert's empty tips of a day (only matches for which `isOpen` holds). */
export function withCalculatedTips<T extends TipGame>(game: T, day: TipDay, isOpen: (m: TipMatch) => boolean, now: number): { game: T; count: number } {
  if (!game.expert) return { game, count: 0 }
  let next = game
  let count = 0
  for (const m of day.matches) {
    if (game.expert.tips[m.id] || !isOpen(m)) continue
    next = withExpertTip(next, m.id, calculatedTip(game, m), now)
    count++
  }
  return { game: next, count }
}

// ---------------------------------------------------------------- duel

export type DuelOutcome = 'won' | 'draw' | 'lost'

export interface DayDuel {
  expertPoints: number
  /** Only players who tipped a finished match of the day */
  players: Record<string, { points: number; outcome: DuelOutcome }>
  /** All matches of the day have a result */
  finished: boolean
}

/** Expert's points on a day (finished matches only, no joker). */
export function expertDayPoints(game: TipGame, day: TipDay): number {
  let points = 0
  for (const m of day.matches) {
    const tip = game.expert?.tips[m.id]
    if (tip && m.result) points += tipPoints(game.rules, tip, m.result).points
  }
  return points
}

/** Players against the expert on one day; null without an expert or without any result. */
export function dayDuel(game: TipGame, day: TipDay): DayDuel | null {
  if (!game.expert || !day.matches.some((m) => m.result)) return null
  const expertPoints = expertDayPoints(game, day)
  const points = dayPoints(game, day)
  const players: DayDuel['players'] = {}
  for (const p of game.players) {
    if (!day.matches.some((m) => m.result && game.tips[m.id]?.[p.id])) continue
    const own = points[p.id] ?? 0
    players[p.id] = { points: own, outcome: own > expertPoints ? 'won' : own === expertPoints ? 'draw' : 'lost' }
  }
  return { expertPoints, players, finished: day.matches.every((m) => m.result) }
}

export interface DuelRow {
  playerId: string
  name: string
  won: number
  draw: number
  lost: number
}

/** Season against the expert: only finished match days count. Most wins first. */
export function expertSeason(game: TipGame): DuelRow[] {
  if (!game.expert) return []
  const rows = new Map(game.players.map((p) => [p.id, { playerId: p.id, name: p.name, won: 0, draw: 0, lost: 0 }]))
  for (const day of game.days) {
    const duel = dayDuel(game, day)
    if (!duel?.finished) continue
    for (const [id, r] of Object.entries(duel.players)) rows.get(id)![r.outcome]++
  }
  return [...rows.values()].filter((r) => r.won + r.draw + r.lost > 0).sort((a, b) => b.won - a.won || a.lost - b.lost || a.name.localeCompare(b.name, 'de'))
}

/** Bonus points per player for beaten expert days (only with `expert.bonus`). */
export function expertBonusPoints(game: TipGame): Record<string, number> {
  const bonus = game.expert?.bonus ?? 0
  if (!bonus) return {}
  return Object.fromEntries(expertSeason(game).filter((r) => r.won).map((r) => [r.playerId, r.won * bonus]))
}

/** Expert's points over the season (finished matches). */
export function expertTotal(game: TipGame): number {
  return game.days.reduce((s, d) => s + expertDayPoints(game, d), 0)
}
