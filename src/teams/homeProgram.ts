// Home programme ("Heimprogramm"): exercises the players do at home for a while (title, period,
// description, optional library drills) and per player whether they did it – for the whole period
// or week by week, or per unit (e.g. "A + Kraft · W1" on a given day) with a performance mark 0–5.
// Personal data like attendance: stays on the device, part of the backup.

import { addDays, isoWeek } from '../sessions/week'
import { mondayOf } from '../sessions/season'
import type { Team, TeamPlayer } from './team'
import { fromOldMark, MAX_MARK, NOT_PLAYED } from './performance'

/** sick = K (ill or injured), own = R (rehab or own programme, e.g. goalkeepers). K and R count the same: absent, not against the share. (Old "partial" entries are read as done.) */
export type HomeStatus = 'done' | 'missed' | 'sick' | 'own'

export const HOME_STATUSES: { key: HomeStatus; name: string; short: string; color: string }[] = [
  { key: 'done', name: 'gemacht', short: '✓', color: '#16a34a' },
  { key: 'missed', name: 'nicht gemacht', short: '✗', color: '#dc2626' },
  { key: 'sick', name: 'krank / verletzt', short: 'K', color: '#7c3aed' },
  { key: 'own', name: 'Reha / eigenes Programm', short: 'R', color: '#0891b2' },
]

export function homeStatusInfo(status: HomeStatus) {
  return HOME_STATUSES.find((s) => s.key === status)!
}

/** Period key of a programme without weeks. */
export const WHOLE_PERIOD = 'all'
/** At most this many weeks are offered for one programme. */
export const MAX_PROGRAM_WEEKS = 26
export const MAX_PROGRAM_TEXT = 4000

/** One planned unit of the programme, e.g. "A + Kraft · W1" on 28.12. */
export interface HomeUnit {
  id: string
  date: string
  title: string
  /** What to do (may be empty) */
  content: string
  /** Session of the planner it was taken from (to avoid taking it twice) */
  sessionId?: string
}

