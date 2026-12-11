// Home programme ("Heimprogramm"): exercises the players do at home for a while (title, period,
// description, optional library drills) and per player whether they did it – for the whole period
// or week by week. Personal data like attendance: stays on the device, part of the backup.

import { addDays, isoWeek } from '../sessions/week'
import { mondayOf } from '../sessions/season'
import type { Team, TeamPlayer } from './team'

export type HomeStatus = 'done' | 'partial' | 'missed'

export const HOME_STATUSES: { key: HomeStatus; name: string; short: string; color: string }[] = [
  { key: 'done', name: 'gemacht', short: '✓', color: '#16a34a' },
  { key: 'partial', name: 'teilweise', short: '½', color: '#ca8a04' },
  { key: 'missed', name: 'nicht gemacht', short: '✗', color: '#dc2626' },
]

export function homeStatusInfo(status: HomeStatus) {
  return HOME_STATUSES.find((s) => s.key === status)!
}

/** Period key of a programme without weeks. */
export const WHOLE_PERIOD = 'all'
/** At most this many weeks are offered for one programme. */
export const MAX_PROGRAM_WEEKS = 26
export const MAX_PROGRAM_TEXT = 4000

export interface HomeProgram {
  id: string
  teamId: string
  title: string
  description: string
  /** First and last day (YYYY-MM-DD) */
  from: string
  to: string
  /** Recorded week by week (keys = Monday of the week) instead of once for the whole period */
  weekly: boolean
  /** Library entries that belong to the programme */
  drillIds: string[]
  /** Status per period key and squad player id */
  results: Record<string, Record<string, HomeStatus>>
  createdAt: number
  updatedAt: number
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const STATUS_KEYS = HOME_STATUSES.map((s) => s.key) as string[]

export function createHomeProgram(id: string, teamId: string, today: string, now: number): HomeProgram {
  return {
    id,
    teamId,
    title: 'Heimprogramm',
    description: '',
    from: today,
    to: addDays(today, 13),
    weekly: true,
    drillIds: [],
    results: {},
    createdAt: now,
    updatedAt: now,
  }
}

/** A programme read from storage or a backup (null when broken). */
export function homeProgramFromData(value: unknown): HomeProgram | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || typeof v.teamId !== 'string' || !isDate(v.from) || !isDate(v.to)) return null
  const results: HomeProgram['results'] = {}
  if (v.results && typeof v.results === 'object') {
    for (const [period, byPlayer] of Object.entries(v.results as Record<string, unknown>)) {
      if (period !== WHOLE_PERIOD && !isDate(period)) continue
      if (!byPlayer || typeof byPlayer !== 'object') continue
      const clean: Record<string, HomeStatus> = {}
      for (const [playerId, status] of Object.entries(byPlayer as Record<string, unknown>)) {
        if (typeof status === 'string' && STATUS_KEYS.includes(status)) clean[playerId] = status as HomeStatus
      }
      if (Object.keys(clean).length > 0) results[period] = clean
    }
  }
  return {
    id: v.id,
    teamId: v.teamId,
    title: typeof v.title === 'string' ? v.title.slice(0, 200) : '',
    description: typeof v.description === 'string' ? v.description.slice(0, MAX_PROGRAM_TEXT) : '',
    from: v.from,
    to: v.to < v.from ? v.from : v.to,
    weekly: v.weekly === true,
    drillIds: Array.isArray(v.drillIds) ? v.drillIds.filter((d): d is string => typeof d === 'string') : [],
    results,
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,
  }
}

/** The periods to record: the Mondays of all weeks in the period, or the whole period. */
export function programPeriods(p: Pick<HomeProgram, 'from' | 'to' | 'weekly'>): string[] {
  if (!p.weekly) return [WHOLE_PERIOD]
  const weeks: string[] = []
  for (let monday = mondayOf(p.from); monday <= p.to && weeks.length < MAX_PROGRAM_WEEKS; monday = addDays(monday, 7)) weeks.push(monday)
  return weeks
}

/** "KW 50 · 7.12." or "Gesamter Zeitraum". */
export function periodLabel(period: string): string {
  if (period === WHOLE_PERIOD) return 'Gesamter Zeitraum'
  const [, m, d] = period.split('-').map(Number)
  return `KW ${isoWeek(period)} · ${d}.${m}.`
}

/** The period that holds today (else the last one before it, else the first). */
export function currentPeriod(p: Pick<HomeProgram, 'from' | 'to' | 'weekly'>, today: string): string {
  const periods = programPeriods(p)
  if (!p.weekly) return WHOLE_PERIOD
  const thisWeek = mondayOf(today)
  return [...periods].reverse().find((w) => w <= thisWeek) ?? periods[0]
}

