// Training load: exertion (1–10) × minutes ("session RPE", in arbitrary units AU) per player,
// summed per week and compared with the average of the four weeks before.
import { addDays, weekDays } from '../sessions/week'
import { totalMinutes, type TrainingSession } from '../sessions/session'
import type { Attendance } from './attendance'
import type { Match } from './match'
import { matchPlayerStats } from './matchStats'
import type { TeamPlayer } from './team'

export interface LoadEntry {
  playerId: string
  /** YYYY-MM-DD */
  date: string
  load: number
  source: 'training' | 'match'
}

/** Above this ratio of week load to the 4-week average the load "rises fast", below LOW it is "low". */
export const HIGH_RATIO = 1.3
export const LOW_RATIO = 0.8

/** Load entries of training sessions (present players with exertion) and matches (players with minutes and exertion). */
export function loadEntries(attendances: Attendance[], sessions: TrainingSession[], matches: Match[]): LoadEntry[] {
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const entries: LoadEntry[] = []
  for (const a of attendances) {
    if (!a.rpe || !a.date) continue
    const session = byId.get(a.id)
    const minutes = a.minutes ?? (session ? totalMinutes(session) : 0)
    if (!minutes) continue
    for (const [playerId, rpe] of Object.entries(a.rpe)) {
      if (a.statuses[playerId] !== 'present') continue
      entries.push({ playerId, date: a.date, load: rpe * minutes, source: 'training' })
    }
  }
  for (const m of matches) {
    if (!m.rpe || !m.date) continue
    for (const s of matchPlayerStats(m)) {
      const rpe = m.rpe[s.playerId]
      if (!rpe || !s.minutes) continue
      entries.push({ playerId: s.playerId, date: m.date, load: rpe * s.minutes, source: 'match' })
    }
  }
  return entries
}

/** Monday of the week containing the day. */
export function weekStart(date: string): string {
  return weekDays(date)[0]
}

/** The `count` week starts (Mondays) up to and including the week of `date`, oldest first. */
export function lastWeeks(date: string, count: number): string[] {
  const current = weekStart(date)
  return Array.from({ length: count }, (_, i) => addDays(current, -7 * (count - 1 - i)))
}

/** Sum of the load per week start for one player (or everybody with `playerId` null). */
export function weekSums(entries: LoadEntry[], weeks: string[], playerId: string | null): number[] {
  const index = new Map(weeks.map((w, i) => [w, i]))
  const sums = weeks.map(() => 0)
  for (const e of entries) {
    if (playerId !== null && e.playerId !== playerId) continue
    const i = index.get(weekStart(e.date))
    if (i !== undefined) sums[i] += e.load
  }
  return sums
}

/** Team load per week: average of the players who had load that week (0 without any). */
export function teamWeekLoads(entries: LoadEntry[], weeks: string[]): number[] {
  return weeks.map((w) => {
    const perPlayer = new Map<string, number>()
    for (const e of entries) if (weekStart(e.date) === w) perPlayer.set(e.playerId, (perPlayer.get(e.playerId) ?? 0) + e.load)
    if (perPlayer.size === 0) return 0
    return Math.round([...perPlayer.values()].reduce((a, b) => a + b, 0) / perPlayer.size)
  })
}

export type LoadFlag = 'high' | 'low' | 'ok' | 'unknown'

export interface LoadTrend {
  current: number
  /** Average of the four weeks before (null = fewer than two of them with load) */
  average: number | null
  ratio: number | null
  flag: LoadFlag
}

/** Compares the last value with the average of the four before it (needs at least two of them with load). */
export function loadTrend(series: number[]): LoadTrend {
  const current = series.at(-1) ?? 0
  const before = series.slice(-5, -1)
  const withLoad = before.filter((v) => v > 0).length
  if (withLoad < 2) return { current, average: null, ratio: null, flag: 'unknown' }
  const average = Math.round(before.reduce((a, b) => a + b, 0) / before.length)
  const ratio = average > 0 ? Math.round((current / average) * 100) / 100 : null
  const flag: LoadFlag = ratio === null ? 'unknown' : ratio > HIGH_RATIO ? 'high' : ratio < LOW_RATIO ? 'low' : 'ok'
  return { current, average, ratio, flag }
}

