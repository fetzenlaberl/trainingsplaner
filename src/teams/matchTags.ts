// Live tagging: time stamp from the live clock, adding/changing/removing tags, the link
// between a "shot → goal" tag and its goal event, and counters per player.

import { createId, matchPlayerLabel, type Match } from './match'
import { addLiveEvent, halfElapsed, liveMinute, livePhase, removeLiveEvent } from './liveMatch'
import { MAX_OPPONENT_NAME, MAX_OPPONENT_NUMBER, MAX_OPPONENT_PLAYERS, type MatchTag, type OpponentPlayer, type TagHalf, type TagSide } from './matchTagData'
import { canHaveGoalZone } from './tagGoal'
import { GOAL_ACTIONS, GOAL_RESULT, tagAction, tagLabel, type TagActionId } from './tagActions'

type ClockMatch = Pick<Match, 'live' | 'durationMin'>

export interface TagStamp {
  minute: string
  half: TagHalf
  ms?: number
}

/** Tagging starts with the kick-off; at half-time and after the final whistle it still works. */
export function canTag(match: Pick<Match, 'live'>): boolean {
  return livePhase(match) !== 'before'
}

/**
 * Minute and half for a tag now, from the live clock (taken when the action is tapped).
 * Half-time counts to the first half, after the final whistle to the second; null before the kick-off.
 */
export function tagStamp(match: ClockMatch, now: number): TagStamp | null {
  const phase = livePhase(match)
  if (phase === 'before') return null
  const half: TagHalf = phase === 'first' || phase === 'halftime' ? 1 : 2
  const running = phase === 'first' || phase === 'second'
  return { minute: liveMinute(match, now), half, ...(running ? { ms: halfElapsed(match, now) } : {}) }
}

export function createTag(stamp: TagStamp, side: TagSide, playerId: string | null, action: TagActionId, result: string, now: number): MatchTag {
  return { id: createId('tag'), side, playerId, action, result, ...stamp, createdAt: now }
}

export function isGoalTag(tag: Pick<MatchTag, 'action' | 'result'>): boolean {
  return GOAL_ACTIONS.includes(tag.action) && tag.result === GOAL_RESULT
}

export function addTag(match: Pick<Match, 'tags'>, tag: MatchTag): Partial<Match> {
  return { tags: [...(match.tags ?? []), tag] }
}

/**
 * A shot that is a goal: adds the goal (own: scorer = tagged player, with assist; opponent:
 * goal against) and the tag linked to it, in one change.
 */
export function addGoalTag(
  match: Pick<Match, 'tags' | 'events' | 'goalsFor' | 'goalsAgainst'>,
  tag: MatchTag,
  assistId: string | null,
): Partial<Match> {
  const own = tag.side === 'own'
  const { change, event } = addLiveEvent(match, own ? 'goal' : 'opponentGoal', tag.minute, own ? tag.playerId : null, own ? assistId : null)
  return { ...change, tags: [...(match.tags ?? []), { ...tag, eventId: event.id }] }
}

export function updateTag(match: Pick<Match, 'tags'>, id: string, change: Partial<Pick<MatchTag, 'side' | 'playerId' | 'result' | 'note'>>): Partial<Match> {
  return {
    tags: (match.tags ?? []).map((t) => {
      if (t.id !== id) return t
      const next = { ...t, ...change }
      if (!next.note) delete next.note
      if (next.goalZone && !canHaveGoalZone(next)) delete next.goalZone
      return next
    }),
  }
}

/** The goal event a tag created, if it still exists. */
export function linkedEvent(match: Pick<Match, 'events'>, tag: MatchTag) {
  return tag.eventId ? match.events.find((e) => e.id === tag.eventId) : undefined
}

/** Removes a tag; with `withGoal` also the goal it created (the score follows). */
export function removeTag(match: Pick<Match, 'tags' | 'events' | 'goalsFor' | 'goalsAgainst'>, id: string, withGoal: boolean): Partial<Match> {
  const tag = (match.tags ?? []).find((t) => t.id === id)
  if (!tag) return {}
  const tags = (match.tags ?? []).filter((t) => t.id !== id)
  if (withGoal && tag.eventId) return { ...removeLiveEvent(match, tag.eventId), tags }
  return { tags }
}

/** Tags linked to an event (normally one). */
export function tagsOfEvent(match: Pick<Match, 'tags'>, eventId: string): MatchTag[] {
  return (match.tags ?? []).filter((t) => t.eventId === eventId)
}

/** Takes an event back; its linked tags are removed too (`withTags`) or lose the link. */
export function removeEventAndTags(
  match: Pick<Match, 'tags' | 'events' | 'goalsFor' | 'goalsAgainst'>,
  eventId: string,
  withTags: boolean,
): Partial<Match> {
  const change = removeLiveEvent(match, eventId)
  if (!match.tags?.some((t) => t.eventId === eventId)) return change
  const tags = withTags
    ? match.tags.filter((t) => t.eventId !== eventId)
    : match.tags.map((t) => {
        if (t.eventId !== eventId) return t
        const next = { ...t }
        delete next.eventId
        return next
      })
  return { ...change, tags }
}