/** Sets (or with null clears) the status of one player in one period. */
export function withHomeStatus(p: HomeProgram, period: string, playerId: string, status: HomeStatus | null, now: number): HomeProgram {
  const byPlayer = { ...(p.results[period] ?? {}) }
  if (status === null) delete byPlayer[playerId]
  else byPlayer[playerId] = status
  const results = { ...p.results }
  if (Object.keys(byPlayer).length === 0) delete results[period]
  else results[period] = byPlayer
  return { ...p, results, updatedAt: now }
}

/** Marks every squad player without a status in the period as done. */
export function allDone(p: HomeProgram, period: string, team: Team, now: number): HomeProgram {
  const byPlayer = { ...(p.results[period] ?? {}) }
  for (const player of team.players) byPlayer[player.id] ??= 'done'
  return { ...p, results: { ...p.results, [period]: byPlayer }, updatedAt: now }
}

/** Switching between weekly and whole period keeps only the results that still fit. */
export function withWeekly(p: HomeProgram, weekly: boolean, now: number): HomeProgram {
  const next = { ...p, weekly, updatedAt: now }
  const keep = new Set(programPeriods(next))
  return { ...next, results: Object.fromEntries(Object.entries(p.results).filter(([period]) => keep.has(period))) }
}

/** Counts per status among the squad players in one period. */
export function homeCounts(p: HomeProgram, period: string, players: TeamPlayer[]): Record<HomeStatus | 'open', number> {
  const counts = { done: 0, partial: 0, missed: 0, open: 0 }
  const byPlayer = p.results[period] ?? {}
  for (const player of players) counts[byPlayer[player.id] ?? 'open']++
  return counts
}

/** One recorded status with the day it counts for (Monday of the week, or the first day). */
export interface HomeEntry {
  playerId: string
  date: string
  status: HomeStatus
}

/** All recorded statuses of the programmes (only periods that still belong to the programme). */
export function homeEntries(programs: HomeProgram[]): HomeEntry[] {
  return programs.flatMap((p) => {
    const valid = new Set(programPeriods(p))
    return Object.entries(p.results)
      .filter(([period]) => valid.has(period))
      .flatMap(([period, byPlayer]) =>
        Object.entries(byPlayer).map(([playerId, status]) => ({ playerId, date: period === WHOLE_PERIOD ? p.from : period, status })),
      )
  })
}

export interface HomeShare {
  recorded: number
  done: number
  partial: number
  missed: number
  /** (done + half of partial) / recorded in percent, null without entries */
  pct: number | null
}

/** How much of the home programme a player did. */
export function homeShare(entries: HomeEntry[], playerId: string): HomeShare {
  const share: HomeShare = { recorded: 0, done: 0, partial: 0, missed: 0, pct: null }
  for (const e of entries) {
    if (e.playerId !== playerId) continue
    share.recorded++
    share[e.status]++
  }
  if (share.recorded) share.pct = Math.round(((share.done + share.partial / 2) / share.recorded) * 100)
  return share
}

export function homeShareText(s: Pick<HomeShare, 'pct' | 'done' | 'partial' | 'recorded'>): string {
  if (s.pct === null) return '–'
  if (!s.partial) return `${s.pct} % (${s.done}/${s.recorded})`
  return `${s.pct} % (${s.done ? `${s.done} gemacht, ` : ''}${s.partial} teilweise von ${s.recorded})`
}

/** Programmes of a team: running and upcoming first (by start), then finished ones (latest first). */
export function sortPrograms(programs: HomeProgram[], today: string): HomeProgram[] {
  const open = programs.filter((p) => p.to >= today).sort((a, b) => a.from.localeCompare(b.from) || b.updatedAt - a.updatedAt)
  const done = programs.filter((p) => p.to < today).sort((a, b) => b.to.localeCompare(a.to) || b.updatedAt - a.updatedAt)
  return [...open, ...done]
}

export interface ChecklistDay {
  date: string
  /** Day inside the programme's period (other days are greyed out) */
  inside: boolean
}

export interface ChecklistRow {
  label: string
  /** Monday to Sunday */
  days: ChecklistDay[]
}

/** Rows of the printed tick sheet: one per week of the period (Monday to Sunday), at most 26. */
export function checklistRows(p: Pick<HomeProgram, 'from' | 'to'>): ChecklistRow[] {
  const rows: ChecklistRow[] = []
  for (let monday = mondayOf(p.from); monday <= p.to && rows.length < MAX_PROGRAM_WEEKS; monday = addDays(monday, 7)) {
    rows.push({
      label: `KW ${isoWeek(monday)}`,
      days: Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i)
        return { date, inside: date >= p.from && date <= p.to }
      }),
    })
  }
  return rows
}
