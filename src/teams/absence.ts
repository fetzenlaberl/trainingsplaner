// Absences of squad players over a period (injured, sick, holiday, suspended …), stored at the player.
import type { AttendanceStatus } from './attendance'

export type AbsenceKind = 'injured' | 'sick' | 'holiday' | 'suspended' | 'other'

export interface Absence {
  id: string
  kind: AbsenceKind
  /** First day (yyyy-mm-dd) */
  from: string
  /** Last day (yyyy-mm-dd); null = end still open */
  until: string | null
  /** Short note, e.g. "Knöchel" (may be empty) */
  note: string
}

export interface AbsenceKindInfo {
  key: AbsenceKind
  name: string
  icon: string
  /** Status pre-set in the attendance of a session on such a day */
  attendance: AttendanceStatus
}

export const ABSENCE_KINDS: AbsenceKindInfo[] = [
  { key: 'injured', name: 'verletzt', icon: '✚', attendance: 'injured' },
  { key: 'sick', name: 'krank', icon: '🤒', attendance: 'injured' },
  { key: 'holiday', name: 'Urlaub', icon: '🏖', attendance: 'excused' },
  { key: 'suspended', name: 'gesperrt', icon: '🟥', attendance: 'excused' },
  { key: 'other', name: 'sonstiges', icon: '•', attendance: 'excused' },
]

export const MAX_ABSENCES = 50
const MAX_NOTE = 200
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function absenceKindInfo(kind: AbsenceKind): AbsenceKindInfo {
  return ABSENCE_KINDS.find((k) => k.key === kind) ?? ABSENCE_KINDS[ABSENCE_KINDS.length - 1]
}

let counter = 0
function newId(): string {
  counter += 1
  return `absence-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${counter}`
}

/** New absence starting on `from`, end open. */
export function createAbsence(from: string, kind: AbsenceKind = 'injured'): Absence {
  return { id: newId(), kind, from, until: null, note: '' }
}

/** Whether the absence covers the given day. */
export function coversDay(absence: Absence, day: string): boolean {
  return absence.from <= day && (absence.until === null || absence.until >= day)
}

/** The absence covering the day (the latest-starting one when several do), or undefined. */
export function absenceOn(absences: Absence[] | undefined, day: string): Absence | undefined {
  if (!absences || !day) return undefined
  let found: Absence | undefined
  for (const a of absences) if (coversDay(a, day) && (!found || a.from > found.from)) found = a
  return found
}

/** Absences sorted newest start first. */
export function sortedAbsences(absences: Absence[]): Absence[] {
  return [...absences].sort((a, b) => b.from.localeCompare(a.from))
}

/** The absence covering today, or else the next one that starts later (for the badge in the squad). */
export function currentOrNextAbsence(absences: Absence[] | undefined, today: string): { absence: Absence; upcoming: boolean } | null {
  const now = absenceOn(absences, today)
  if (now) return { absence: now, upcoming: false }
  const next = (absences ?? []).filter((a) => a.from > today).sort((a, b) => a.from.localeCompare(b.from))[0]
  return next ? { absence: next, upcoming: true } : null
}

/** "12.12." from yyyy-mm-dd. */
export function dayMonth(date: string): string {
  const m = ISO_DATE.exec(date) ? date.split('-') : null
  return m ? `${m[2]}.${m[1]}.` : ''
}

/**
 * Badge text: "✚ verletzt bis 20.12.", "🏖 Urlaub ab 23.12.", "✚ verletzt (offen)";
 * short without the kind name: "✚ bis 20.12.".
 */
export function absenceBadge(absence: Absence, upcoming: boolean, short = false): string {
  const info = absenceKindInfo(absence.kind)
  const when = upcoming
    ? `ab ${dayMonth(absence.from)}${absence.until ? ` bis ${dayMonth(absence.until)}` : ''}`
    : absence.until
      ? `bis ${dayMonth(absence.until)}`
      : '(offen)'
  return short ? `${info.icon} ${when}` : `${info.icon} ${info.name} ${when}`
}

/** Ends the absence with the day before `today` ("wieder fit" today); starts in the future are dropped. */
export function endAbsence(absences: Absence[], id: string, today: string): Absence[] {
  const yesterday = shiftDay(today, -1)
  return absences.flatMap((a) => {
    if (a.id !== id) return [a]
    if (a.from > yesterday) return []
    return [{ ...a, until: a.until !== null && a.until < yesterday ? a.until : yesterday }]
  })
}

/** Day shifted by whole days (yyyy-mm-dd). */
export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

export function updateAbsence(absences: Absence[], id: string, change: Partial<Omit<Absence, 'id'>>): Absence[] {
  return absences.map((a) => {
    if (a.id !== id) return a
    const next = { ...a, ...change }
    // An end before the start would hide the absence: move the end along.
    if (next.until !== null && next.until < next.from) next.until = next.from
    return next
  })
}

export function removeAbsence(absences: Absence[], id: string): Absence[] {
  return absences.filter((a) => a.id !== id)
}

/** Valid absences from stored data (broken ones are left out); null when none remain. */
export function absencesFromData(value: unknown): Absence[] | null {
  if (!Array.isArray(value)) return null
  const kinds = ABSENCE_KINDS.map((k) => k.key as string)
  const result: Absence[] = []
  for (const a of value) {
    if (typeof a !== 'object' || a === null) continue
    const r = a as Record<string, unknown>
    if (typeof r.id !== 'string' || typeof r.kind !== 'string' || !kinds.includes(r.kind)) continue
    if (typeof r.from !== 'string' || !ISO_DATE.test(r.from)) continue
    const until = typeof r.until === 'string' && ISO_DATE.test(r.until) && r.until >= r.from ? r.until : null
    result.push({ id: r.id, kind: r.kind as AbsenceKind, from: r.from, until, note: typeof r.note === 'string' ? r.note.slice(0, MAX_NOTE) : '' })
    if (result.length >= MAX_ABSENCES) break
  }
  return result.length > 0 ? result : null
}

/** Players out on the day with their absence, in squad order. */
export function absentPlayers<P extends { id: string; absences?: Absence[] }>(players: P[], day: string): { player: P; absence: Absence }[] {
  const result: { player: P; absence: Absence }[] = []
  for (const player of players) {
    const absence = absenceOn(player.absences, day)
    if (absence) result.push({ player, absence })
  }
  return result
}

/** Attendance status to pre-set per player id for a session on the day (only players who are out). */
export function absencePresets(players: { id: string; absences?: Absence[] }[], day: string): Record<string, AttendanceStatus> {
  const presets: Record<string, AttendanceStatus> = {}
  for (const { player, absence } of absentPlayers(players, day)) presets[player.id] = absenceKindInfo(absence.kind).attendance
  return presets
}

/** "verletzt bis 20.12." / "Urlaub" (open or without end) – short reason for lists. */
export function absenceReason(absence: Absence): string {
  const name = absenceKindInfo(absence.kind).name
  return absence.until ? `${name} bis ${dayMonth(absence.until)}` : name
}

/** "Anna (verletzt bis 20.12.), Ben (Urlaub)". */
export function absentListText(list: { player: { name: string; number: string }; absence: Absence }[]): string {
  return list.map(({ player, absence }) => `${player.name.trim() || `Nr. ${player.number}`} (${absenceReason(absence)})`).join(', ')
}
