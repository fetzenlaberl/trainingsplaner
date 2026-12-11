// Training content: minutes per drill category and session phase over a period, computed from
// the planned sessions (blocks with their minutes and the category of the library drill).
import { CATEGORIES } from '../model/serialize'
import type { Category } from '../model/types'
import { CATEGORY_LABELS, type LibraryEntry } from '../library/library'
import { addDays } from './week'
import { BLOCK_PHASES, type BlockPhase, type TrainingSession } from './session'
import { lastWeeks, weekStart } from '../teams/load'
import { presetRange, type DateRange } from '../teams/seasonStats'

/** Category key of a block: a drill category or 'none' (free block, deleted drill, drill without category). */
export type ContentKey = Category | 'none'

export const CONTENT_KEYS: ContentKey[] = [...CATEGORIES, 'none']

/** Colours of the categories in charts (own palette, readable on dark and white). */
export const CONTENT_COLORS: Record<ContentKey, string> = {
  warmup: '#f59e0b',
  technique: '#06b6d4',
  passing: '#3b82f6',
  shooting: '#ef4444',
  tactics: '#8b5cf6',
  game: '#10b981',
  cooldown: '#64748b',
  none: '#cbd5e1',
}

export function contentLabel(key: ContentKey): string {
  return key === 'none' ? 'ohne Kategorie' : CATEGORY_LABELS[key]
}

export type ContentPeriod = '4w' | '8w' | 'season' | 'custom'

export const CONTENT_PERIODS: { key: ContentPeriod; name: string }[] = [
  { key: '4w', name: '4 Wochen' },
  { key: '8w', name: '8 Wochen' },
  { key: 'season', name: 'Saison' },
  { key: 'custom', name: 'Frei' },
]

/** Date range of a preset period: whole weeks (Monday–Sunday) up to and including the current one. */
export function periodRange(period: Exclude<ContentPeriod, 'custom'>, today: string): DateRange {
  // The season runs until the end of the current week (planned sessions after it do not count yet).
  if (period === 'season') return { from: presetRange('season', today).from, to: addDays(weekStart(today), 6) }
  const weeks = lastWeeks(today, period === '4w' ? 4 : 8)
  return { from: weeks[0], to: addDays(weeks[weeks.length - 1], 6) }
}

/** Sessions that count: dated, no templates, no matches, inside the range and (if given) of the team. */
export function contentSessions(sessions: TrainingSession[], range: DateRange, team: string | null): TrainingSession[] {
  return sessions.filter(
    (s) =>
      !s.template &&
      s.kind !== 'match' &&
      !!s.date &&
      (!range.from || s.date >= range.from) &&
      (!range.to || s.date <= range.to) &&
      (team === null || s.team.trim() === team),
  )
}

/** Team names used in sessions (trimmed, no empty ones), sorted. */
export function sessionTeams(sessions: TrainingSession[]): string[] {
  const names = new Set(sessions.filter((s) => !s.template).map((s) => s.team.trim()).filter(Boolean))
  return [...names].sort((a, b) => a.localeCompare(b, 'de'))
}

export function blockCategory(drillId: string | null, byId: Map<string, LibraryEntry>): ContentKey {
  if (!drillId) return 'none'
  return byId.get(drillId)?.drill.category ?? 'none'
}

export interface ContentSummary {
  sessions: number
  /** Minutes of all blocks except breaks */
  minutes: number
  byCategory: Record<ContentKey, number>
  /** Minutes per phase (blocks without phase under 'none') */
  byPhase: { key: BlockPhase | 'none'; minutes: number }[]
}

function emptyCategories(): Record<ContentKey, number> {
  return Object.fromEntries(CONTENT_KEYS.map((k) => [k, 0])) as Record<ContentKey, number>
}

/** Minutes per category and phase. Breaks count for the phases only, not for the content. */
export function contentSummary(sessions: TrainingSession[], entries: LibraryEntry[]): ContentSummary {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const byCategory = emptyCategories()
  const phases = new Map<BlockPhase | 'none', number>()
  let minutes = 0
  for (const s of sessions) {
    for (const b of s.blocks) {
      const phase = b.phase ?? 'none'
      phases.set(phase, (phases.get(phase) ?? 0) + b.durationMin)
      if (b.phase === 'break') continue
      minutes += b.durationMin
      byCategory[blockCategory(b.drillId, byId)] += b.durationMin
    }
  }
  const order: (BlockPhase | 'none')[] = [...BLOCK_PHASES.map((p) => p.key), 'none']
  return {
    sessions: sessions.length,
    minutes,
    byCategory,
    byPhase: order.filter((k) => phases.get(k)).map((key) => ({ key, minutes: phases.get(key)! })),
  }
}

/** Share of the minutes in percent (0 when there are no minutes). */
export function percent(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0
}

/** Week starts (Mondays) covering the range, at most `max` (the latest ones). */
export function rangeWeeks(range: DateRange, today: string, max = 26): string[] {
  const end = weekStart(range.to || today)
  const first = range.from ? weekStart(range.from) : addDays(end, -7 * (max - 1))
  const weeks: string[] = []
  for (let w = end; w >= first && weeks.length < max; w = addDays(w, -7)) weeks.unshift(w)
  return weeks
}

/** Minutes per category for each week (same order as `weeks`). */
export function weeklyContent(sessions: TrainingSession[], entries: LibraryEntry[], weeks: string[]): Record<ContentKey, number>[] {
  const index = new Map(weeks.map((w, i) => [w, i]))
  const byId = new Map(entries.map((e) => [e.id, e]))
  const result = weeks.map(() => emptyCategories())
  for (const s of sessions) {
    const i = index.get(weekStart(s.date))
    if (i === undefined) continue
    for (const b of s.blocks) {
      if (b.phase === 'break') continue
      result[i][blockCategory(b.drillId, byId)] += b.durationMin
    }
  }
  return result
}
