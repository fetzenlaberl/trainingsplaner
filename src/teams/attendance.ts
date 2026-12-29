// Who came to a training session: one status per squad player. Personal data, so it stays on
// the device (like squads and match reports) and is never synced; it is part of the backup.

import type { Team, TeamPlayer } from './team'
import { ratingsFromData, type Ratings } from './performance'
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES, minutesFromData, rpeFromData } from './effort'
import type { TrainingSession } from '../sessions/session'

export type AttendanceStatus = 'present' | 'excused' | 'absent' | 'injured'

export const ATTENDANCE_STATUSES: { key: AttendanceStatus; name: string; short: string; color: string }[] = [
  { key: 'present', name: 'da', short: '✓', color: '#16a34a' },
  { key: 'excused', name: 'entschuldigt', short: 'E', color: '#ca8a04' },
  { key: 'absent', name: 'fehlt', short: '✗', color: '#dc2626' },
  { key: 'injured', name: 'verletzt', short: '✚', color: '#7c3aed' },
]

export function statusInfo(status: AttendanceStatus) {
  return ATTENDANCE_STATUSES.find((s) => s.key === status)!
}

/** Attendance of one session (id = the session's id). */
export interface Attendance {
  id: string
  teamId: string
  /** Date of the session when last saved (YYYY-MM-DD or empty), for the evaluation */
  date: string
  /** Status per squad player id; players without a status were not recorded */
  statuses: Record<string, AttendanceStatus>
  /** Exertion 1–10 per player id (only recorded players; missing = not asked) */
  rpe?: Record<string, number>
  /** Actual length of the session in minutes (missing = the planned length) */
  minutes?: number
  /** Performance ratings of the players, mark 0–5 or criteria, Man of the Match (missing = none) */
  ratings?: Ratings
  /** Not stored: set when loading for the evaluation – the session is a home programme unit (kind `home`) */
  solo?: true
  updatedAt: number
}

export function emptyAttendance(sessionId: string, teamId: string, date: string): Attendance {
  return { id: sessionId, teamId, date, statuses: {}, updatedAt: 0 }
}

/** Stores the actual length (kept within 5–300 minutes; 0 or less clears it). */
export function withMinutes(a: Attendance, minutes: number, now: number): Attendance {
  const { minutes: _old, ...rest } = a
  const n = Math.round(minutes)
  return { ...rest, ...(n > 0 ? { minutes: Math.min(MAX_SESSION_MINUTES, Math.max(MIN_SESSION_MINUTES, n)) } : {}), updatedAt: now }
}

/** Sets (or with null clears) the status of one player. */
export function withStatus(a: Attendance, playerId: string, status: AttendanceStatus | null, now: number): Attendance {
  const statuses = { ...a.statuses }
  if (status === null) delete statuses[playerId]
  else statuses[playerId] = status
  return { ...a, statuses, updatedAt: now }
}

/**
 * Marks every player of the squad without a status as present – players who are out that day
 * (`presets` from their absences) get their pre-set status instead.
 */
export function allPresent(a: Attendance, team: Team, now: number, presets: Record<string, AttendanceStatus> = {}): Attendance {
  const statuses = { ...a.statuses }
  for (const p of team.players) statuses[p.id] ??= presets[p.id] ?? 'present'
  return { ...a, statuses, updatedAt: now }
}

/** Adds the pre-set statuses of absent players who have no status yet. */
export function withPresets(a: Attendance, presets: Record<string, AttendanceStatus>): Attendance {
  const statuses = { ...a.statuses }
  for (const [id, status] of Object.entries(presets)) statuses[id] ??= status
  return { ...a, statuses }
}

/** Counts per status among the current squad players. */
export function attendanceCounts(a: Attendance, players: TeamPlayer[]): Record<AttendanceStatus | 'open', number> {
  const counts = { present: 0, excused: 0, absent: 0, injured: 0, open: 0 }
  for (const p of players) counts[a.statuses[p.id] ?? 'open']++
  return counts
}

/** Squad players by shirt number (players without a number by name, at the end). */
export function playersByNumber(players: TeamPlayer[]): TeamPlayer[] {
  const n = (p: TeamPlayer) => {
    const v = Number.parseInt(p.number, 10)
    return Number.isNaN(v) ? Number.POSITIVE_INFINITY : v
  }
  return [...players].sort((a, b) => n(a) - n(b) || a.name.localeCompare(b.name, 'de'))
}

/**
 * The squad a session most likely belongs to: same name as the session's team text, else the
 * squad chosen last (if it still exists), else the first.
 */
export function guessTeam(teams: Team[], sessionTeam: string, lastTeamId?: string | null): Team | null {
  const name = sessionTeam.trim().toLocaleLowerCase('de')
  return (
    (name && teams.find((t) => t.name.trim().toLocaleLowerCase('de') === name)) ||
    (lastTeamId ? teams.find((t) => t.id === lastTeamId) : undefined) ||
    teams[0] ||
    null
  )
}

/** Sessions of a day that take attendance (no templates, no matches), by start time. */
export function attendanceSessionsOn(sessions: TrainingSession[], date: string): TrainingSession[] {
  return sessions
    .filter((s) => !s.template && s.kind !== 'match' && s.date === date)
    .sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))
}

/** Validates a stored attendance; null if broken (unknown statuses are left out). */
export function attendanceFromData(value: unknown): Attendance | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || typeof v.teamId !== 'string' || typeof v.updatedAt !== 'number') return null
  if (typeof v.statuses !== 'object' || v.statuses === null || Array.isArray(v.statuses)) return null
  const statuses: Record<string, AttendanceStatus> = {}
  for (const [id, s] of Object.entries(v.statuses as Record<string, unknown>)) {
    if (ATTENDANCE_STATUSES.some((x) => x.key === s)) statuses[id] = s as AttendanceStatus
  }
  const date = typeof v.date === 'string' && /^(\d{4}-\d{2}-\d{2})?$/.test(v.date) ? v.date : ''
  const rpe = rpeFromData(v.rpe)
  const minutes = minutesFromData(v.minutes)
  const ratings = ratingsFromData(v.ratings)
  return { id: v.id, teamId: v.teamId, date, statuses, ...(rpe ? { rpe } : {}), ...(minutes ? { minutes } : {}), ...(ratings ? { ratings } : {}), updatedAt: v.updatedAt }
}
