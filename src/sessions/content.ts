// Training content: minutes per drill category and session phase over a period, computed from
// the planned sessions (blocks with their minutes and the category of the library drill).
import { CATEGORIES } from '../model/serialize'
import type { Category } from '../model/types'
import { CATEGORY_LABELS, type LibraryEntry } from '../library/library'
import { addDays } from './week'
import { BLOCK_PHASES, drillBlock, type BlockPhase, type TrainingSession } from './session'
import type { DrillUsage } from '../library/libraryFind'
import { lastWeeks, weekStart } from '../teams/load'
import { presetRange, type DateRange } from '../teams/seasonStats'
import type { ContentTargets } from '../teams/team'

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

/** Above this many percentage points between actual and wanted share a category is "too little" / "too much". */
export const TARGET_TOLERANCE = 10
/** A category with a target that was not trained for more than this many days counts as "long not trained". */
export const STALE_CONTENT_DAYS = 21

export type TargetFlag = 'low' | 'high' | 'ok'

export const TARGET_FLAG_TEXT: Record<TargetFlag, string> = { low: 'zu wenig', high: 'zu viel', ok: 'passt' }

/** Comparison of actual and wanted share; null without a target for the category. */
export function targetFlag(actualPercent: number, target: number | undefined): TargetFlag | null {
  if (!target) return null
  if (actualPercent < target - TARGET_TOLERANCE) return 'low'
  if (actualPercent > target + TARGET_TOLERANCE) return 'high'
  return 'ok'
}

export function targetSum(targets: ContentTargets): number {
  return CATEGORIES.reduce((s, c) => s + (targets[c] ?? 0), 0)
}

/** Last date each category was trained, up to and including `today` (null = never). */
export function lastTrained(sessions: TrainingSession[], entries: LibraryEntry[], today: string): Record<Category, string | null> {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const result = Object.fromEntries(CATEGORIES.map((c) => [c, null])) as Record<Category, string | null>
  for (const s of sessions) {
    if (s.date > today) continue
    for (const b of s.blocks) {
      if (b.phase === 'break') continue
      const c = blockCategory(b.drillId, byId)
      if (c !== 'none' && (!result[c] || s.date > result[c]!)) result[c] = s.date
    }
  }
  return result
}

export interface StaleContent {
  category: Category
  /** Last date or null = never */
  last: string | null
  /** Whole days since the last time */
  days: number | null
}

/** Categories with a target that were not trained for more than STALE_CONTENT_DAYS days (never first). */
export function staleContent(targets: ContentTargets, last: Record<Category, string | null>, today: string): StaleContent[] {
  const day = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
  return CATEGORIES.filter((c) => targets[c])
    .map((category) => {
      const l = last[category]
      return { category, last: l, days: l ? Math.round((day(today) - day(l)) / 86_400_000) : null }
    })
    .filter((s) => s.days === null || s.days > STALE_CONTENT_DAYS)
    .sort((a, b) => (b.days ?? Infinity) - (a.days ?? Infinity))
}

/** Categories to fill: long untrained ones first, then those with too little share. */
export function contentGaps(targets: ContentTargets | null, summary: ContentSummary, stale: StaleContent[]): Category[] {
  if (!targets) return []
  const result = stale.map((s) => s.category)
  for (const c of CATEGORIES) {
    if (!result.includes(c) && targetFlag(percent(summary.byCategory[c], summary.minutes), targets[c]) === 'low') result.push(c)
  }
  return result
}

export const SUGGESTION_COUNT = 3

/**
 * Library drills for a category: best rated first, then the ones not used for the longest time
 * (never used before used); drills already planned for a coming session or in `exclude` are left out.
 */
export function suggestDrills(
  entries: LibraryEntry[],
  category: Category,
  usage: Map<string, DrillUsage>,
  exclude: ReadonlySet<string> = new Set(),
  count = SUGGESTION_COUNT,
): LibraryEntry[] {
  return entries
    .filter((e) => e.drill.area === 'drill' && e.drill.category === category && !usage.get(e.id)?.next && !exclude.has(e.id))
    .sort((a, b) => {
      const rating = (b.rating ?? 0) - (a.rating ?? 0)
      if (rating) return rating
      const la = usage.get(a.id)?.last ?? ''
      const lb = usage.get(b.id)?.last ?? ''
      return la.localeCompare(lb) || a.drill.title.localeCompare(b.drill.title, 'de')
    })
    .slice(0, count)
}

/** The next session to plan into: from today on, no template or match, of the team (if given); earliest first. */
export function nextPlannedSession(sessions: TrainingSession[], team: string | null, today: string): TrainingSession | null {
  return (
    sessions
      .filter((s) => !s.template && s.kind !== 'match' && !!s.date && s.date >= today && (team === null || s.team.trim() === team))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '99').localeCompare(b.startTime || '99'))[0] ?? null
  )
}

/** The session with the drill added as a main-part block (before the closing blocks, if any). */
export function withSuggestedDrill(session: TrainingSession, entry: LibraryEntry, now: number): TrainingSession {
  const block = { ...drillBlock(entry), phase: 'main' as const }
  const closing = session.blocks.findIndex((b) => b.phase === 'cooldown')
  const blocks = [...session.blocks]
  blocks.splice(closing === -1 ? blocks.length : closing, 0, block)
  return { ...session, blocks, updatedAt: now }
}

export interface TagMinutes {
  tag: string
  minutes: number
}

/** Minutes per own tag of the library drills (a block counts for each of its drill's tags), most first. */
export function tagMinutes(sessions: TrainingSession[], entries: LibraryEntry[]): TagMinutes[] {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const result = new Map<string, number>()
  for (const s of sessions) {
    for (const b of s.blocks) {
      if (b.phase === 'break' || !b.drillId) continue
      for (const tag of byId.get(b.drillId)?.tags ?? []) result.set(tag, (result.get(tag) ?? 0) + b.durationMin)
    }
  }
  return [...result].map(([tag, minutes]) => ({ tag, minutes })).sort((a, b) => b.minutes - a.minutes || a.tag.localeCompare(b.tag, 'de'))
}
