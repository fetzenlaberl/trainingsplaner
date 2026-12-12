// The substitution plan during the live match: which planned change is next, when it is due,
// and turning it into substitution events with the minute of the clock.

import type { Match, MatchPlayer } from './match'
import { addLiveEvent, firstHalfLength, halfElapsed, livePhase, pitchLineup } from './liveMatch'
import { rotationChanges, type RotationChange } from './rotation'

/** Minutes of match time played (with fractions); stoppage time stays at the end of the half. */
export function playedMinutes(match: Pick<Match, 'live' | 'durationMin'>, now: number): number {
  const phase = livePhase(match)
  const first = firstHalfLength(match)
  const elapsed = halfElapsed(match, now) / 60_000
  if (phase === 'before') return 0
  if (phase === 'first') return Math.min(elapsed, first)
  if (phase === 'halftime') return first
  if (phase === 'second') return first + elapsed
  return Number.POSITIVE_INFINITY
}

export interface NextChange {
  change: RotationChange
  /** Planned at half-time (done during the break) */
  atHalfTime: boolean
  /** Minutes until it is due (0 or less = now) */
  inMinutes: number
  /** What actually has to change from the pitch as it is now */
  on: MatchPlayer[]
  off: MatchPlayer[]
}

/** The next planned change that was neither done nor skipped (null without a plan or when all are handled). */
export function nextChange(match: Match, now: number, snoozedUntil: Record<number, number> = {}): NextChange | null {
  const rotation = match.rotation
  if (!rotation) return null
  const handled = new Set(rotation.handled ?? [])
  const change = rotationChanges(rotation).find((c) => !handled.has(c.minute))
  if (!change) return null
  const first = firstHalfLength(match)
  const atHalfTime = change.minute === first
  const phase = livePhase(match)
  const played = playedMinutes(match, now)
  const snoozed = snoozedUntil[change.minute]
  const breakOrLater = phase === 'halftime' || phase === 'second' || phase === 'ended'
  // A change planned for half-time is due in the break, not in the stoppage time of the first half.
  const inMinutes =
    snoozed !== undefined ? snoozed - played : atHalfTime ? (breakOrLater ? 0 : Math.max(0.01, first - played)) : change.minute - played
  // The players to swap follow the pitch as it is (manual changes and sendings-off count).
  const period = rotation.periods.find((p) => p.start === change.minute)
  const lineup = pitchLineup(match)
  const sentOff = new Set(lineup.sentOff.map((p) => p.playerId))
  const target = new Set((period?.ids ?? []).filter((id) => !sentOff.has(id)))
  const onPitch = new Set(lineup.onPitch.map((p) => p.playerId))
  return {
    change,
    atHalfTime,
    inMinutes,
    on: match.players.filter((p) => target.has(p.playerId) && !onPitch.has(p.playerId)),
    off: lineup.onPitch.filter((p) => !target.has(p.playerId)),
  }
}

/** Substitution events for the next change at the minute of the clock, and the change marked as done. */
export function doChange(match: Match, next: NextChange, minute: string): Partial<Match> {
  let state: Pick<Match, 'events' | 'goalsFor' | 'goalsAgainst'> = match
  const pairs = Math.max(next.on.length, next.off.length)
  for (let i = 0; i < pairs; i++) {
    const { change } = addLiveEvent(state, 'sub', minute, next.off[i]?.playerId ?? null, next.on[i]?.playerId ?? null)
    state = { ...state, ...change }
  }
  return { events: state.events, ...markHandled(match, next.change.minute) }
}

/** Marks a planned change as handled without doing it ("Überspringen"). */
export function markHandled(match: Match, minute: number): Partial<Match> {
  if (!match.rotation) return {}
  const handled = [...new Set([...(match.rotation.handled ?? []), minute])]
  return { rotation: { ...match.rotation, handled } }
}

/** "in 3 Min.", "in 1 Min.", "jetzt" */
export function dueText(next: NextChange): string {
  if (next.inMinutes <= 0) return 'jetzt'
  if (next.atHalfTime) return 'zur Halbzeit'
  const m = Math.ceil(next.inMinutes)
  return `in ${m} Min.`
}
