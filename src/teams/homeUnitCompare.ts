import { looksLikeHomeUnit, MAX_PROGRAM_TEXT, sortUnits, type HomeProgram, type HomeUnit } from './homeProgram'
import type { TrainingSession } from '../sessions/session'

/** How a unit of the home programme relates to the planner. */
export type CompareState =
  /** Same title, day and text */
  | 'same'
  /** Linked session found, but something differs */
  | 'differs'
  /** Linked session no longer exists */
  | 'gone'
  /** Not linked; a session on that day with the same title is offered */
  | 'match'
  /** Not linked and nothing matching in the planner */
  | 'none'

export interface CompareRow {
  unit: HomeUnit
  state: CompareState
  session?: TrainingSession
  /** Which fields differ (only for "differs") */
  diff: ('title' | 'date' | 'content')[]
}

export interface CompareResult {
  rows: CompareRow[]
  /** Sessions in the period that look like home work but are not a unit yet */
  missing: TrainingSession[]
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

/** Goal and notes of a session as the one text a unit holds (same as `unitFromSession`). */
export function sessionText(s: Pick<TrainingSession, 'goal' | 'notes'>): string {
  return [s.goal?.trim(), s.notes?.trim()].filter(Boolean).join('\n\n').slice(0, MAX_PROGRAM_TEXT)
}

function diffOf(unit: HomeUnit, s: TrainingSession): CompareRow['diff'] {
  const diff: CompareRow['diff'] = []
  if (norm(unit.title) !== norm(s.title)) diff.push('title')
  if (unit.date !== s.date) diff.push('date')
  if (norm(unit.content) !== norm(sessionText(s))) diff.push('content')
  return diff
}

/** Compare the units of a programme with the sessions of the planner. */
export function compareUnits(program: Pick<HomeProgram, 'from' | 'to' | 'units'>, sessions: TrainingSession[]): CompareResult {
  const real = sessions.filter((s) => !s.template)
  const byId = new Map(real.map((s) => [s.id, s]))
  const linked = new Set<string>()
  const rows: CompareRow[] = []
  for (const unit of sortUnits(program.units ?? [])) {
    if (unit.sessionId) {
      const s = byId.get(unit.sessionId)
      if (!s) {
        rows.push({ unit, state: 'gone', diff: [] })
        continue
      }
      linked.add(s.id)
      const diff = diffOf(unit, s)
      rows.push({ unit, state: diff.length ? 'differs' : 'same', session: s, diff })
      continue
    }
    const candidate = real.find((s) => !linked.has(s.id) && s.date === unit.date && norm(s.title) === norm(unit.title) && !(program.units ?? []).some((u) => u.sessionId === s.id))
    if (candidate) {
      linked.add(candidate.id)
      rows.push({ unit, state: 'match', session: candidate, diff: diffOf(unit, candidate) })
    } else rows.push({ unit, state: 'none', diff: [] })
  }
  const missing = real
    .filter((s) => s.date && s.date >= program.from && s.date <= program.to && !linked.has(s.id) && looksLikeHomeUnit(s))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
  return { rows, missing }
}

/** Unit with title, day and text of the session; the link is set. */
export function unitFromSessionKeep(unit: HomeUnit, s: TrainingSession): HomeUnit {
  return { ...unit, title: s.title.trim().slice(0, 120), date: s.date, content: sessionText(s), sessionId: s.id }
}

/** Session with title and day of the unit; the text is split at the first blank line into goal and notes. */
export function sessionFromUnit(s: TrainingSession, unit: HomeUnit, now: number): TrainingSession {
  const text = unit.content.trim()
  const cut = text.search(/\n\s*\n/)
  const goal = cut < 0 ? text : text.slice(0, cut).trim()
  const notes = cut < 0 ? '' : text.slice(cut).trim()
  return { ...s, title: unit.title.trim() || s.title, date: unit.date, goal, notes, updatedAt: now }
}