export const MAX_UNITS = 80
/** Marks 0–5 like the match ratings (0 = not done, counts in no average); before: 1–10 */
export const MIN_SCORE = NOT_PLAYED
export const MAX_SCORE = MAX_MARK
/** 0 = not done (no average) */
export const NOT_PLAYED_HOME = NOT_PLAYED
/** Marks without `scoreScale: 5` are old 1–10 marks */
export const HOME_SCORE_SCALE = 5
const UNIT_PREFIX = 'u:'
/** Period key of a unit */
export const unitKey = (id: string) => `${UNIT_PREFIX}${id}`
export const isUnitKey = (period: string) => period.startsWith(UNIT_PREFIX)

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
  /** Units to record one by one (when there are any, they replace weeks/whole period) */
  units?: HomeUnit[]
  /** Performance mark 0–5 given by the coach (0 = not done), per period key and squad player id */
  scores?: Record<string, Record<string, number>>
  /** 5 = marks are on the 0–5 scale (missing: old 1–10 marks, converted on load) */
  scoreScale?: 5
  /** Exertion 1–10 (like the attendance), per period key and squad player id */
  rpe?: Record<string, Record<string, number>>
  createdAt: number
  updatedAt: number
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const STATUS_KEYS = HOME_STATUSES.map((s) => s.key) as string[]
/** Exertion 1–10 like the attendance */
export const MIN_HOME_RPE = 1
export const MAX_HOME_RPE = 10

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
  const units = unitsFromData(v.units)
  const unitKeys = new Set(units.map((u) => unitKey(u.id)))
  const validPeriod = (period: string) => period === WHOLE_PERIOD || isDate(period) || unitKeys.has(period)
  const results: HomeProgram['results'] = {}
  if (v.results && typeof v.results === 'object') {
    for (const [period, byPlayer] of Object.entries(v.results as Record<string, unknown>)) {
      if (!validPeriod(period)) continue
      if (!byPlayer || typeof byPlayer !== 'object') continue
      const clean: Record<string, HomeStatus> = {}
      for (const [playerId, status] of Object.entries(byPlayer as Record<string, unknown>)) {
        if (status === 'partial') clean[playerId] = 'done'
        else if (typeof status === 'string' && STATUS_KEYS.includes(status)) clean[playerId] = status as HomeStatus
      }
      if (Object.keys(clean).length > 0) results[period] = clean
    }
  }
  const scores: Record<string, Record<string, number>> = {}
  const oldScale = v.scoreScale !== HOME_SCORE_SCALE
  if (v.scores && typeof v.scores === 'object') {
    for (const [period, byPlayer] of Object.entries(v.scores as Record<string, unknown>)) {
      if (!validPeriod(period) || !byPlayer || typeof byPlayer !== 'object') continue
      const clean: Record<string, number> = {}
      for (const [playerId, score] of Object.entries(byPlayer as Record<string, unknown>)) {
        if (typeof score !== 'number' || !Number.isInteger(score)) continue
        if (oldScale ? score >= 1 && score <= 10 : score >= MIN_SCORE && score <= MAX_SCORE) clean[playerId] = oldScale ? fromOldMark(score) : score
      }
      if (Object.keys(clean).length > 0) scores[period] = clean
    }
  }
  const rpe: Record<string, Record<string, number>> = {}
  if (v.rpe && typeof v.rpe === 'object') {
    for (const [period, byPlayer] of Object.entries(v.rpe as Record<string, unknown>)) {
      if (!validPeriod(period) || !byPlayer || typeof byPlayer !== 'object') continue
      const clean: Record<string, number> = {}
      for (const [playerId, n] of Object.entries(byPlayer as Record<string, unknown>)) {
        if (typeof n === 'number' && Number.isInteger(n) && n >= MIN_HOME_RPE && n <= MAX_HOME_RPE) clean[playerId] = n
      }
      if (Object.keys(clean).length > 0) rpe[period] = clean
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
    ...(units.length ? { units } : {}),
    ...(Object.keys(scores).length ? { scores, scoreScale: HOME_SCORE_SCALE } : {}),
    ...(Object.keys(rpe).length ? { rpe } : {}),
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : 0,
  }
}

function unitsFromData(value: unknown): HomeUnit[] {
  if (!Array.isArray(value)) return []
  const units: HomeUnit[] = []
  for (const u of value) {
    if (!u || typeof u !== 'object') continue
    const r = u as Record<string, unknown>
    if (typeof r.id !== 'string' || !isDate(r.date) || units.some((x) => x.id === r.id)) continue
    units.push({
      id: r.id,
      date: r.date,
      title: typeof r.title === 'string' ? r.title.slice(0, 120) : '',
      content: typeof r.content === 'string' ? r.content.slice(0, MAX_PROGRAM_TEXT) : '',
      ...(typeof r.sessionId === 'string' ? { sessionId: r.sessionId } : {}),
    })
    if (units.length >= MAX_UNITS) break
  }
  return sortUnits(units)
}

export function sortUnits(units: HomeUnit[]): HomeUnit[] {
  return [...units].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'de'))
}

/** New units list: sorted, at most MAX_UNITS; marks of removed units are dropped. */
export function withUnits(p: HomeProgram, units: HomeUnit[], now: number): HomeProgram {
  const list = sortUnits(units).slice(0, MAX_UNITS)
  const keep = new Set(list.map((u) => unitKey(u.id)))
  const keepPeriod = (period: string) => !isUnitKey(period) || keep.has(period)
  const results = Object.fromEntries(Object.entries(p.results).filter(([k]) => keepPeriod(k)))
  const scores = Object.fromEntries(Object.entries(p.scores ?? {}).filter(([k]) => keepPeriod(k)))
  const rpe = Object.fromEntries(Object.entries(p.rpe ?? {}).filter(([k]) => keepPeriod(k)))
  const next: HomeProgram = { ...p, results, updatedAt: now }
  if (Object.keys(rpe).length) next.rpe = rpe
  else delete next.rpe
  if (list.length) next.units = list
  else delete next.units
  if (Object.keys(scores).length) next.scores = scores
  else delete next.scores
  return next
}

