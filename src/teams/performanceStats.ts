// Who is rated and what the ratings add up to over a season: per player the mean mark of the
// matches and of the trainings, the number of ratings and the course over time.

import type { Attendance } from './attendance'
import type { Match } from './match'
import { ratingTotal } from './performance'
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
    if (total !== null) points.push({ date: m.date, kind: 'match', label: m.opponent.trim() || 'Spiel', total })
  }
  for (const a of attendances) {
    const total = ratingTotal(a.ratings, playerId)
    if (total !== null) points.push({ date: a.date, kind: 'training', label: sessionTitles.get(a.id) || 'Training', total })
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
