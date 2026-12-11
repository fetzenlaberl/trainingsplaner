// Running a session on the pitch: which block is on, how long it has been running and how much
// of its planned time is left. Times are stored as timestamps, so the clock survives a reload.

import type { SessionBlock } from './session'

export interface LiveRun {
  sessionId: string
  /** Block shown now */
  index: number
  /** Time spent in each block so far (ms), without the running stretch */
  spentMs: number[]
  /** Minutes added with "+1 min" per block */
  extraMin: number[]
  /** When the running stretch started (ms); null = paused */
  since: number | null
  /** The whole session is over (summary shown) */
  finished?: true
}

const MINUTE = 60_000

export function startRun(sessionId: string, blockCount: number, now: number): LiveRun {
  return { sessionId, index: 0, spentMs: Array(blockCount).fill(0), extraMin: Array(blockCount).fill(0), since: now }
}

/** Time spent in the current block, including the running stretch. */
export function blockElapsed(run: LiveRun, now: number): number {
  return (run.spentMs[run.index] ?? 0) + (run.since === null ? 0 : Math.max(0, now - run.since))
}

/** Planned length of a block in ms, with the added minutes. */
export function blockPlanned(run: LiveRun, blocks: Pick<SessionBlock, 'durationMin'>[], index = run.index): number {
  return (Math.max(0, blocks[index]?.durationMin ?? 0) + (run.extraMin[index] ?? 0)) * MINUTE
}

/** Time left in the current block (negative = overtime). */
export function remainingMs(run: LiveRun, blocks: Pick<SessionBlock, 'durationMin'>[], now: number): number {
  return blockPlanned(run, blocks) - blockElapsed(run, now)
}

/** Books the running stretch into the current block. */
function banked(run: LiveRun, now: number): number[] {
  const spentMs = [...run.spentMs]
  spentMs[run.index] = blockElapsed(run, now)
  return spentMs
}

export function pauseRun(run: LiveRun, now: number): LiveRun {
  return run.since === null ? run : { ...run, spentMs: banked(run, now), since: null }
}

export function resumeRun(run: LiveRun, now: number): LiveRun {
  return run.since === null && !run.finished ? { ...run, since: now } : run
}

/** Switches to another block; a running clock keeps running there. */
export function goToBlock(run: LiveRun, index: number, now: number): LiveRun {
  if (index < 0 || index >= run.spentMs.length || index === run.index) return run
  return { ...run, spentMs: banked(run, now), index, since: run.since === null ? null : now }
}

export function addMinute(run: LiveRun, minutes = 1): LiveRun {
  const extraMin = [...run.extraMin]
  extraMin[run.index] = (extraMin[run.index] ?? 0) + minutes
  return { ...run, extraMin }
}

/** Ends the session: the clock stops, the summary can be shown. */
export function finishRun(run: LiveRun, now: number): LiveRun {
  return { ...run, spentMs: banked(run, now), since: null, finished: true }
}

/** "4:05" counting down, "+0:30" in overtime. */
export function countdownText(ms: number): string {
  const over = ms < 0
  const total = over ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000)
  const text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
  return over && total > 0 ? `+${text}` : text
}

/** A stored run, if it fits the session's blocks (else null). */
export function runFromData(value: unknown, sessionId: string, blockCount: number): LiveRun | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const numbers = (a: unknown) => Array.isArray(a) && a.length === blockCount && a.every((n) => typeof n === 'number' && Number.isFinite(n))
  if (v.sessionId !== sessionId || !numbers(v.spentMs) || !numbers(v.extraMin)) return null
  if (typeof v.index !== 'number' || v.index < 0 || v.index >= blockCount || !Number.isInteger(v.index)) return null
  if (v.since !== null && typeof v.since !== 'number') return null
  return {
    sessionId,
    index: v.index,
    spentMs: v.spentMs as number[],
    extraMin: v.extraMin as number[],
    since: v.since as number | null,
    ...(v.finished === true ? { finished: true as const } : {}),
  }
}

/** Back to the clock after "Beenden" (paused, same times). */
export function reopenRun(run: LiveRun): LiveRun {
  const { finished: _done, ...rest } = run
  return { ...rest, since: null }
}

export interface SummaryRow {
  title: string
  plannedMin: number
  /** Rounded to whole minutes; null = block never opened */
  actualMin: number | null
}

export interface RunSummary {
  rows: SummaryRow[]
  plannedMin: number
  /** Whole session, rounded to whole minutes */
  actualMin: number
}

/** Planned and actual minutes per block and for the whole session. */
export function runSummary(run: LiveRun, blocks: Pick<SessionBlock, 'title' | 'durationMin'>[]): RunSummary {
  const rows = blocks.map((b, i) => {
    const spent = run.spentMs[i] ?? 0
    return { title: b.title.trim() || 'Block', plannedMin: Math.max(0, b.durationMin), actualMin: spent > 0 || i === run.index ? Math.round(spent / MINUTE) : null }
  })
  return {
    rows,
    plannedMin: rows.reduce((sum, r) => sum + r.plannedMin, 0),
    actualMin: Math.round(run.spentMs.reduce((sum, ms) => sum + ms, 0) / MINUTE),
  }
}
