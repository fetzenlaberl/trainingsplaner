// Compares who did a home programme unit with who was recorded in the attendance of the linked
// planner session, and takes the entries from one side to the other (gaps first, differences
// only on request). Attendance and home programme use different statuses, so they are mapped:
// da ↔ gemacht, fehlt/entschuldigt ↔ nicht gemacht, verletzt ↔ K and R (R counts like K: absent
// for the season figures). The mark 0–5 and the exertion 1–10 exist on both sides and are compared too.

import { emptyAttendance, playersByNumber, withStatus, type Attendance, type AttendanceStatus } from './attendance'
import { withRpeValue } from './effort'
import { withScore } from './performance'
import { unitKey, withHomeRpe, withHomeScore, withHomeStatus, type HomeProgram, type HomeStatus, type HomeUnit } from './homeProgram'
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

export interface AttCompareRow {
  playerId: string
  number: string
  name: string
  home: HomeStatus | null
  att: AttendanceStatus | null
  state: AttCompareState
  /** Mark 0–5 and exertion 1–10 on both sides */
  noteHome: number | null
  noteAtt: number | null
  rpeHome: number | null
  rpeAtt: number | null
}

/** How many players have a mark or exertion on one side only, or different on both. */
export interface ValueCounts {
  onlyHome: number
  onlyAtt: number
  differs: number
}

export interface AttCompare {
  rows: AttCompareRow[]
  counts: Record<AttCompareState, number>
  values: ValueCounts
  /** Player id of the programme squad → player id in the attendance (missing = no counterpart) */
  toAtt: Map<string, string>
}

/** Home status for an attendance status. */
export function homeFromAttendance(s: AttendanceStatus): HomeStatus {
  return s === 'present' ? 'done' : s === 'injured' ? 'sick' : 'missed'
}

/** Attendance status for a home status (K and R are both "injured"). */
export function attendanceFromHome(s: HomeStatus): AttendanceStatus {
  return s === 'done' ? 'present' : s === 'missed' ? 'absent' : 'injured'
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
  const counts: Record<AttCompareState, number> = { same: 0, differs: 0, onlyAttendance: 0, onlyHome: 0, open: 0 }
  const values: ValueCounts = { onlyHome: 0, onlyAtt: 0, differs: 0 }
  const scoresHome = program.scores?.[unitKey(unit.id)] ?? {}
  const rpeHome = program.rpe?.[unitKey(unit.id)] ?? {}
  const rows = playersByNumber(team.players).map((p): AttCompareRow => {
    const home = results[p.id] ?? null
    const attId = toAtt.get(p.id)
    const att = (attId && attendance?.statuses[attId]) || null
    const noteAtt = (attId && !attendance?.ratings?.detailed ? attendance?.ratings?.players[attId]?.score : undefined) ?? null
    const noteHome = scoresHome[p.id] ?? null
    const rpeAtt = (attId && attendance?.rpe?.[attId]) || null
    const rpeH = rpeHome[p.id] ?? null
    for (const [h, a] of [[noteHome, noteAtt], [rpeH, rpeAtt]] as const) {
      if (h !== null && a !== null) {
        if (h !== a) values.differs++
      } else if (h !== null) values.onlyHome++
      else if (a !== null) values.onlyAtt++
    }
    const state: AttCompareState =
      home && att ? (agree(home, att) ? 'same' : 'differs') : att ? 'onlyAttendance' : home ? 'onlyHome' : 'open'
    counts[state]++
    return { playerId: p.id, number: p.number, name: p.name.trim() || playerLabel(p) || 'Ohne Namen', home, att, state, noteHome, noteAtt, rpeHome: rpeH, rpeAtt }
  })
  return { rows, counts, values, toAtt }
}

const takes = (state: AttCompareState, overwrite: boolean, gap: AttCompareState) => state === gap || (overwrite && state === 'differs')

/** Programme with the statuses from the attendance (gaps; with `overwrite` also differences). */
export function homeFromAttendanceRows(program: HomeProgram, unit: HomeUnit, rows: AttCompareRow[], overwrite: boolean, now: number): HomeProgram {
  let next = program
  const period = unitKey(unit.id)
  for (const r of rows) {
    if (r.att && takes(r.state, overwrite, 'onlyAttendance')) next = withHomeStatus(next, period, r.playerId, homeFromAttendance(r.att), now)
    if (r.noteAtt !== null && (r.noteHome === null || (overwrite && r.noteHome !== r.noteAtt))) next = withHomeScore(next, period, r.playerId, r.noteAtt, now)
    if (r.rpeAtt !== null && (r.rpeHome === null || (overwrite && r.rpeHome !== r.rpeAtt))) next = withHomeRpe(next, period, r.playerId, r.rpeAtt, now)
  }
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
    if (!attId) continue
    const status = r.home ? attendanceFromHome(r.home) : null
    if (status && takes(r.state, overwrite, 'onlyHome')) {
      next = withStatus(next, attId, status, now)
      changed = true
    }
    if (r.noteHome !== null && !next.ratings?.detailed && (r.noteAtt === null || (overwrite && r.noteAtt !== r.noteHome))) {
      const ratings = withScore(next.ratings, attId, r.noteHome)
      const { ratings: _old, ...rest } = next
      next = { ...rest, ...(ratings ? { ratings } : {}), updatedAt: now }
      changed = true
    }
    if (r.rpeHome !== null && (r.rpeAtt === null || (overwrite && r.rpeAtt !== r.rpeHome))) {
      const rpe = withRpeValue(next.rpe, attId, r.rpeHome)
      const { rpe: _old, ...rest } = next
      next = { ...rest, ...(rpe ? { rpe } : {}), updatedAt: now }
      changed = true
    }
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

/** Same words as the attendance: how many entries mean there / absent / injured (K or R); quote and averages. */
export function homeSummary(program: HomeProgram, unit: HomeUnit, players: { id: string }[]): { there: number; absent: number; injured: number; open: number; quote: number | null; avgNote: number | null; avgRpe: number | null } {
  const period = unitKey(unit.id)
  const results = program.results[period] ?? {}
  const s = { there: 0, absent: 0, injured: 0, open: 0, quote: null as number | null, avgNote: null as number | null, avgRpe: null as number | null }
  let note = 0
  let notes = 0
  let rpe = 0
  let rpes = 0
  for (const p of players) {
    const r = results[p.id]
    if (r === 'done') s.there++
    else if (r === 'missed') s.absent++
    else if (r === 'sick' || r === 'own') s.injured++
    else s.open++
    const n = program.scores?.[period]?.[p.id]
    if (n !== undefined && n > 0) (note += n), notes++
    const x = program.rpe?.[period]?.[p.id]
    if (x !== undefined) (rpe += x), rpes++
  }
  const rated = s.there + s.absent
  s.quote = rated ? Math.round((s.there / rated) * 100) : null
  if (notes) s.avgNote = Math.round((note / notes) * 10) / 10
  if (rpes) s.avgRpe = Math.round((rpe / rpes) * 10) / 10
  return s
}
