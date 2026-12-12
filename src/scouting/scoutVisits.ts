// Planned observations of all players in focus: grouped by appointment (same day, time and match =
// one appointment with several players), as a calendar file, and turned into a report afterwards.

import type { CalendarEvent } from '../export/calendar'
import { createReport, type ScoutPlayer, type ScoutReport, type ScoutVisit } from './scout'

export interface Appointment {
  key: string
  date: string
  time: string
  match: string
  place: string
  /** Players to watch with their own visit entry */
  players: { player: ScoutPlayer; visit: ScoutVisit }[]
}

const fold = (s: string) => s.toLocaleLowerCase('de').replace(/\s+/g, ' ').trim()

/** All planned observations as appointments, by date and time. */
export function appointments(list: ScoutPlayer[]): Appointment[] {
  const map = new Map<string, Appointment>()
  for (const player of list)
    for (const visit of player.visits ?? []) {
      const key = `${visit.date}|${visit.time}|${fold(visit.match)}`
      let a = map.get(key)
      if (!a) {
        a = { key, date: visit.date, time: visit.time, match: visit.match, place: visit.place, players: [] }
        map.set(key, a)
      }
      if (!a.place && visit.place) a.place = visit.place
      a.players.push({ player, visit })
    }
  for (const a of map.values()) a.players.sort((x, y) => x.player.name.localeCompare(y.player.name, 'de'))
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || a.match.localeCompare(b.match, 'de'))
}

/** Upcoming (today and later) and past appointments (newest first) – past ones still wait for a report. */
export function splitAppointments(list: Appointment[], today: string): { upcoming: Appointment[]; past: Appointment[] } {
  return { upcoming: list.filter((a) => a.date >= today), past: list.filter((a) => a.date < today).reverse() }
}

/** Calendar events of the appointments (90 minutes with a time, else all day). */
export function appointmentEvents(list: Appointment[]): CalendarEvent[] {
  return list.map((a) => ({
    uid: `fokus-${a.key.replace(/[^\p{L}\p{N}]+/gu, '-')}`,
    date: a.date,
    time: a.time,
    minutes: 90,
    title: `Sichtung: ${a.match || a.players.map((p) => p.player.name).join(', ')}`,
    location: a.place,
    description: ['Im Fokus: ' + a.players.map((p) => `${p.player.name}${p.player.club ? ` (${p.player.club})` : ''}`).join(', '), ...a.players.flatMap((p) => (p.visit.notes ? [`${p.player.name}: ${p.visit.notes}`] : []))].join('\n'),
  }))
}

/** The visit becomes a report (date and match taken over) and leaves the plan. */
export function visitToReport(player: ScoutPlayer, visitId: string, reportId: string, now: number): { player: ScoutPlayer; report: ScoutReport } | null {
  const visit = player.visits?.find((v) => v.id === visitId)
  if (!visit) return null
  const report = { ...createReport(reportId, visit.date, player.positions[0] ?? null), match: visit.match }
  const visits = (player.visits ?? []).filter((v) => v.id !== visitId)
  const next: ScoutPlayer = { ...player, reports: [...(player.reports ?? []), report], visits, updatedAt: now }
  if (!visits.length) delete next.visits
  return { player: next, report }
}
