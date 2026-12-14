// Finding drills in the library: full-text search, material and field size filters,
// how often a drill was used in training sessions, and the sort orders.

import { fieldSize, SMALL_FIELDS } from '../field/dimensions'
import type { Drill } from '../model/types'
import { sectionsText } from '../model/drillSections'
import { drillMaterial } from '../sessions/material'
import type { TrainingSession } from '../sessions/session'
import type { LibraryEntry } from './library'

/** Everything the search looks at: title, description, its fixed parts, field size text, captions, texts, speech bubbles and zone labels. */
export function drillSearchText(drill: Drill): string {
  const parts: string[] = [drill.title, drill.description, sectionsText(drill.sections), drill.info.fieldSize]
  for (const scene of drill.scenes) {
    if (scene.caption) parts.push(scene.caption)
    for (const item of scene.items) {
      if ((item.type === 'text' || item.type === 'textbox') && item.label) parts.push(item.label)
    }
    for (const zone of scene.zones) if (zone.label) parts.push(zone.label)
  }
  if (drill.titleCard) {
    parts.push(drill.titleCard.kicker)
    for (const card of drill.titleCard.cards ?? []) parts.push(card.heading, card.body)
  }
  return parts.filter(Boolean).join(' ')
}

export interface MaterialFilter {
  key: string
  name: string
  /** Material groups (`MATERIAL_GROUPS` keys) of which at least one must occur; empty = drill without material */
  groups: string[]
}

/** Groups that do not count as material for "ohne Material" (every drill has balls and bibs). */
const ALWAYS_THERE = new Set(['balls', 'bibs'])

export const MATERIAL_FILTERS: MaterialFilter[] = [
  { key: 'minigoals', name: 'mit Minitoren', groups: ['minigoals'] },
  { key: 'goals', name: 'mit Großtor', groups: ['goals'] },
  { key: 'cones', name: 'mit Hütchen/Tellern', groups: ['cones', 'discs'] },
  { key: 'poles', name: 'mit Stangen/Dummys', groups: ['poles', 'slalom', 'dummies'] },
  { key: 'coordination', name: 'mit Leiter/Hürden/Ringen', groups: ['ladders', 'hurdles', 'hurdleRows', 'agility', 'rings'] },
  { key: 'rebounders', name: 'mit Rebounder/Torwand', groups: ['rebounders', 'targets'] },
  { key: 'none', name: 'ohne Material (nur Bälle)', groups: [] },
]

/** Whether a drill fits a material filter (unknown key = fits). */
export function matchesMaterial(drill: Drill, key: string): boolean {
  const filter = MATERIAL_FILTERS.find((f) => f.key === key)
  if (!filter) return true
  const material = drillMaterial(drill)
  if (filter.groups.length === 0) return [...material.keys()].every((g) => ALWAYS_THERE.has(g))
  return filter.groups.some((g) => (material.get(g) ?? 0) > 0)
}

export type FieldSizeClass = 'small' | 'medium' | 'big'

export const FIELD_SIZE_CLASSES: { key: FieldSizeClass; name: string }[] = [
  { key: 'small', name: 'Kleines Feld (bis 30 m)' },
  { key: 'medium', name: 'Mittleres Feld (bis 60 m)' },
  { key: 'big', name: 'Großes Feld / Halb- und Großfeld' },
]

/**
 * Size class of the drawn field: own-size empty fields by their longer side, the small
 * fields of their own (futsal, hall, corridor, quarter) and parts of the big pitch
 * (penalty area, corners) are medium, half and full pitch are big.
 */
export function fieldSizeClass(drill: Pick<Drill, 'fieldType' | 'pitch'>): FieldSizeClass {
  const type = drill.fieldType
  if (type === 'full' || type === 'half' || type === 'halfRight') return 'big'
  if (type === 'penalty' || type === 'cornerLeft' || type === 'cornerRight' || type in SMALL_FIELDS) return 'medium'
  const size = fieldSize(type, drill.pitch.area)
  const longest = Math.max(size.length, size.width)
  return longest <= 30 ? 'small' : longest <= 60 ? 'medium' : 'big'
}

export interface DrillUsage {
  /** Training sessions (not templates) with the drill, past and planned */
  count: number
  /** Latest date up to today (YYYY-MM-DD), null if never used yet */
  last: string | null
  /** Next planned date after today, null if none */
  next: string | null
}

