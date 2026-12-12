// Phase 3 of the tip game: statistics (points curve, ranks per day, head-to-head, most frequent
// tips and results, league table over time) and the Hall of Fame. Nothing here is stored.

import { dayPoints, leagueTable, mainCompetition, ranking, tipPoints, type TipGame } from './tipGame'

/** Match days that have at least one result, in order */
const playedDays = (game: TipGame) => game.days.filter((d) => d.matches.some((m) => m.result))

export interface CurveSeries {
  playerId: string
  name: string
  /** Points after each played day (cumulative) */
  points: number[]
  /** Rank after each played day (shared ranks for equal points) */
  ranks: number[]
}

export interface PointsCurve {
  days: { id: string; name: string }[]
  series: CurveSeries[]
}

/** Cumulative points and the rank of every fellow player after each match day with results. */
export function pointsCurve(game: TipGame): PointsCurve {
  const days = playedDays(game)
  const series: CurveSeries[] = game.players.map((p) => ({ playerId: p.id, name: p.name, points: [], ranks: [] }))
  const total: Record<string, number> = Object.fromEntries(game.players.map((p) => [p.id, 0]))
  days.forEach((day, i) => {
    const pts = dayPoints(game, day)
    for (const p of game.players) total[p.id] += pts[p.id] ?? 0
    const sorted = [...game.players].sort((a, b) => total[b.id] - total[a.id])
    for (const s of series) {
      s.points[i] = total[s.playerId]
      s.ranks[i] = sorted.findIndex((p) => total[p.id] === total[s.playerId]) + 1
    }
  })
  return { days: days.map((d) => ({ id: d.id, name: d.name })), series }
}

export interface HeadToHead {
  days: { name: string; a: number; b: number }[]
  winsA: number
  winsB: number
  draws: number
  totalA: number
  totalB: number
  /** Matches where both tipped exactly the same */
  sameTips: number
}

/** Two fellow players compared day by day. */
export function headToHead(game: TipGame, a: string, b: string): HeadToHead {
  const h: HeadToHead = { days: [], winsA: 0, winsB: 0, draws: 0, totalA: 0, totalB: 0, sameTips: 0 }
  for (const day of playedDays(game)) {
    const pts = dayPoints(game, day)
    const pa = pts[a] ?? 0
    const pb = pts[b] ?? 0
    h.days.push({ name: day.name, a: pa, b: pb })
    h.totalA += pa
    h.totalB += pb
    if (pa > pb) h.winsA++
    else if (pb > pa) h.winsB++
    else h.draws++
  }
  for (const d of game.days)
    for (const m of d.matches) {
      const ta = game.tips[m.id]?.[a]
      const tb = game.tips[m.id]?.[b]
      if (ta && tb && ta.home === tb.home && ta.away === tb.away) h.sameTips++
    }
  return h
}

export interface ScoreCount {
  score: string
  count: number
}

const countScores = (scores: { home: number; away: number }[], limit: number): ScoreCount[] => {
  const counts = new Map<string, number>()
  for (const s of scores) counts.set(`${s.home}:${s.away}`, (counts.get(`${s.home}:${s.away}`) ?? 0) + 1)
  return [...counts.entries()]
    .map(([score, count]) => ({ score, count }))
    .sort((x, y) => y.count - x.count || x.score.localeCompare(y.score))
    .slice(0, limit)
}

/** How often which result was tipped, and how often it really happened. */
export function scoreFrequencies(game: TipGame, limit = 8): { tips: ScoreCount[]; results: ScoreCount[]; tipCount: number; resultCount: number } {
  const tips = Object.values(game.tips).flatMap((byPlayer) => Object.values(byPlayer))
  const results = game.days.flatMap((d) => d.matches.flatMap((m) => (m.result ? [m.result] : [])))
  return { tips: countScores(tips, limit), results: countScores(results, limit), tipCount: tips.length, resultCount: results.length }
}

/** Best single days: the highest day scores of all players. */
export function bestDays(game: TipGame, limit = 5): { name: string; day: string; points: number }[] {
  const list: { name: string; day: string; points: number }[] = []
  for (const day of playedDays(game)) {
    const pts = dayPoints(game, day)
    for (const p of game.players) {
      const tipped = day.matches.some((m) => m.result && game.tips[m.id]?.[p.id])
      if (tipped) list.push({ name: p.name, day: day.name, points: pts[p.id] })
    }
  }
  return list.sort((a, b) => b.points - a.points).slice(0, limit)
}

/** Matches that were hardest: fewest points on average per tip. */
export function surpriseMatches(game: TipGame, limit = 5): { label: string; result: string; tips: number; hits: number }[] {
  const team = (id: string) => game.teams.find((t) => t.id === id)?.short ?? '?'
  const list = game.days.flatMap((d) =>
    d.matches.flatMap((m) => {
      if (!m.result) return []
      const tips = Object.values(game.tips[m.id] ?? {})
      if (!tips.length) return []
      const hits = tips.filter((t) => tipPoints(game.rules, t, m.result!).tendency).length
      return [{ label: `${team(m.home)}–${team(m.away)}`, result: `${m.result.home}:${m.result.away}`, tips: tips.length, hits }]
    }),
  )
  return list.sort((a, b) => a.hits / a.tips - b.hits / b.tips || b.tips - a.tips).slice(0, limit)
}

/** Rank of every team after each match day with results. */
export function tableHistory(game: TipGame): { days: string[]; teams: { teamId: string; ranks: number[] }[] } {
  const days = playedDays(game)
  const ranks = new Map<string, number[]>()
  days.forEach((day, i) => {
    const upTo = game.days.slice(0, game.days.indexOf(day) + 1)
    for (const r of leagueTable({ ...game, days: upTo }, 'all', mainCompetition(game))) {
      if (!ranks.has(r.teamId)) ranks.set(r.teamId, [])
      ranks.get(r.teamId)![i] = r.rank
    }
  })
  const last = days.length - 1
  return {
    days: days.map((d) => d.name),
    teams: [...ranks.entries()].map(([teamId, r]) => ({ teamId, ranks: r })).sort((a, b) => (a.ranks[last] ?? 99) - (b.ranks[last] ?? 99)),
  }
}

export interface HallEntry {
  gameId: string
  title: string
  season: string
  places: { rank: number; name: string; points: number }[]
  /** Entered by hand (an earlier season): id of the honor */
  honorId?: string
}

/** Winners of all finished tip games (top 3, shared places included) plus the entries by hand, newest season first. */
export function hallOfFame(games: TipGame[]): HallEntry[] {
  const entries: HallEntry[] = []
  for (const g of games) {
    if (g.closed) {
      const places = ranking(g)
        .filter((r) => r.rank <= 3 && r.points > 0)
        .map((r) => ({ rank: r.rank, name: r.name, points: r.points }))
      if (places.length) entries.push({ gameId: g.id, title: g.name, season: g.season, places })
    }
    for (const h of g.honors ?? []) entries.push({ gameId: g.id, title: g.name, season: h.season, places: h.places, honorId: h.id })
  }
  return entries.sort((a, b) => b.season.localeCompare(a.season, 'de', { numeric: true }))
}
