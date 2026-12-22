// Change history of a player in focus: which important fields were changed when (status, priority,
// club, level, marks …). Only short values are kept, free texts are only noted as "geändert".
import { AREAS, positionList, STATUSES, type ScoutPlayer } from './scout'

export interface ScoutChange {
  /** Time in ms */
  at: number
  /** What was changed, e.g. "Status" or "Passspiel" */
  field: string
  from: string
  to: string
}

export const MAX_HISTORY = 200
/** Changes of the same field within this time are one entry (typing, tapping through marks). */
export const MERGE_MS = 10 * 60 * 1000

// read lazily: scout.ts imports this file, so AREAS does not exist yet while this file is loaded
const criteria = () => AREAS.flatMap((a) => a.criteria)
const statusName = (key: string) => STATUSES.find((s) => s.key === key)?.name ?? key
const mark = (n: number | undefined) => (n ? String(n) : '–')

/** Entries (without time) for everything that differs between the old and the new state. */
export function diffScout(prev: ScoutPlayer, next: ScoutPlayer): Omit<ScoutChange, 'at'>[] {
  const out: Omit<ScoutChange, 'at'>[] = []
  const add = (field: string, from: string, to: string) => {
    if (from !== to) out.push({ field, from: from.slice(0, 80), to: to.slice(0, 80) })
  }
  add('Name', prev.name, next.name)
  add('Verein', prev.club, next.club)
  add('Mannschaft', prev.squad, next.squad)
  add('Liga', prev.league, next.league)
  add('Status', statusName(prev.status), statusName(next.status))
  add('Priorität', prev.priority, next.priority)
  add('Niveau', mark(prev.level), mark(next.level))
  add('Potenzial', mark(prev.potential), mark(next.potential))
  add('Positionen', positionList(prev.positions), positionList(next.positions))
  if (prev.availability !== next.availability) add('Vertrag / Verfügbarkeit', '', 'geändert')
  if (prev.contact !== next.contact) add('Kontakt', '', 'geändert')
  for (const c of criteria()) add(c.name, mark(prev.ratings[c.key]), mark(next.ratings[c.key]))
  return out
}

/** The history of `next` after the change from `prev`: new entries on top, same field within `MERGE_MS` merged. */
export function withHistory(prev: ScoutPlayer | undefined, next: ScoutPlayer, now: number): ScoutPlayer {
  if (!prev) return next
  const changes = diffScout(prev, next)
  if (!changes.length) return next
  let history = [...(prev.history ?? next.history ?? [])]
  for (const c of changes) {
    const last = history.findIndex((h) => h.field === c.field)
    if (last === 0 && now - history[0].at <= MERGE_MS && c.field !== 'Kontakt' && c.field !== 'Vertrag / Verfügbarkeit') {
      const from = history[0].from
      history = from === c.to ? history.slice(1) : [{ at: now, field: c.field, from, to: c.to }, ...history.slice(1)]
    } else if (!(last === 0 && c.to === 'geändert' && now - history[0].at <= MERGE_MS)) {
      history = [{ at: now, ...c }, ...history]
    }
  }
  return { ...next, history: history.slice(0, MAX_HISTORY) }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Checked history (for loading). */
export function historyFrom(value: unknown): ScoutChange[] {
  const out: ScoutChange[] = []
  for (const h of Array.isArray(value) ? value : []) {
    if (!isRecord(h) || typeof h.at !== 'number' || !Number.isFinite(h.at) || typeof h.field !== 'string' || !h.field || out.length >= MAX_HISTORY) continue
    out.push({ at: h.at, field: h.field.slice(0, 60), from: typeof h.from === 'string' ? h.from.slice(0, 80) : '', to: typeof h.to === 'string' ? h.to.slice(0, 80) : '' })
  }
  return out
}
