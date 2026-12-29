// Compares who did a home programme unit with who was recorded in the attendance of the linked
// planner session, and takes the entries from one side to the other (gaps first, differences
// only on request). Attendance and home programme use different statuses, so they are mapped:
// da ↔ gemacht/teilweise, fehlt/entschuldigt ↔ nicht gemacht, verletzt ↔ K. "R" (own programme)
// has no counterpart and is left alone.

import { emptyAttendance, playersByNumber, withStatus, type Attendance, type AttendanceStatus } from './attendance'
import { unitKey, withHomeStatus, type HomeProgram, type HomeStatus, type HomeUnit } from './homeProgram'
import { playerMap } from './homeTransfer'
import { playerLabel, type Team } from './team'

export type AttCompareState =
  /** Both sides agree */
  | 'same'
  /** Both have an entry, but they differ */
  | 'differs'
  /** Only the attendance has an entry */
  | 'onlyAttendance'
  /** Only the home programme has an entry */
  | 'onlyHome'
  /** Neither has one */
  | 'open'
  /** R (own programme): nothing to compare */
  | 'skip'

export interface AttCompareRow {
  playerId: string
  number: string
  name: string
  home: HomeStatus | null
  att: AttendanceStatus | null
  state: AttCompareState
}

export interface AttCompare {
  rows: AttCompareRow[]
  counts: Record<AttCompareState, number>
  /** Player id of the programme squad → player id in the attendance (missing = no counterpart) */
  toAtt: Map<string, string>
}

/** Home status for an attendance status. */
export function homeFromAttendance(s: AttendanceStatus): HomeStatus {
  return s === 'present' ? 'done' : s === 'injured' ? 'sick' : 'missed'
}

/** Attendance status for a home status (null for R). */
export function attendanceFromHome(s: HomeStatus): AttendanceStatus | null {
  return s === 'done' || s === 'partial' ? 'present' : s === 'missed' ? 'absent' : s === 'sick' ? 'injured' : null
}

function agree(home: HomeStatus, att: AttendanceStatus): boolean {
  return attendanceFromHome(home) === att || (home === 'missed' && att === 'excused')
}

/** Rows per squad player of the programme; `attTeam` is the squad of the attendance if it is a different one. */
export function compareAttendance(program: HomeProgram, unit: HomeUnit, team: Team, attendance: Attendance | undefined, attTeam?: Team): AttCompare {
  const toAtt = new Map<string, string>()
  if (!attendance || attendance.teamId === team.id) team.players.forEach((p) => toAtt.set(p.id, p.id))
  else if (attTeam) for (const [attId, id] of playerMap(attTeam, team).map) toAtt.set(id, attId)
  const results = program.results[unitKey(unit.id)] ?? {}
  const counts: Record<AttCompareState, number> = { same: 0, differs: 0, onlyAttendance: 0, onlyHome: 0, open: 0, skip: 0 }
  const rows = playersByNumber(team.players).map((p): AttCompareRow => {
    const home = results[p.id] ?? null
    const attId = toAtt.get(p.id)
    const att = (attId && attendance?.statuses[attId]) || null
    const state: AttCompareState =
      home === 'own' ? 'skip' : home && att ? (agree(home, att) ? 'same' : 'differs') : att ? 'onlyAttendance' : home ? 'onlyHome' : 'open'
    counts[state]++
    return { playerId: p.id, number: p.number, name: p.name.trim() || playerLabel(p) || 'Ohne Namen', home, att, state }
  })
  return { rows, counts, toAtt }
}

const takes = (state: AttCompareState, overwrite: boolean, gap: AttCompareState) => state === gap || (overwrite && state === 'differs')

/** Programme with the statuses from the attendance (gaps; with `overwrite` also differences). */
export function homeFromAttendanceRows(program: HomeProgram, unit: HomeUnit, rows: AttCompareRow[], overwrite: boolean, now: number): HomeProgram {
  let next = program
  for (const r of rows) if (r.att && takes(r.state, overwrite, 'onlyAttendance')) next = withHomeStatus(next, unitKey(unit.id), r.playerId, homeFromAttendance(r.att), now)
  return next
}

/** Attendance with the statuses from the programme (gaps; with `overwrite` also differences); null when nothing changes. */
export function attendanceFromHomeRows(
  attendance: Attendance | undefined,
  rows: AttCompareRow[],
  toAtt: Map<string, string>,
  base: { sessionId: string; teamId: string; date: string },
  overwrite: boolean,
  now: number,
): Attendance | null {
  let next = attendance ?? emptyAttendance(base.sessionId, base.teamId, base.date)
  let changed = false
  for (const r of rows) {
    const attId = toAtt.get(r.playerId)
    const status = r.home ? attendanceFromHome(r.home) : null
    if (!attId || !status || !takes(r.state, overwrite, 'onlyHome')) continue
    next = withStatus(next, attId, status, now)
    changed = true
  }
  return changed ? next : null
}

const normTitle = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

export interface SessionUnitLink {
  program: HomeProgram
  unit: HomeUnit
  /** True when found by day + title only (the unit is not linked to the session yet) */
  byMatch: boolean
}

/**
 * The home programme unit that belongs to a planner session: linked by `sessionId`, else the unit
 * on the same day with the same title. Programmes of `preferTeamId` win when several fit.
 */
export function unitForSession(programs: HomeProgram[], session: { id: string; date: string; title: string }, preferTeamId?: string): SessionUnitLink | null {
  const found: SessionUnitLink[] = []
  for (const program of programs)
    for (const unit of program.units ?? []) {
      if (unit.sessionId === session.id) found.push({ program, unit, byMatch: false })
      else if (!unit.sessionId && unit.date === session.date && normTitle(unit.title) === normTitle(session.title)) found.push({ program, unit, byMatch: true })
    }
  const rank = (l: SessionUnitLink) => (l.byMatch ? 2 : 0) + (l.program.teamId === preferTeamId ? 0 : 1)
  return found.sort((a, b) => rank(a) - rank(b))[0] ?? null
}

/** Same words as the attendance: how many of a unit's entries mean there / absent / injured / own programme. */
export function homeSummary(program: HomeProgram, unit: HomeUnit, players: { id: string }[]): { there: number; partial: number; absent: number; injured: number; own: number; open: number; quote: number | null } {
  const results = program.results[unitKey(unit.id)] ?? {}
  const s = { there: 0, partial: 0, absent: 0, injured: 0, own: 0, open: 0, quote: null as number | null }
  for (const p of players) {
    const r = results[p.id]
    if (r === 'done') s.there++
    else if (r === 'partial') s.partial++
    else if (r === 'missed') s.absent++
    else if (r === 'sick') s.injured++
    else if (r === 'own') s.own++
    else s.open++
  }
  const rated = s.there + s.partial + s.absent + s.injured
  s.quote = rated ? Math.round(((s.there + s.partial) / rated) * 100) : null
  return s
}
