// Training load: exertion (1–10) × minutes ("session RPE", in arbitrary units AU) per player,
// summed per week and compared with the average of the four weeks before.
import { addDays, weekDays } from '../sessions/week'
import { totalMinutes, type TrainingSession } from '../sessions/session'
import type { Attendance } from './attendance'
import type { Match } from './match'
import { matchPlayerStats } from './matchStats'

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
