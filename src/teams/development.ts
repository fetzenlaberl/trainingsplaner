// Overview of the squad's development: latest assessment, open goals, who is due for an assessment.
import { latestRating, openGoals, overdueGoals, ratingAverage, sortedObservations, type PlayerObservation, type PlayerRating } from './playerProfile'
import { talkState } from './playerTalks'
import { inRange, presetRange } from './seasonStats'
import type { Team, TeamPlayer } from './team'

/** After this many days without an assessment the overview says "lange nicht eingeschätzt". */
export const STALE_DAYS = 42

export interface DevelopmentRow {
  player: TeamPlayer
  latest: PlayerRating | undefined
  /** Days since the latest assessment; null = never assessed */
  daysSince: number | null
  /** Never assessed, or longer than STALE_DAYS ago */
  stale: boolean
  average: number | null
  openGoals: number
  overdueGoals: number
  reachedGoals: number
  /** Newest observation with a text */
  lastNote: PlayerObservation | undefined
  /** Days since then; null = nothing noted yet */
  noteDays: number | null
  /** Days since the latest talk; null = none yet */
  talkDays: number | null
  /** Day of the next planned talk "YYYY-MM-DD"; null = none */
  nextTalk: string | null
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)
}

export function developmentRows(team: Team, today: string): DevelopmentRow[] {
  return team.players.map((player) => {
    const latest = latestRating(player.profile)
    const lastNote = sortedObservations(player.profile?.observations).find((o) => o.text.trim())
    const talks = talkState(player.profile?.talks, today)
    const daysSince = latest ? Math.max(0, daysBetween(latest.date, today)) : null
    return {
      player,
      latest,
      daysSince,
      stale: daysSince === null || daysSince > STALE_DAYS,
      average: ratingAverage(latest),
      openGoals: openGoals(player.profile).length,
      overdueGoals: overdueGoals(player.profile, today).length,
      reachedGoals: (player.profile?.goals ?? []).filter((g) => g.doneAt).length,
      lastNote,
      noteDays: lastNote ? Math.max(0, daysBetween(lastNote.date, today)) : null,
      talkDays: talks.last ? daysBetween(talks.last.date, today) : null,
      nextTalk: talks.next?.date ?? null,
    }
  })
}

export type DevelopmentSort = 'squad' | 'name' | 'due' | 'average' | 'goals' | 'notes' | 'talks'

export const DEVELOPMENT_SORTS: { key: DevelopmentSort; name: string }[] = [
  { key: 'squad', name: 'Kader-Reihenfolge' },
  { key: 'name', name: 'Name' },
  { key: 'due', name: 'Am längsten nicht eingeschätzt' },
  { key: 'average', name: 'Schnitt (höchster zuerst)' },
  { key: 'goals', name: 'Offene Ziele (meiste zuerst)' },
  { key: 'notes', name: 'Am längsten nichts notiert' },
  { key: 'talks', name: 'Am längsten kein Gespräch' },
]

export function sortDevelopment(rows: DevelopmentRow[], key: DevelopmentSort): DevelopmentRow[] {
  const result = [...rows]
  if (key === 'name') result.sort((a, b) => a.player.name.localeCompare(b.player.name, 'de'))
  if (key === 'due') result.sort((a, b) => (b.daysSince ?? Infinity) - (a.daysSince ?? Infinity))
  if (key === 'average') result.sort((a, b) => (b.average ?? -1) - (a.average ?? -1))
  if (key === 'goals') result.sort((a, b) => b.overdueGoals - a.overdueGoals || b.openGoals - a.openGoals)
  if (key === 'notes') result.sort((a, b) => (b.noteDays ?? Infinity) - (a.noteDays ?? Infinity) || 0)
  if (key === 'talks') result.sort((a, b) => (b.talkDays ?? Infinity) - (a.talkDays ?? Infinity) || 0)
  return result
}

export type ObservationRange = 'month' | 'season' | 'all'
export const OBSERVATION_RANGES: { key: ObservationRange; name: string }[] = [
  { key: 'month', name: 'Letzte 4 Wochen' },
  { key: 'season', name: 'Diese Saison' },
  { key: 'all', name: 'Alles' },
]

export interface ObservationFilter {
  /** null = the whole squad */
  playerId: string | null
  range: ObservationRange
}

/** Observations of the squad, newest first (empty ones are left out). */
export function teamObservations(team: Team, filter: ObservationFilter, today: string): { player: TeamPlayer; observation: PlayerObservation }[] {
  const wanted = (date: string) => (filter.range === 'month' ? daysBetween(date, today) <= 28 : inRange(date, presetRange(filter.range, today)))
  return team.players
    .filter((p) => filter.playerId === null || p.id === filter.playerId)
    .flatMap((player) => sortedObservations(player.profile?.observations).map((observation) => ({ player, observation })))
    .filter(({ observation }) => observation.text.trim() !== '' && wanted(observation.date))
    .sort((a, b) => b.observation.date.localeCompare(a.observation.date))
}

/** "heute", "vor 1 Tag", "vor 12 Tagen", "noch nie" */
export function sinceText(daysSince: number | null): string {
  if (daysSince === null) return 'noch nie'
  if (daysSince === 0) return 'heute'
  return daysSince === 1 ? 'vor 1 Tag' : `vor ${daysSince} Tagen`
}
