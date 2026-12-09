// Live match at the touchline: a match clock that keeps running while the phone is locked
// (only the kick-off time of the running half is stored), the minute for new events,
// who is on the pitch, and adding or taking back events during the match.

import { createEvent, matchScore, sortedEvents, type Match, type MatchEvent, type MatchEventKind, type MatchPlayer } from './match'
import { matchLength } from './matchStats'

export type LivePhase = 'first' | 'halftime' | 'second' | 'ended'

export interface LiveClock {
  phase: LivePhase
  /** When the running half started (ms since 1970); null at half-time and after the final whistle */
  kickoffAt: number | null
}

const PHASES: LivePhase[] = ['first', 'halftime', 'second', 'ended']

export const LIVE_PHASE_LABELS: Record<LivePhase | 'before', string> = {
  before: 'Vor dem Anpfiff',
  first: '1. Halbzeit',
  halftime: 'Halbzeit',
  second: '2. Halbzeit',
  ended: 'Abgepfiffen',
}

/** Reads a stored clock; anything broken counts as "no live clock". */
export function liveFromData(value: unknown): LiveClock | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const v = value as Record<string, unknown>
  if (!PHASES.includes(v.phase as LivePhase)) return undefined
  const phase = v.phase as LivePhase
  const running = phase === 'first' || phase === 'second'
  if (running) {
    return typeof v.kickoffAt === 'number' && Number.isFinite(v.kickoffAt) ? { phase, kickoffAt: v.kickoffAt } : undefined
  }
  return { phase, kickoffAt: null }
}

export function livePhase(match: Pick<Match, 'live'>): LivePhase | 'before' {
  return match.live?.phase ?? 'before'
}

/** Whole minutes of the first half (an odd match length gives the first half the extra minute). */
export function firstHalfLength(match: Pick<Match, 'durationMin'>): number {
  return Math.ceil(matchLength(match) / 2)
}

/** Milliseconds played in the running half (0 when the clock does not run). */
export function halfElapsed(match: Pick<Match, 'live'>, now: number): number {
  const live = match.live
  if (!live || live.kickoffAt === null) return 0
  return Math.max(0, now - live.kickoffAt)
}

/**
 * Minute for an event now, the usual way: 0:30 played = 1st minute; past the end of a half
 * as stoppage time, e.g. "45+2". Half-time = end of the first half, after the final whistle
 * = end of the match, before the kick-off = unknown ("").
 */
export function liveMinute(match: Pick<Match, 'live' | 'durationMin'>, now: number): string {
  const phase = livePhase(match)
  const first = firstHalfLength(match)
  const length = matchLength(match)
  if (phase === 'before') return ''
  if (phase === 'halftime') return String(first)
  if (phase === 'ended') return String(length)
  const base = phase === 'first' ? 0 : first
  const end = phase === 'first' ? first : length - first
  const played = Math.floor(halfElapsed(match, now) / 60_000) + 1
  if (played <= end) return String(base + played)
  return `${base + end}+${played - end}`
}

