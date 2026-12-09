// Season planning: a focus for each week (theme, load, note) and an overview of several weeks.

import type { TrainingSession } from './session'
import { addDays, sessionsOnDay, weekDays, type SessionKind } from './week'

export type WeekLoad = 'low' | 'medium' | 'high'

export const WEEK_LOADS: { key: WeekLoad; name: string; color: string }[] = [
  { key: 'low', name: 'leicht', color: '#16a34a' },
  { key: 'medium', name: 'mittel', color: '#ca8a04' },
  { key: 'high', name: 'hoch', color: '#dc2626' },
]

export function loadInfo(load: WeekLoad) {
  return WEEK_LOADS.find((l) => l.key === load)!
}

/** Focus of one week, stored per Monday. */
export interface WeekFocus {
  /** Monday of the week, YYYY-MM-DD */
  id: string
  /** e.g. "Pressing" */
  theme: string
  load: WeekLoad | null
  notes: string
  updatedAt: number
}

export const MAX_THEME_LENGTH = 80
export const MAX_WEEK_NOTES = 500
export const SEASON_LENGTHS = [4, 8, 12, 16, 26]

/** Monday of the week containing the date. */
export function mondayOf(date: string): string {
  return weekDays(date)[0]
}

/** Mondays of `count` weeks starting with the week of `start`. */
export function seasonWeeks(start: string, count: number): string[] {
  const first = mondayOf(start)
  return Array.from({ length: count }, (_, i) => addDays(first, i * 7))
}

export function emptyFocus(monday: string): WeekFocus {
  return { id: monday, theme: '', load: null, notes: '', updatedAt: 0 }
}

/** Whether a focus says nothing (then it is removed instead of stored). */
export function isEmptyFocus(f: Pick<WeekFocus, 'theme' | 'load' | 'notes'>): boolean {
  return f.theme.trim() === '' && f.load === null && f.notes.trim() === ''
}

export interface WeekSummary {
  /** Per day (Monday first) the kinds of its sessions, in time order */
  days: { date: string; kinds: SessionKind[] }[]
  sessions: number
  minutes: number
}

/** Sessions of a week for the overview. */
export function weekSummary(sessions: TrainingSession[], monday: string): WeekSummary {
  let count = 0
  let minutes = 0
  const days = weekDays(monday).map((date) => {
    const list = sessionsOnDay(sessions, date)
    count += list.length
    for (const s of list) minutes += s.blocks.reduce((sum, b) => sum + b.durationMin, 0)
    return { date, kinds: list.map((s) => s.kind) }
  })
  return { days, sessions: count, minutes }
}

/** Validates a stored week focus; null if broken. */
export function weekFocusFromData(value: unknown): WeekFocus | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.id)) return null
  if (typeof v.updatedAt !== 'number' || !Number.isFinite(v.updatedAt)) return null
  return {
    id: v.id,
    theme: typeof v.theme === 'string' ? v.theme.slice(0, MAX_THEME_LENGTH) : '',
    load: WEEK_LOADS.some((l) => l.key === v.load) ? (v.load as WeekLoad) : null,
    notes: typeof v.notes === 'string' ? v.notes.slice(0, MAX_WEEK_NOTES) : '',
    updatedAt: v.updatedAt,
  }
}
