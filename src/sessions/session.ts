import type { LibraryEntry } from '../library/library'
import { SESSION_KINDS, type SessionKind } from './week'

export const DEFAULT_BLOCK_MINUTES = 15
/** Longest place / meeting point text */
export const MAX_PLACE = 120
export const MAX_BLOCK_MINUTES = 240

/** Part of the session a block belongs to */
export type BlockPhase = 'warmup' | 'main' | 'cooldown' | 'break'

export const BLOCK_PHASES: { key: BlockPhase; name: string; color: string }[] = [
  { key: 'warmup', name: 'Aufwärmen', color: '#f59e0b' },
  { key: 'main', name: 'Hauptteil', color: '#10b981' },
  { key: 'cooldown', name: 'Schluss', color: '#3b82f6' },
  { key: 'break', name: 'Pause', color: '#94a3b8' },
]

export function phaseInfo(phase: BlockPhase) {
  return BLOCK_PHASES.find((p) => p.key === phase)!
}

export interface SessionBlock {
  id: string
  /** Library drill this block uses, or null for a free block (e.g. drinks break) */
  drillId: string | null
  /** Drill title at the time it was added (shown if the drill is deleted) or the free block's title */
  title: string
  durationMin: number
  notes: string
  /** Page of the drawing board shown in this block (a reference, no copy); drillId is null then */
  board?: BoardPageRef
  /** Warm-up, main part, cool-down or break (missing = not set) */
  phase?: BlockPhase
}

export interface BoardPageRef {
  notebookId: string
  pageId: string
}

export interface TrainingSession {
  id: string
  title: string
  /** YYYY-MM-DD or empty */
  date: string
  /** HH:MM or empty */
  startTime: string
  /** Training, tactics, match review … (color in the week planner) */
  kind: SessionKind
  team: string
  /** Where the session takes place, e.g. "Platz 2" (missing/empty = not given) */
  place?: string
  goal: string
  notes: string
  blocks: SessionBlock[]
  /** A template ("Vorlage") to make new sessions from: not in the list or the week planner */
  template?: true
  createdAt: number
  updatedAt: number
}

let idCounter = 0