/** Running clock as the match time, e.g. "23:14" or "47:05" in the second half; stoppage shown after the half's end. */
export function clockText(match: Pick<Match, 'live' | 'durationMin'>, now: number): string {
  const phase = livePhase(match)
  const first = firstHalfLength(match)
  const seconds =
    phase === 'before'
      ? 0
      : phase === 'halftime'
        ? first * 60
        : phase === 'ended'
          ? matchLength(match) * 60
          : (phase === 'second' ? first * 60 : 0) + Math.floor(halfElapsed(match, now) / 1000)
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Next step of the clock: kick-off → half-time → second half → final whistle. */
export function nextPhase(match: Pick<Match, 'live' | 'halfFor' | 'halfAgainst' | 'goalsFor' | 'goalsAgainst' | 'events'>, now: number): Partial<Match> {
  const phase = livePhase(match)
  switch (phase) {
    case 'before':
      return { live: { phase: 'first', kickoffAt: now } }
    case 'first': {
      // The half-time score is filled in unless it was entered by hand.
      const score = matchScore(match)
      return {
        live: { phase: 'halftime', kickoffAt: null },
        ...(match.halfFor === null && match.halfAgainst === null ? { halfFor: score.for, halfAgainst: score.against } : {}),
      }
    }
    case 'halftime':
      return { live: { phase: 'second', kickoffAt: now } }
    default:
      return { live: { phase: 'ended', kickoffAt: null } }
  }
}

/** Moves the running clock by whole minutes (e.g. +1 when the clock was started late). */
export function shiftClock(match: Pick<Match, 'live'>, minutes: number, now: number): Partial<Match> {
  const live = match.live
  if (!live || live.kickoffAt === null) return {}
  // Never into the future: at least 0:00 played.
  return { live: { ...live, kickoffAt: Math.min(now, live.kickoffAt - minutes * 60_000) } }
}

export interface PitchLineup {
  /** On the pitch now, in squad order */
  onPitch: MatchPlayer[]
  /** Can come on: bench players and players substituted off (rolling substitutions in youth football) */
  bench: MatchPlayer[]
  /** Sent off (red or yellow-red) */
  sentOff: MatchPlayer[]
}

/** Who is on the pitch after all events so far: starters, changed by substitutions and sendings-off. */
export function pitchLineup(match: Pick<Match, 'players' | 'events'>): PitchLineup {
  const on = new Set(match.players.filter((p) => p.role === 'starter').map((p) => p.playerId))
  const off = new Set<string>()
  for (const event of sortedEvents(match.events)) {
    if (event.kind === 'sub') {
      if (event.playerId) on.delete(event.playerId)
      if (event.otherId) on.add(event.otherId)
    } else if ((event.kind === 'red' || event.kind === 'yellowRed') && event.playerId) {
      on.delete(event.playerId)
      off.add(event.playerId)
    }
  }
  return {
    onPitch: match.players.filter((p) => on.has(p.playerId)),
    bench: match.players.filter((p) => !on.has(p.playerId) && !off.has(p.playerId)),
    sentOff: match.players.filter((p) => off.has(p.playerId)),
  }
}

const GOAL_KINDS: MatchEventKind[] = ['goal', 'opponentGoal', 'ownGoal']

/** Score change of one event: [for, against]. */
function goalDelta(kind: MatchEventKind): [number, number] {
  if (kind === 'goal') return [1, 0]
  if (kind === 'opponentGoal' || kind === 'ownGoal') return [0, 1]
  return [0, 0]
}

/** A final score entered by hand moves with live goals; a counted score follows the events anyway. */
function adjustScore(match: Pick<Match, 'goalsFor' | 'goalsAgainst'>, kind: MatchEventKind, sign: 1 | -1): Partial<Match> {
  if (!GOAL_KINDS.includes(kind)) return {}
  const [f, a] = goalDelta(kind)
  const change: Partial<Match> = {}
  if (match.goalsFor !== null && f) change.goalsFor = Math.max(0, match.goalsFor + sign * f)
  if (match.goalsAgainst !== null && a) change.goalsAgainst = Math.max(0, match.goalsAgainst + sign * a)
  return change
}

/**
 * Adds an event at the given minute. A second yellow card for the same player becomes yellow-red.
 * Returns the change for the match and the event that was added.
 */
export function addLiveEvent(
  match: Pick<Match, 'events' | 'goalsFor' | 'goalsAgainst'>,
  kind: MatchEventKind,
  minute: string,
  playerId: string | null,
  otherId: string | null = null,
): { change: Partial<Match>; event: MatchEvent } {
  let finalKind = kind
  if (kind === 'yellow' && playerId && match.events.some((e) => e.kind === 'yellow' && e.playerId === playerId)) {
    finalKind = 'yellowRed'
  }
  const event: MatchEvent = { ...createEvent(finalKind, minute), playerId, otherId }
  return { change: { events: [...match.events, event], ...adjustScore(match, finalKind, 1) }, event }
}

/** Takes an event back (e.g. tapped by mistake). */
export function removeLiveEvent(match: Pick<Match, 'events' | 'goalsFor' | 'goalsAgainst'>, id: string): Partial<Match> {
  const event = match.events.find((e) => e.id === id)
  if (!event) return {}
  return { events: match.events.filter((e) => e.id !== id), ...adjustScore(match, event.kind, -1) }
}
