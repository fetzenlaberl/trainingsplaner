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

/** Whole days between two yyyy-mm-dd dates, both included (0 when the end is before the start). */
function daysBetween(from: string, to: string): number {
  if (to < from) return 0
  const t = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
  return Math.round((t(to) - t(from)) / 86_400_000) + 1
}

/**
 * Days out within the range (`from`/`to` empty = open), counted up to today at most – a holiday
 * planned for next week has not been missed yet. Overlapping absences count each day once.
 */
export function absenceDays(absences: Absence[] | undefined, range: { from: string; to: string }, today: string): number {
  const spans: [string, string][] = []
  for (const a of absences ?? []) {
    const start = range.from && range.from > a.from ? range.from : a.from
    let end = a.until ?? today
    if (end > today) end = today
    if (range.to && range.to < end) end = range.to
    if (end >= start) spans.push([start, end])
  }
  spans.sort((x, y) => x[0].localeCompare(y[0]))
  let total = 0
  let reached = ''
  for (const [start, end] of spans) {
    if (end <= reached) continue
    const from = reached && start <= reached ? shiftDay(reached, 1) : start
    total += daysBetween(from, end)
    reached = end
  }
  return total
}

export interface AbsenceOverview<P> {
  /** Out today, the soonest return first (open ends last) */
  current: { player: P; absence: Absence }[]
  /** Starting after today, the soonest first */
  upcoming: { player: P; absence: Absence }[]
  /** Already over, the latest first */
  past: { player: P; absence: Absence }[]
}

/** All absences of the squad, split into now, later and over. */
export function absenceOverview<P extends { absences?: Absence[] }>(players: P[], today: string): AbsenceOverview<P> {
  const all = players.flatMap((player) => (player.absences ?? []).map((absence) => ({ player, absence })))
  return {
    current: all
      .filter((x) => coversDay(x.absence, today))
      .sort((a, b) => (a.absence.until ?? '9999').localeCompare(b.absence.until ?? '9999')),
    upcoming: all.filter((x) => x.absence.from > today).sort((a, b) => a.absence.from.localeCompare(b.absence.from)),
    past: all
      .filter((x) => x.absence.until !== null && x.absence.until < today)
      .sort((a, b) => (b.absence.until ?? '').localeCompare(a.absence.until ?? '')),
  }
}

function csvCell(value: string | number): string {
  const s = String(value)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function germanDate(date: string): string {
  return date ? `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}` : ''
}

/** All absences as a table for Excel (semicolon, UTF-8 with BOM), newest first. */
export function absencesCsv(players: { name: string; number: string; absences?: Absence[] }[], today: string): string {
  const rows = players
    .flatMap((player) => (player.absences ?? []).map((absence) => ({ player, absence })))
    .sort((a, b) => b.absence.from.localeCompare(a.absence.from))
  const header = ['Nr.', 'Name', 'Art', 'von', 'bis', 'Tage bis heute', 'Notiz']
  const lines = rows.map(({ player, absence }) =>
    [
      player.number,
      player.name,
      absenceKindInfo(absence.kind).name,
      germanDate(absence.from),
      absence.until ? germanDate(absence.until) : 'offen',
      absenceDays([absence], { from: '', to: '' }, today),
      absence.note,
    ]
      .map(csvCell)
      .join(';'),
  )
  return '﻿' + [header.join(';'), ...lines].join('\r\n') + '\r\n'
}
