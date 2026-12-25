// Who is rated and what the ratings add up to over a season: per player the mean mark of the
// matches and of the trainings, the number of ratings and the course over time.

import type { Attendance } from './attendance'
import type { Match } from './match'
import { matchPlayerStats } from './matchStats'
import { DEFAULT_CRITERIA, ratingTotal } from './performance'
import type { Team, TeamPlayer } from './team'

/** Players of a match report to rate (starters and bench), as squad players. */
export function matchRatedPlayers(match: Match, team: Team): TeamPlayer[] {
  const byId = new Map(team.players.map((p) => [p.id, p]))
  return match.players.map((mp) => byId.get(mp.playerId) ?? { id: mp.playerId, name: mp.name, number: mp.number, position: null, starter: false })
}

export interface RatingPoint {
  date: string
  kind: 'match' | 'training'
  /** Opponent or session title */
  label: string
  total: number
  /** Man of the Match in this match or training */
  motm?: true
}

/** All ratings of one player, oldest first. */
export function playerRatingPoints(
  playerId: string,
  matches: Match[],
  attendances: Attendance[],
  sessionTitles: Map<string, string> = new Map(),
): RatingPoint[] {
  const points: RatingPoint[] = []
  for (const m of matches) {
    const total = ratingTotal(m.ratings, playerId)
    if (total !== null) points.push({ date: m.date, kind: 'match', label: m.opponent.trim() || 'Spiel', total, ...(m.ratings?.motm === playerId ? { motm: true } : {}) })
  }
  for (const a of attendances) {
    const total = ratingTotal(a.ratings, playerId)
    if (total !== null) points.push({ date: a.date, kind: 'training', label: sessionTitles.get(a.id) || 'Training', total, ...(a.ratings?.motm === playerId ? { motm: true } : {}) })
  }
  return points.sort((a, b) => a.date.localeCompare(b.date))
}

export interface RatingSummary {
  matchAvg: number | null
  matchCount: number
  trainingAvg: number | null
  trainingCount: number
}

const mean = (list: number[]) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : null)

export function ratingSummary(points: RatingPoint[]): RatingSummary {
  const m = points.filter((p) => p.kind === 'match').map((p) => p.total)
  const t = points.filter((p) => p.kind === 'training').map((p) => p.total)
  return { matchAvg: mean(m), matchCount: m.length, trainingAvg: mean(t), trainingCount: t.length }
}

export interface CriterionAverage {
  name: string
  avg: number
  count: number
}

/**
 * Mean points per criterion (by name, so renamed teams still add up) of all detailed ratings of
 * the player – the measured counterpart of the hand-made assessment in the profile.
 */
export function criteriaAverages(playerId: string, matches: Pick<Match, 'ratings'>[], attendances: Pick<Attendance, 'ratings'>[]): CriterionAverage[] {
  const sums = new Map<string, number[]>()
  for (const r of [...matches.map((m) => m.ratings), ...attendances.map((a) => a.ratings)]) {
    if (!r?.detailed) continue
    const parts = r.players[playerId]?.parts
    if (!parts) continue
    for (const c of r.criteria ?? DEFAULT_CRITERIA) {
      const v = parts[c.id]
      if (v === undefined) continue
      sums.set(c.name, [...(sums.get(c.name) ?? []), v])
    }
  }
  return [...sums].map(([name, list]) => ({ name, avg: mean(list)!, count: list.length }))
}

/**
 * For "⚡ Schnell bewerten" in a match: bench players who did not come on (pre-set to "not
 * played") and the minutes per player as a hint ("67 Min.", "nicht eingewechselt").
 */
export function matchQuickInfo(match: Pick<Match, 'players' | 'events' | 'durationMin'>): { zero: string[]; hints: Record<string, string> } {
  const zero: string[] = []
  const hints: Record<string, string> = {}
  for (const s of matchPlayerStats(match)) {
    if (!s.appeared) {
      zero.push(s.playerId)
      hints[s.playerId] = 'nicht eingewechselt'
    } else hints[s.playerId] = s.minutes === null ? '? Min.' : `${s.minutes} Min.`
  }
  return { zero, hints }
}

/** How many of the latest marks make the "Form" of a player */
export const FORM_LAST = 5
const FORM_STEP = 0.3

export interface PlayerForm {
  /** Average of the latest FORM_LAST marks (one decimal) */
  average: number
  /** Number of marks used (1 … FORM_LAST) */
  count: number
  /** Latest marks clearly above/below the earlier ones (only with earlier marks) */
  trend: 'up' | 'down' | null
}

/** Form from rating points (oldest first): mean of the latest five, trend against everything before. */
export function playerForm(points: RatingPoint[]): PlayerForm | null {
  if (points.length === 0) return null
  const recent = points.slice(-FORM_LAST).map((p) => p.total)
  const earlier = points.slice(0, -FORM_LAST).map((p) => p.total)
  const average = mean(recent) ?? 0
  const before = mean(earlier)
  let trend: PlayerForm['trend'] = null
  if (before !== null) {
    if (average - before >= FORM_STEP) trend = 'up'
    else if (before - average >= FORM_STEP) trend = 'down'
  }
  return { average, count: recent.length, trend }
}

/** Form of every squad player of one team (player id → form; players without marks are missing). */
export function squadForm(team: Team, matches: Match[], attendances: Attendance[]): Map<string, PlayerForm> {
  const mine = matches.filter((m) => m.teamId === team.id)
  const sessions = attendances.filter((a) => a.teamId === team.id)
  const result = new Map<string, PlayerForm>()
  for (const p of team.players) {
    const form = playerForm(playerRatingPoints(p.id, mine, sessions))
    if (form) result.set(p.id, form)
  }
  return result
}

export const trendArrow = (t: PlayerForm['trend']) => (t === 'up' ? '↗' : t === 'down' ? '↘' : '')
