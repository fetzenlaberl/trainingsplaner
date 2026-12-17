// Choosing several sessions to delete at once ("Einheiten löschen").

import type { TrainingSession } from './session'
import type { SessionKind } from './week'

export interface DeleteFilter {
  /** First day (YYYY-MM-DD), empty = no limit */
  from: string
  /** Last day (YYYY-MM-DD), empty = no limit */
  to: string
  kinds: SessionKind[]
  /** Team name, null = all teams ('' = sessions without a team) */
  team: string | null
}

/**
 * Sessions matching the filter, sorted by date and time. Templates never match; sessions without
 * a date only match when no period is set.
 */
export function filterSessionsForDelete(sessions: TrainingSession[], filter: DeleteFilter): TrainingSession[] {
  const kinds = new Set(filter.kinds)
  const team = filter.team?.trim().toLowerCase()
  return sessions
    .filter((s) => {
      if (s.template || !kinds.has(s.kind)) return false
      if (team !== undefined && s.team.trim().toLowerCase() !== team) return false
      if ((filter.from || filter.to) && !s.date) return false
      if (filter.from && s.date < filter.from) return false
      if (filter.to && s.date > filter.to) return false
      return true
    })
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
}
