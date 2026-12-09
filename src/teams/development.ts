// Overview of the squad's development: latest assessment, open goals, who is due for an assessment.
import { latestRating, openGoals, overdueGoals, ratingAverage, type PlayerRating } from './playerProfile'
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
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)
}

export function developmentRows(team: Team, today: string): DevelopmentRow[] {
  return team.players.map((player) => {
    const latest = latestRating(player.profile)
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
    }
  })
}

export type DevelopmentSort = 'squad' | 'name' | 'due' | 'average' | 'goals'

export const DEVELOPMENT_SORTS: { key: DevelopmentSort; name: string }[] = [
  { key: 'squad', name: 'Kader-Reihenfolge' },
  { key: 'name', name: 'Name' },
  { key: 'due', name: 'Am längsten nicht eingeschätzt' },
  { key: 'average', name: 'Schnitt (höchster zuerst)' },
  { key: 'goals', name: 'Offene Ziele (meiste zuerst)' },
]

export function sortDevelopment(rows: DevelopmentRow[], key: DevelopmentSort): DevelopmentRow[] {
  const result = [...rows]
  if (key === 'name') result.sort((a, b) => a.player.name.localeCompare(b.player.name, 'de'))
  if (key === 'due') result.sort((a, b) => (b.daysSince ?? Infinity) - (a.daysSince ?? Infinity))
  if (key === 'average') result.sort((a, b) => (b.average ?? -1) - (a.average ?? -1))
  if (key === 'goals') result.sort((a, b) => b.overdueGoals - a.overdueGoals || b.openGoals - a.openGoals)
  return result
}

/** "heute", "vor 1 Tag", "vor 12 Tagen", "noch nie" */
export function sinceText(daysSince: number | null): string {
  if (daysSince === null) return 'noch nie'
  if (daysSince === 0) return 'heute'
  return daysSince === 1 ? 'vor 1 Tag' : `vor ${daysSince} Tagen`
}