/** The periods to record: the units, else the Mondays of all weeks in the period, else the whole period. */
export function programPeriods(p: Pick<HomeProgram, 'from' | 'to' | 'weekly' | 'units'>): string[] {
  if (p.units?.length) return p.units.map((u) => unitKey(u.id))
  if (!p.weekly) return [WHOLE_PERIOD]
  const weeks: string[] = []
  for (let monday = mondayOf(p.from); monday <= p.to && weeks.length < MAX_PROGRAM_WEEKS; monday = addDays(monday, 7)) weeks.push(monday)
  return weeks
}

const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** "Mo 28.12." */
export function shortDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()]} ${d}.${m}.`
}

/** The unit of a period key (undefined for weeks and the whole period). */
export function unitOf(p: Pick<HomeProgram, 'units'>, period: string): HomeUnit | undefined {
  return isUnitKey(period) ? p.units?.find((u) => unitKey(u.id) === period) : undefined
}

/** "KW 50 · 7.12.", "Gesamter Zeitraum" or for a unit "Mo 28.12. · A + Kraft · W1". */
export function periodLabel(period: string, p?: Pick<HomeProgram, 'units'>): string {
  if (period === WHOLE_PERIOD) return 'Gesamter Zeitraum'
  if (isUnitKey(period)) {
    const unit = p && unitOf(p, period)
    return unit ? `${shortDay(unit.date)} · ${unit.title.trim() || 'Einheit'}` : 'Einheit'
  }
  const [, m, d] = period.split('-').map(Number)
  return `KW ${isoWeek(period)} · ${d}.${m}.`
}

/** The period that holds today (else the last one before it, else the first). */
export function currentPeriod(p: Pick<HomeProgram, 'from' | 'to' | 'weekly' | 'units'>, today: string): string {
  const periods = programPeriods(p)
  if (p.units?.length) {
    const past = [...p.units].reverse().find((u) => u.date <= today)
    return unitKey((past ?? p.units[0]).id)
  }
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

/** Sets (or with null clears) the performance mark 0–5 of one player in one period. */
export function withHomeScore(p: HomeProgram, period: string, playerId: string, score: number | null, now: number): HomeProgram {
  const byPlayer = { ...(p.scores?.[period] ?? {}) }
  if (score === null) delete byPlayer[playerId]
  else byPlayer[playerId] = Math.min(MAX_SCORE, Math.max(MIN_SCORE, Math.round(score)))
  const scores = { ...(p.scores ?? {}) }
  if (Object.keys(byPlayer).length === 0) delete scores[period]
  else scores[period] = byPlayer
  const next: HomeProgram = { ...p, scores, scoreScale: HOME_SCORE_SCALE, updatedAt: now }
  if (Object.keys(scores).length === 0) {
    delete next.scores
    delete next.scoreScale
  }
  return next
}

/** Sets (or with null clears) the exertion 1–10 of one player in one period. */
export function withHomeRpe(p: HomeProgram, period: string, playerId: string, value: number | null, now: number): HomeProgram {
  const byPlayer = { ...(p.rpe?.[period] ?? {}) }
  if (value === null) delete byPlayer[playerId]
  else byPlayer[playerId] = Math.min(MAX_HOME_RPE, Math.max(MIN_HOME_RPE, Math.round(value)))
  const rpe = { ...(p.rpe ?? {}) }
  if (Object.keys(byPlayer).length === 0) delete rpe[period]
  else rpe[period] = byPlayer
  const next: HomeProgram = { ...p, rpe, updatedAt: now }
  if (Object.keys(rpe).length === 0) delete next.rpe
  return next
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
  const counts = { done: 0, missed: 0, sick: 0, own: 0, open: 0 }
  const byPlayer = p.results[period] ?? {}
  for (const player of players) counts[byPlayer[player.id] ?? 'open']++
  return counts
}

/** One recorded status with the day it counts for (Monday of the week, or the first day). */
export interface HomeEntry {
  playerId: string
  date: string
  status: HomeStatus
  /** Performance mark 0–5, when given (0 = not done) */
  score?: number
  /** Exertion 1–10, when given */
  rpe?: number
}

/** All recorded statuses of the programmes (only periods that still belong to the programme). */
export function homeEntries(programs: HomeProgram[]): HomeEntry[] {
  return programs.flatMap((p) => {
    const valid = new Set(programPeriods(p))
    const dateOf = (period: string) => (period === WHOLE_PERIOD ? p.from : (unitOf(p, period)?.date ?? period))
    return Object.entries(p.results)
      .filter(([period]) => valid.has(period))
      .flatMap(([period, byPlayer]) =>
        Object.entries(byPlayer).map(([playerId, status]) => {
          const score = p.scores?.[period]?.[playerId]
          const rpe = p.rpe?.[period]?.[playerId]
          return { playerId, date: dateOf(period), status, ...(score !== undefined ? { score } : {}), ...(rpe !== undefined ? { rpe } : {}) }
        }),
      )
  })
}

export interface HomeShare {
  /** Entries that count for the share (done, missed); K and R are not included */
  recorded: number
  done: number
  missed: number
  /** K (ill/injured) and R (rehab/own programme) entries, left out of `recorded` and `pct` */
  sick: number
  own: number
  /** done / recorded in percent, null without entries */
  pct: number | null
  /** Average performance mark (one decimal), null without marks */
  avgScore: number | null
  /** Average exertion 1–10 (one decimal), null without values */
  avgRpe: number | null
}

/** How much of the home programme a player did. */
export function homeShare(entries: HomeEntry[], playerId: string): HomeShare {
  const share: HomeShare = { recorded: 0, done: 0, missed: 0, sick: 0, own: 0, pct: null, avgScore: null, avgRpe: null }
  let sum = 0
  let marks = 0
  let rpeSum = 0
  let rpes = 0
  for (const e of entries) {
    if (e.playerId !== playerId) continue
    share[e.status]++
    if (e.status === 'sick' || e.status === 'own') continue
    share.recorded++
    if (e.rpe !== undefined) {
      rpeSum += e.rpe
      rpes++
    }
    if (e.score !== undefined && e.score !== NOT_PLAYED) {
      sum += e.score
      marks++
    }
  }
  if (share.recorded) share.pct = Math.round((share.done / share.recorded) * 100)
  if (rpes) share.avgRpe = Math.round((rpeSum / rpes) * 10) / 10
  if (marks) share.avgScore = Math.round((sum / marks) * 10) / 10
  return share
}

export function homeShareText(s: Pick<HomeShare, 'pct' | 'done' | 'recorded'> & Partial<Pick<HomeShare, 'sick' | 'own'>>): string {
  const extra = [s.sick ? `${s.sick}× K` : '', s.own ? `${s.own}× R` : ''].filter(Boolean).join(', ')
  const suffix = extra ? ` · ${extra}` : ''
  if (s.pct === null) return extra || '–'
  return `${s.pct} % (${s.done}/${s.recorded})${suffix}`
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

/** A session of the planner as a unit: title, day, and goal plus notes as content. */
export function unitFromSession(s: { id: string; title: string; date: string; goal?: string; notes?: string }, id: string): HomeUnit {
  const content = [s.goal?.trim(), s.notes?.trim()].filter(Boolean).join('\n\n')
  return { id, date: s.date, title: s.title.trim().slice(0, 120), content: content.slice(0, MAX_PROGRAM_TEXT), sessionId: s.id }
}

/** Sessions that look like home work: kind "Sonstiges" or a title with Heimprogramm, Kraft, A/B or DP. */
export function looksLikeHomeUnit(s: { title: string; kind?: string }): boolean {
  return s.kind === 'other' || /heim|kraft|dehn|\bdp\s?\d|^\s*[ab]\s*\+|lauf/i.test(s.title)
}