export const FLAG_TEXT: Record<LoadFlag, string> = {
  high: 'steigt schnell',
  low: 'wenig',
  ok: 'im Rahmen',
  unknown: 'zu wenig Daten',
}

/** Team load of one day: average over the players with load that day (0 without any). */
export function dayLoad(entries: LoadEntry[], date: string): number {
  const perPlayer = new Map<string, number>()
  for (const e of entries) if (e.date === date) perPlayer.set(e.playerId, (perPlayer.get(e.playerId) ?? 0) + e.load)
  if (perPlayer.size === 0) return 0
  return Math.round([...perPlayer.values()].reduce((a, b) => a + b, 0) / perPlayer.size)
}

export interface PlayerLoadRow {
  player: TeamPlayer
  /** Weekly sums, oldest first (same weeks as passed in) */
  weeks: number[]
  trend: LoadTrend
}

/** One row per squad player: weekly sums and the trend of the last week. */
export function playerLoadRows(players: TeamPlayer[], entries: LoadEntry[], weeks: string[]): PlayerLoadRow[] {
  return players.map((player) => {
    const sums = weekSums(entries, weeks, player.id)
    return { player, weeks: sums, trend: loadTrend(sums) }
  })
}

export type LoadSort = 'flag' | 'current' | 'number' | 'name'

export const LOAD_SORTS: { key: LoadSort; name: string }[] = [
  { key: 'flag', name: 'Auffällige zuerst' },
  { key: 'current', name: 'Diese Woche (höchste zuerst)' },
  { key: 'number', name: 'Nummer' },
  { key: 'name', name: 'Name' },
]

const FLAG_ORDER: Record<LoadFlag, number> = { high: 0, low: 1, ok: 2, unknown: 3 }

export function sortLoadRows(rows: PlayerLoadRow[], key: LoadSort): PlayerLoadRow[] {
  const result = [...rows]
  const num = (r: PlayerLoadRow) => {
    const n = Number.parseInt(r.player.number, 10)
    return Number.isNaN(n) ? Infinity : n
  }
  if (key === 'flag') result.sort((a, b) => FLAG_ORDER[a.trend.flag] - FLAG_ORDER[b.trend.flag] || (b.trend.ratio ?? 0) - (a.trend.ratio ?? 0))
  if (key === 'current') result.sort((a, b) => b.trend.current - a.trend.current)
  if (key === 'number') result.sort((a, b) => num(a) - num(b))
  if (key === 'name') result.sort((a, b) => a.player.name.localeCompare(b.player.name, 'de'))
  return result
}

/** One CSV cell for Excel (semicolon separated); quoted when needed. */
export function csvCell(value: string | number): string {
  const s = String(value)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Table for Excel: one row per player, one column per week (Monday's date), trend at the end. */
export function loadCsv(rows: PlayerLoadRow[], weeks: string[]): string {
  const header = ['Nr.', 'Name', ...weeks.map((w) => `Woche ab ${w.slice(8, 10)}.${w.slice(5, 7)}.${w.slice(0, 4)}`), 'Schnitt 4 Wochen davor', 'Verhältnis', 'Hinweis']
  const lines = rows.map((r) =>
    [r.player.number, r.player.name, ...r.weeks, r.trend.average ?? '', r.trend.ratio === null ? '' : String(r.trend.ratio).replace('.', ','), FLAG_TEXT[r.trend.flag]]
      .map(csvCell)
      .join(';'),
  )
  return '﻿' + [header.join(';'), ...lines].join('\r\n') + '\r\n'
}