function createId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${idCounter}`
}

export function createSession(now: number, date = ''): TrainingSession {
  return {
    id: createId('session'),
    title: 'Neue Trainingseinheit',
    date,
    startTime: '',
    kind: 'training',
    team: '',
    goal: '',
    notes: '',
    blocks: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function duplicateSession(session: TrainingSession, now: number): TrainingSession {
  return {
    ...session,
    id: createId('session'),
    title: `${session.title} (Kopie)`,
    blocks: session.blocks.map((b) => ({ ...b, id: createId('block') })),
    createdAt: now,
    updatedAt: now,
  }
}

/** A copy of a session on another date (same title, new ids; never a template). */
export function copySessionTo(session: TrainingSession, date: string, now: number): TrainingSession {
  const { template: _template, ...rest } = session
  return { ...rest, id: createId('session'), date, blocks: session.blocks.map((b) => ({ ...b, id: createId('block') })), createdAt: now, updatedAt: now }
}

/** A template made of a session: no date, own name. */
export function templateFromSession(session: TrainingSession, name: string, now: number): TrainingSession {
  return { ...copySessionTo(session, '', now), title: name, template: true }
}

/** A new session from a template on a date (title of the template). */
export function sessionFromTemplate(template: TrainingSession, date: string, now: number): TrainingSession {
  return copySessionTo(template, date, now)
}

export const MAX_REPEATS = 52

/** Dates after `start`, every `everyDays` days up to and including `until` (at most MAX_REPEATS). */
export function repeatDates(start: string, until: string, everyDays: number): string[] {
  const iso = /^\d{4}-\d{2}-\d{2}$/
  if (!iso.test(start) || !iso.test(until) || everyDays < 1) return []
  const result: string[] = []
  const d = new Date(`${start}T12:00:00`)
  for (;;) {
    d.setDate(d.getDate() + everyDays)
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (date > until || result.length >= MAX_REPEATS) return result
    result.push(date)
  }
}

/** Copies of all dated sessions of one week (Monday `from`) on the same weekdays of the week `to`. */
export function copyWeek(sessions: TrainingSession[], from: string, to: string, now: number): TrainingSession[] {
  const shift = Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000)
  const end = new Date(`${from}T12:00:00`)
  end.setDate(end.getDate() + 6)
  const last = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
  return sessions
    .filter((s) => !s.template && s.date >= from && s.date <= last)
    .map((s) => {
      const d = new Date(`${s.date}T12:00:00`)
      d.setDate(d.getDate() + shift)
      return copySessionTo(s, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, now)
    })
}

export function drillBlock(entry: LibraryEntry): SessionBlock {
  return {
    id: createId('block'),
    drillId: entry.id,
    title: entry.drill.title,
    durationMin: entry.drill.info.durationMin ?? DEFAULT_BLOCK_MINUTES,
    notes: '',
  }
}

export const BOARD_BLOCK_MINUTES = 10

/** Block with a page of the drawing board (e.g. a sketch for the team talk). */
export function boardBlock(notebookId: string, pageId: string, title: string): SessionBlock {
  return { id: createId('block'), drillId: null, title, durationMin: BOARD_BLOCK_MINUTES, notes: '', board: { notebookId, pageId } }
}

export function freeBlock(title = 'Trinkpause', durationMin = 5): SessionBlock {
  return { id: createId('block'), drillId: null, title, durationMin, notes: '', phase: 'break' }
}

/** Minutes per phase, in the order of BLOCK_PHASES; blocks without a phase as "ohne Phase" (key null). */
export function phaseMinutes(session: Pick<TrainingSession, 'blocks'>): { key: BlockPhase | null; name: string; color: string; minutes: number }[] {
  const result = BLOCK_PHASES.map((p) => ({ ...p, key: p.key as BlockPhase | null, minutes: 0 }))
  const none = { key: null, name: 'ohne Phase', color: '#475569', minutes: 0 }
  for (const b of session.blocks) {
    const row = b.phase ? result.find((r) => r.key === b.phase)! : none
    row.minutes += b.durationMin
  }
  return [...result, none].filter((r) => r.minutes > 0)
}

export function totalMinutes(session: Pick<TrainingSession, 'blocks'>): number {
  return session.blocks.reduce((sum, b) => sum + b.durationMin, 0)
}

/** Moves the block at `index` one step up (-1) or down (+1). */
export function moveBlock(blocks: SessionBlock[], index: number, direction: -1 | 1): SessionBlock[] {
  const target = index + direction
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) return blocks
  const result = [...blocks]
  ;[result[index], result[target]] = [result[target], result[index]]
  return result
}

export function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_BLOCK_MINUTES
  return Math.min(Math.max(Math.round(minutes), 1), MAX_BLOCK_MINUTES)
}

function parseClock(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function formatClock(totalMin: number): string {
  const wrapped = ((totalMin % 1440) + 1440) % 1440
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

export interface ScheduleRow {
  block: SessionBlock
  /** 1-based position */
  number: number
  /** "18:00–18:15" with a start time, otherwise "0–15 min" */
  time: string
}

/** Time ranges of all blocks, as clock times if the session has a start time. */
export function scheduleRows(session: Pick<TrainingSession, 'blocks' | 'startTime'>): ScheduleRow[] {
  const start = parseClock(session.startTime)
  let offset = 0
  return session.blocks.map((block, i) => {
    const from = offset
    offset += block.durationMin
    const time =
      start === null
        ? `${from}–${offset} min`
        : `${formatClock(start + from)}–${formatClock(start + offset)}`
    return { block, number: i + 1, time }
  })
}

/** Newest date first; sessions without a date after dated ones, then by last change. */
export function sortSessions(sessions: TrainingSession[]): TrainingSession[] {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) {
      if (!a.date) return 1
      if (!b.date) return -1
      return a.date < b.date ? 1 : -1
    }
    return b.updatedAt - a.updatedAt
  })
}

/**
 * The session list from today on: today and later first (the next one at the top), then the
 * past ones (the latest first), then sessions without a date (last changed first).
 */
export function sessionListGroups<T extends Pick<TrainingSession, 'date' | 'updatedAt'>>(sessions: T[], today: string): { upcoming: T[]; past: T[]; undated: T[] } {
  const byChange = (a: T, b: T) => b.updatedAt - a.updatedAt
  return {
    upcoming: sessions.filter((s) => s.date && s.date >= today).sort((a, b) => a.date.localeCompare(b.date) || byChange(a, b)),
    past: sessions.filter((s) => s.date && s.date < today).sort((a, b) => b.date.localeCompare(a.date) || byChange(a, b)),
    undated: sessions.filter((s) => !s.date).sort(byChange),
  }
}

export function formatDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return match ? `${match[3]}.${match[2]}.${match[1]}` : ''
}

/** Text for the overview line of a session: date, start time and team. */
export function sessionMetaLine(session: TrainingSession): string {
  return [
    formatDate(session.date),
    session.startTime ? `Beginn ${session.startTime} Uhr` : '',
    session.team,
    session.place?.trim() ?? '',
  ]
    .filter(Boolean)
    .join(' · ')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseBlock(value: unknown): SessionBlock | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !(value.drillId === null || typeof value.drillId === 'string') ||
    typeof value.title !== 'string' ||
    !isNonNegativeNumber(value.durationMin) ||
    typeof value.notes !== 'string'
  ) {
    return null
  }
  return {
    id: value.id,
    drillId: value.drillId,
    title: value.title,
    durationMin: clampMinutes(value.durationMin),
    notes: value.notes,
    ...(value.drillId === null && isRecord(value.board) && typeof value.board.notebookId === 'string' && typeof value.board.pageId === 'string'
      ? { board: { notebookId: value.board.notebookId, pageId: value.board.pageId } }
      : {}),
    ...(BLOCK_PHASES.some((p) => p.key === value.phase) ? { phase: value.phase as BlockPhase } : {}),
  }
}

/** Validates a session from a backup; returns null if it is broken. */
export function sessionFromData(value: unknown): TrainingSession | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.date !== 'string' ||
    typeof value.startTime !== 'string' ||
    typeof value.team !== 'string' ||
    typeof value.goal !== 'string' ||
    typeof value.notes !== 'string' ||
    !Array.isArray(value.blocks) ||
    !isNonNegativeNumber(value.createdAt) ||
    !isNonNegativeNumber(value.updatedAt) ||
    // The kind was added with the week planner; older sessions are trainings.
    !(value.kind === undefined || SESSION_KINDS.some((k) => k.key === value.kind))
  ) {
    return null
  }
  const blocks = value.blocks.map(parseBlock)
  if (blocks.some((b) => b === null)) return null
  return {
    id: value.id,
    title: value.title,
    date: value.date,
    startTime: value.startTime,
    kind: (value.kind as SessionKind | undefined) ?? 'training',
    team: value.team,
    ...(typeof value.place === 'string' && value.place.trim() ? { place: value.place.slice(0, MAX_PLACE) } : {}),
    goal: value.goal,
    notes: value.notes,
    blocks: blocks as SessionBlock[],
    ...(value.template === true ? { template: true as const } : {}),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}
