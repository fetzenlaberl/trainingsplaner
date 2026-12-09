// Calendar files (.ics, iCalendar RFC 5545) for sessions and matches: Google, Apple and Outlook
// calendars open them. Times are "floating" local times, i.e. the calendar's own time zone.
import type { Match } from '../teams/match'
import { matchTitle, meetingText } from '../teams/match'
import { createSession, totalMinutes, type TrainingSession } from '../sessions/session'
import { SESSION_KINDS } from '../sessions/week'

export interface CalendarEvent {
  uid: string
  /** YYYY-MM-DD */
  date: string
  /** HH:MM; empty = all-day event */
  time: string
  minutes: number
  title: string
  location: string
  description: string
}

/** Escapes text values (backslash, semicolon, comma, line breaks). */
export function icsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Folds a content line to at most 75 bytes per line (continuation lines start with a space). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = encoder.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74
    if (bytes + size > limit) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const pad = (n: number) => String(n).padStart(2, '0')
const compactDate = (date: string) => date.replace(/-/g, '')

/** Local date and time `minutes` later ("YYYYMMDDTHHMMSS"). */
function addMinutes(date: string, time: string, minutes: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d, h, min + minutes))
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`
}

function nextDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + 1))
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`
}

function stamp(now: Date): string {
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
}

/** The whole calendar file; events without a valid date are left out. */
export function calendarFile(events: CalendarEvent[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trainingsplaner//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const e of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@trainingsplaner`, `DTSTAMP:${stamp(now)}`)
    if (/^\d{2}:\d{2}$/.test(e.time)) {
      lines.push(`DTSTART:${addMinutes(e.date, e.time, 0)}`, `DTEND:${addMinutes(e.date, e.time, Math.max(15, e.minutes))}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.date)}`, `DTEND;VALUE=DATE:${nextDay(e.date)}`)
    }
    lines.push(`SUMMARY:${icsText(e.title)}`)
    if (e.location.trim()) lines.push(`LOCATION:${icsText(e.location.trim())}`)
    if (e.description.trim()) lines.push(`DESCRIPTION:${icsText(e.description.trim())}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** A session as a calendar event: title, start, length of the blocks (at least 60 minutes without blocks). */
export function sessionEvent(session: TrainingSession): CalendarEvent {
  const kind = SESSION_KINDS.find((k) => k.key === session.kind)?.name ?? 'Training'
  const minutes = totalMinutes(session) || 60
  const description = [
    session.team ? `Mannschaft: ${session.team}` : '',
    session.goal.trim() ? `Ziel: ${session.goal.trim()}` : '',
    session.notes.trim(),
  ]
    .filter(Boolean)
    .join('\n')
  const title = session.title.trim() && session.title.trim() !== createSession(0).title ? session.title.trim() : kind
  return { uid: session.id, date: session.date, time: session.startTime, minutes, title, location: session.place?.trim() ?? '', description }
}

/** A match as a calendar event: match time plus 15 minutes half-time break. */
export function matchEvent(match: Match, teamName: string): CalendarEvent {
  const description = [
    [match.competition.trim(), match.venue === 'home' ? 'Heimspiel' : 'Auswärtsspiel'].filter(Boolean).join(' · '),
    meetingText(match),
  ]
    .filter(Boolean)
    .join('\n')
  return {
    uid: match.id,
    date: match.date,
    time: match.time,
    minutes: (match.durationMin ?? 90) + 15,
    title: `⚽ ${matchTitle(match, teamName)}`,
    location: match.place?.trim() ?? '',
    description,
  }
}