/** How the library drills are used in training sessions, by drill id. A drill counts once per session. */
export function drillUsage(sessions: TrainingSession[], today: string): Map<string, DrillUsage> {
  const result = new Map<string, DrillUsage>()
  for (const session of sessions) {
    if (session.template) continue
    const ids = new Set(session.blocks.map((b) => b.drillId).filter((id): id is string => !!id))
    for (const id of ids) {
      const usage = result.get(id) ?? { count: 0, last: null, next: null }
      usage.count++
      const date = session.date
      if (date && date <= today && (usage.last === null || date > usage.last)) usage.last = date
      if (date && date > today && (usage.next === null || date < usage.next)) usage.next = date
      result.set(id, usage)
    }
  }
  return result
}

export type LibrarySort = 'changed' | 'name' | 'lastUsed' | 'mostUsed' | 'rating'

export const LIBRARY_SORTS: { key: LibrarySort; name: string }[] = [
  { key: 'changed', name: 'Zuletzt geändert' },
  { key: 'name', name: 'Name A–Z' },
  { key: 'lastUsed', name: 'Zuletzt im Training' },
  { key: 'mostUsed', name: 'Am häufigsten benutzt' },
  { key: 'rating', name: 'Beste Bewertung' },
]

/** Sorted copy; ties (and drills never used) keep "newest change first". */
export function sortLibrary(entries: LibraryEntry[], sort: LibrarySort, usage: Map<string, DrillUsage>): LibraryEntry[] {
  const byChange = (a: LibraryEntry, b: LibraryEntry) => b.updatedAt - a.updatedAt
  const list = [...entries]
  switch (sort) {
    case 'name':
      return list.sort((a, b) => a.drill.title.localeCompare(b.drill.title, 'de', { numeric: true }) || byChange(a, b))
    case 'lastUsed':
      return list.sort((a, b) => {
        const la = usage.get(a.id)?.last ?? ''
        const lb = usage.get(b.id)?.last ?? ''
        return lb.localeCompare(la) || byChange(a, b)
      })
    case 'rating':
      return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || byChange(a, b))
    case 'mostUsed':
      return list.sort((a, b) => (usage.get(b.id)?.count ?? 0) - (usage.get(a.id)?.count ?? 0) || byChange(a, b))
    default:
      return list.sort(byChange)
  }
}

export type UsageFilter = 'longAgo' | 'never'

export const USAGE_FILTERS: { key: UsageFilter; name: string }[] = [
  { key: 'longAgo', name: 'Lange nicht benutzt (über 8 Wochen)' },
  { key: 'never', name: 'Noch nie im Training' },
]

/** Days without the drill in a session after which it counts as "long ago". */
export const LONG_AGO_DAYS = 56

/**
 * Whether a drill fits a usage filter: "long ago" = used before, but the last time more than
 * 8 weeks before today and nothing planned; "never" = in no session at all (planned ones count).
 */
export function matchesUsage(usage: DrillUsage | undefined, filter: UsageFilter, today: string): boolean {
  if (filter === 'never') return !usage || usage.count === 0
  if (!usage || usage.last === null || usage.next !== null) return false
  return daysBetween(usage.last, today) > LONG_AGO_DAYS
}

function daysBetween(from: string, to: string): number {
  const toUtc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000)
}

const SORT_KEY = 'trainingsplaner.librarySort'

/** Sort order chosen on this device. */
export function loadLibrarySort(): LibrarySort {
  try {
    const value = localStorage.getItem(SORT_KEY)
    return LIBRARY_SORTS.some((s) => s.key === value) ? (value as LibrarySort) : 'changed'
  } catch {
    return 'changed'
  }
}

export function saveLibrarySort(sort: LibrarySort): void {
  try {
    localStorage.setItem(SORT_KEY, sort)
  } catch {
    // Not remembered, e.g. in private mode.
  }
}

/** "in 3 Einheiten · zuletzt 03.12.2026 · geplant 12.12.2026", or null if never used. */
export function usageText(usage: DrillUsage | undefined): string | null {
  if (!usage || usage.count === 0) return null
  const parts = [usage.count === 1 ? 'in 1 Einheit' : `in ${usage.count} Einheiten`]
  if (usage.last) parts.push(`zuletzt ${germanDate(usage.last)}`)
  if (usage.next) parts.push(`geplant ${germanDate(usage.next)}`)
  return parts.join(' · ')
}

function germanDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}