/** Key of a tile: a player id, or the opponent as a team. */
export const OPPONENT_TEAM = 'opponent-team'

/** Number of tags per tile key (players and OPPONENT_TEAM). */
export function tagCounts(tags: MatchTag[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of tags) {
    const key = t.playerId ?? (t.side === 'opponent' ? OPPONENT_TEAM : null)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** Only possible while no single opponent player was tagged. */
export function canChangeMode(match: Pick<Match, 'tags'>): boolean {
  return !(match.tags ?? []).some((t) => t.side === 'opponent' && t.playerId !== null)
}

export function opponentPlayerLabel(player: OpponentPlayer | undefined): string {
  if (!player) return 'Gegner'
  return `Gegner ${[player.number, player.name].filter(Boolean).join(' ')}`
}

/** Who a tag is about: "10 Max", "Wir", "Gegner" or "Gegner 9 Name". */
export function tagWho(match: Pick<Match, 'players' | 'opponentPlayers'>, tag: Pick<MatchTag, 'side' | 'playerId'>): string {
  if (tag.side === 'own') return tag.playerId ? matchPlayerLabel(match.players.find((p) => p.playerId === tag.playerId)) : 'Wir'
  if (!tag.playerId) return 'Gegner'
  return opponentPlayerLabel(match.opponentPlayers?.find((p) => p.id === tag.playerId))
}

/** "10 Max · Pass +" */
export function tagText(match: Pick<Match, 'players' | 'opponentPlayers'>, tag: MatchTag): string {
  return `${tagWho(match, tag)} · ${tagLabel(tag.action, tag.result, tag.variant)}`
}

/** Short text for the toast: "✓ 10 Pass +" (number instead of the full name). */
export function tagToastText(match: Pick<Match, 'players' | 'opponentPlayers'>, tag: MatchTag): string {
  let who: string
  if (tag.side === 'own') who = tag.playerId ? match.players.find((p) => p.playerId === tag.playerId)?.number || tagWho(match, tag) : 'Wir'
  else who = tag.playerId ? `Gegner ${match.opponentPlayers?.find((p) => p.id === tag.playerId)?.number ?? ''}`.trim() : 'Gegner'
  return `✓ ${who} ${tagLabel(tag.action, tag.result, tag.variant)}`
}

/** Newest first (by creation). */
export function recentTags(tags: MatchTag[]): MatchTag[] {
  return [...tags].sort((a, b) => b.createdAt - a.createdAt)
}

/** True for actions that are tagged for a whole team only. */
export function isTeamAction(action: TagActionId): boolean {
  return tagAction(action)?.teamOnly ?? false
}

/** New opponent player (number trimmed; empty name left out). */
export function createOpponent(number: string, name = ''): OpponentPlayer {
  const n = name.trim().slice(0, MAX_OPPONENT_NAME)
  return { id: createId('opp'), number: number.trim().slice(0, MAX_OPPONENT_NUMBER), ...(n ? { name: n } : {}) }
}

/**
 * Adds imported players (number and name only) to the list: rows without a number and numbers
 * already in the list are skipped. Returns the new list and how many were added.
 */
export function importOpponents(existing: OpponentPlayer[], incoming: { number: string; name: string }[]): { players: OpponentPlayer[]; added: number } {
  const numbers = new Set(existing.map((p) => p.number))
  const players = [...existing]
  for (const p of incoming) {
    const number = p.number.trim().slice(0, MAX_OPPONENT_NUMBER)
    if (!number || numbers.has(number) || players.length >= MAX_OPPONENT_PLAYERS) continue
    numbers.add(number)
    players.push(createOpponent(number, p.name))
  }
  return { players, added: players.length - existing.length }
}

/** Opponent players sorted by shirt number (numbers first, then the rest by text). */
export function sortedOpponents(players: OpponentPlayer[]): OpponentPlayer[] {
  const n = (p: OpponentPlayer) => {
    const v = Number.parseInt(p.number, 10)
    return Number.isNaN(v) ? Number.POSITIVE_INFINITY : v
  }
  return [...players].sort((a, b) => n(a) - n(b) || a.number.localeCompare(b.number, 'de'))
}

/** Sets (point) or removes (null) the place of a tag, in stored metres. */
export function setTagPlace(match: Pick<Match, 'tags'>, id: string, point: { x: number; y: number } | null): Partial<Match> {
  return {
    tags: (match.tags ?? []).map((t) => {
      if (t.id !== id) return t
      const next = { ...t }
      delete next.x
      delete next.y
      return point ? { ...next, x: point.x, y: point.y } : next
    }),
  }
}
