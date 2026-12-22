// Details of a shot on target or a goal: the part of the goal it went to and, for an own
// goal, where the assist came from. Both are optional and never guessed.

import type { Match } from './match'
import { GOAL_ZONES, type GoalZone, type MatchTag } from './matchTagData'
import { GOAL_RESULT } from './tagActions'

export const GOAL_ZONE_LABELS: Record<GoalZone, string> = {
  tl: 'oben links',
  tm: 'oben Mitte',
  tr: 'oben rechts',
  ml: 'Mitte links',
  mm: 'Mitte',
  mr: 'Mitte rechts',
  bl: 'unten links',
  bm: 'unten Mitte',
  br: 'unten rechts',
}

/** Zones are asked for shots that are a goal or on target. */
export function canHaveGoalZone(tag: Pick<MatchTag, 'action' | 'result'>): boolean {
  return tag.action === 'shot' && (tag.result === GOAL_RESULT || tag.result === 'onTarget')
}

/** The assist place belongs to own goals only. */
export function canHaveAssistPlace(tag: Pick<MatchTag, 'action' | 'result' | 'side'>): boolean {
  return tag.action === 'shot' && tag.result === GOAL_RESULT && tag.side === 'own'
}

export function goalZoneText(tag: Pick<MatchTag, 'goalZone'>): string {
  return tag.goalZone ? `Tor ${GOAL_ZONE_LABELS[tag.goalZone]}` : ''
}

export function hasAssistPlace(tag: Pick<MatchTag, 'assistX' | 'assistY'>): tag is { assistX: number; assistY: number } {
  return typeof tag.assistX === 'number' && typeof tag.assistY === 'number'
}

/** Sets or removes (null) the goal zone of a tag. */
export function setGoalZone(match: Pick<Match, 'tags'>, id: string, zone: GoalZone | null): Partial<Match> {
  return {
    tags: (match.tags ?? []).map((t) => {
      if (t.id !== id || !canHaveGoalZone(t)) return t
      const next = { ...t }
      delete next.goalZone
      return zone ? { ...next, goalZone: zone } : next
    }),
  }
}

/** Counts of shots on target and goals per zone; shots without a zone are counted apart. */
export function goalZoneCounts(tags: MatchTag[]): { zones: Record<GoalZone, { shots: number; goals: number }>; unknown: number } {
  const zones = Object.fromEntries(GOAL_ZONES.map((z) => [z, { shots: 0, goals: 0 }])) as Record<GoalZone, { shots: number; goals: number }>
  let unknown = 0
  for (const t of tags) {
    if (!canHaveGoalZone(t)) continue
    if (!t.goalZone) {
      unknown++
      continue
    }
    zones[t.goalZone].shots++
    if (t.result === GOAL_RESULT) zones[t.goalZone].goals++
  }
  return { zones, unknown }
}

/** Without an assist the stored assist place is dropped. */
export function dropAssistPlace(tag: MatchTag): MatchTag {
  const next = { ...tag }
  delete next.assistX
  delete next.assistY
  return next
}

/** Sets (point) or removes (null) the place of the assist, in stored metres. */
export function setAssistPlace(match: Pick<Match, 'tags'>, id: string, point: { x: number; y: number } | null): Partial<Match> {
  return {
    tags: (match.tags ?? []).map((t) => {
      if (t.id !== id || !canHaveAssistPlace(t)) return t
      const next = { ...t }
      delete next.assistX
      delete next.assistY
      return point ? { ...next, assistX: point.x, assistY: point.y } : next
    }),
  }
}
