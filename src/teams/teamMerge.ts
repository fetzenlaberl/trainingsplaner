import { mergeValues } from '../cloud/recordMerge'
import { attendanceFromData } from './attendance'
import { homeProgramFromData } from './homeProgram'
import { matchFromData } from './match'
import { teamFromData } from './team'

// Two devices changed the same squad record since they last agreed with Google Drive (e.g. an old
// state was still open on a second device). The newer version wins for single values; lists of
// things with an `id` (players, match events, tags, units …) are joined and status tables per
// player are merged key by key, so nothing entered on either device is lost. Things removed on only
// one device come back (the price of never losing entered data).

/** Merges two versions of one record by `updatedAt` (the newer wins); the result counts as changed at `now`. */
function mergeRecords<T extends { updatedAt: number; createdAt?: number }>(a: T | null, b: T | null, now: number): T | null {
  if (!a || !b) return null
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const merged = mergeValues(n, o) as T
  return { ...merged, ...(n.createdAt !== undefined && o.createdAt !== undefined ? { createdAt: Math.min(n.createdAt, o.createdAt) } : {}), updatedAt: now }
}

/** Squad: a player that is back in the squad on one device is not also kept in the trash. */
export function mergeTeamData(mine: unknown, theirs: unknown, now: number): unknown | null {
  const team = mergeRecords(teamFromData(mine), teamFromData(theirs), now)
  if (!team) return null
  if (!team.trash) return team
  const inSquad = new Set(team.players.map((p) => p.id))
  const trash = team.trash.filter((p) => !inSquad.has(p.id))
  const { trash: _old, ...rest } = team
  return trash.length > 0 ? { ...rest, trash } : rest
}

export const mergeMatchData = (mine: unknown, theirs: unknown, now: number): unknown | null =>
  mergeRecords(matchFromData(mine), matchFromData(theirs), now)

export const mergeAttendanceData = (mine: unknown, theirs: unknown, now: number): unknown | null =>
  mergeRecords(attendanceFromData(mine), attendanceFromData(theirs), now)

export const mergeHomeProgramData = (mine: unknown, theirs: unknown, now: number): unknown | null =>
  mergeRecords(homeProgramFromData(mine), homeProgramFromData(theirs), now)
