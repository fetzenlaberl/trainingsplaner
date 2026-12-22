// Live tagging data stored with a match report: tagged actions, the tagging mode and, only
// when scouting an opponent, the opponent's players (number and optional name, nothing else).
// Broken entries are left out one by one when loading (like liveFromData).

import { PLAY_ACTIONS, tagAction, tagResult, type TagActionId } from './tagActions'

export type TagSide = 'own' | 'opponent'
/** 1, 2 = halves; 3, 4 = extra time (not used by the live clock yet) */
export type TagHalf = 1 | 2 | 3 | 4
/** team = own match (opponent only as a team), scouting = opponent's players one by one */
export type TagMode = 'team' | 'scouting'
export type TagDirection = 'right' | 'left'

/** Where in the goal a shot went, seen from the shooter: t/m/b = top/middle/bottom, l/m/r = left/middle/right. */
export const GOAL_ZONES = ['tl', 'tm', 'tr', 'ml', 'mm', 'mr', 'bl', 'bm', 'br'] as const
export type GoalZone = (typeof GOAL_ZONES)[number]

export interface OpponentPlayer {
  id: string
  /** Shirt number (required) */
  number: string
  name?: string
}

export interface MatchTag {
  id: string
  side: TagSide
  /** own: player of match.players; opponent: id of match.opponentPlayers (scouting only), otherwise null */
  playerId: string | null
  action: TagActionId
  /** Id of one of the action's results */
  result: string
  half: TagHalf
  /** Like MatchEvent.minute, e.g. "45+2" */
  minute: string
  /** Milliseconds since the kick-off of the half (only when the clock was running) */
  ms?: number
  /** Metres on a 105 × 68 m pitch, own team attacking to the right (from phase Z2 on) */
  x?: number
  y?: number
  /** How a set piece was taken (id of one of the action's variants) */
  variant?: string
  /** Play of the set-piece library this set piece was meant to be (library entry id and its title at that time) */
  playId?: string
  playTitle?: string
  /** Part of the goal the shot went to (only shots on target and goals) */
  goalZone?: GoalZone
  /** Where the assist came from, like x/y (only own goals) */
  assistX?: number
  assistY?: number
  /** Up to MAX_TAG_NOTE characters */
  note?: string
  /** Goal event created together with this tag */
  eventId?: string
  createdAt: number
}

export const PITCH_LENGTH = 105
export const PITCH_WIDTH = 68
export const MAX_TAG_NOTE = 200
export const MAX_PLAY_ID = 80
export const MAX_PLAY_TITLE = 120
export const MAX_TAGS = 5000
export const MAX_OPPONENT_PLAYERS = 40
export const MAX_OPPONENT_NUMBER = 4
export const MAX_OPPONENT_NAME = 60

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const inRange = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max

/** One tag, or null if broken. Player references are checked by tagsFromData. */
export function tagFromData(value: unknown): MatchTag | null {
  if (!isRecord(value)) return null
  const action = typeof value.action === 'string' ? tagAction(value.action) : undefined
  if (
    typeof value.id !== 'string' ||
    (value.side !== 'own' && value.side !== 'opponent') ||
    !(value.playerId === null || typeof value.playerId === 'string') ||
    !action ||
    typeof value.result !== 'string' ||
    !tagResult(action, value.result) ||
    ![1, 2, 3, 4].includes(value.half as number) ||
    typeof value.minute !== 'string' ||
    value.minute.length > 10 ||
    typeof value.createdAt !== 'number' ||
    (action.teamOnly && value.playerId !== null)
  ) {
    return null
  }
  const place = inRange(value.x, PITCH_LENGTH) && inRange(value.y, PITCH_WIDTH)
  const variant = typeof value.variant === 'string' && action.variants?.some((v) => v.id === value.variant) ? value.variant : undefined
  const play = PLAY_ACTIONS.includes(action.id) && typeof value.playId === 'string' && value.playId.length > 0 && value.playId.length <= MAX_PLAY_ID
  const playTitle = play && typeof value.playTitle === 'string' ? value.playTitle.trim().slice(0, MAX_PLAY_TITLE) : ''
  const shotOnTarget = action.id === 'shot' && (value.result === 'goal' || value.result === 'onTarget')
  const goalZone = shotOnTarget && (GOAL_ZONES as readonly unknown[]).includes(value.goalZone) ? (value.goalZone as GoalZone) : undefined
  const assistPlace = action.id === 'shot' && value.result === 'goal' && value.side === 'own' && inRange(value.assistX, PITCH_LENGTH) && inRange(value.assistY, PITCH_WIDTH)
  const note = typeof value.note === 'string' ? value.note.trim().slice(0, MAX_TAG_NOTE) : ''
  return {
    id: value.id,
    side: value.side,
    playerId: value.playerId,
    action: action.id,
    result: value.result,
    half: value.half as TagHalf,
    minute: value.minute,
    ...(inRange(value.ms, Number.MAX_SAFE_INTEGER) ? { ms: Math.round(value.ms) } : {}),
    ...(place ? { x: value.x as number, y: value.y as number } : {}),
    ...(variant ? { variant } : {}),
    ...(play ? { playId: value.playId as string, ...(playTitle ? { playTitle } : {}) } : {}),
    ...(goalZone ? { goalZone } : {}),
    ...(assistPlace ? { assistX: value.assistX as number, assistY: value.assistY as number } : {}),
    ...(note ? { note } : {}),
    ...(typeof value.eventId === 'string' && value.eventId ? { eventId: value.eventId } : {}),
    createdAt: value.createdAt,
  }
}

/**
 * Valid tags whose player exists: own players from the line-up, opponent players from the
 * opponent list. Missing or broken list = none.
 */
export function tagsFromData(value: unknown, ownIds: ReadonlySet<string>, opponentIds: ReadonlySet<string>): MatchTag[] {
  if (!Array.isArray(value)) return []
  const result: MatchTag[] = []
  for (const item of value.slice(0, MAX_TAGS)) {
    const tag = tagFromData(item)
    if (!tag) continue
    if (tag.playerId !== null && !(tag.side === 'own' ? ownIds : opponentIds).has(tag.playerId)) continue
    result.push(tag)
  }
  return result
}

/** Opponent players with a number; broken entries and duplicate ids are left out. */
export function opponentPlayersFromData(value: unknown): OpponentPlayer[] {
  if (!Array.isArray(value)) return []
  const result: OpponentPlayer[] = []
  const ids = new Set<string>()
  for (const p of value) {
    if (!isRecord(p) || typeof p.id !== 'string' || ids.has(p.id) || typeof p.number !== 'string') continue
    const number = p.number.trim().slice(0, MAX_OPPONENT_NUMBER)
    if (!number) continue
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, MAX_OPPONENT_NAME) : ''
    ids.add(p.id)
    result.push({ id: p.id, number, ...(name ? { name } : {}) })
    if (result.length >= MAX_OPPONENT_PLAYERS) break
  }
  return result
}

export function tagModeFromData(value: unknown): TagMode | undefined {
  return value === 'team' || value === 'scouting' ? value : undefined
}

export function tagDirectionFromData(value: unknown): TagDirection | undefined {
  return value === 'right' || value === 'left' ? value : undefined
}
