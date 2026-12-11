// Places of tagged actions on a 105 × 68 m pitch. Stored always as if the own team attacks to
// the right (y = 0 at the top, i.e. on the attackers' left); the screen shows the real direction
// of play, which turns at half-time. Zone and shot place are computed, never stored.

import type { MatchTag, TagDirection, TagHalf, TagSide } from './matchTagData'
import { PITCH_LENGTH, PITCH_WIDTH } from './matchTagData'

export const BOX_DEPTH = 16.5
export const BOX_WIDTH = 40.32
export const GOAL_AREA_DEPTH = 5.5
export const GOAL_AREA_WIDTH = 18.32
export const GOAL_WIDTH = 7.32
export const CENTRE_CIRCLE = 9.15
export const PENALTY_SPOT = 11

export interface PitchPoint {
  x: number
  y: number
}

/** Direction of the own team on screen in a half: halves 1 and 3 as chosen, 2 and 4 the other way. */
export function screenDirection(direction: TagDirection, half: TagHalf): TagDirection {
  const turned = half === 2 || half === 4
  return turned ? (direction === 'right' ? 'left' : 'right') : direction
}

/** Turns the pitch by 180° (not a mirror image: the attackers' left stays their left). */
function turn(p: PitchPoint): PitchPoint {
  return { x: PITCH_LENGTH - p.x, y: PITCH_WIDTH - p.y }
}

export function clampPoint(p: PitchPoint): PitchPoint {
  const round = (v: number) => Math.round(v * 10) / 10
  return { x: round(Math.min(PITCH_LENGTH, Math.max(0, p.x))), y: round(Math.min(PITCH_WIDTH, Math.max(0, p.y))) }
}

/** Screen metres (left to right, top to bottom) → stored metres (own team attacking to the right). */
export function toStored(screen: PitchPoint, direction: TagDirection, half: TagHalf): PitchPoint {
  const p = clampPoint(screen)
  return screenDirection(direction, half) === 'right' ? p : clampPoint(turn(p))
}

/** Stored metres → screen metres for the given direction of play and half. */
export function toScreen(stored: PitchPoint, direction: TagDirection, half: TagHalf): PitchPoint {
  return screenDirection(direction, half) === 'right' ? stored : turn(stored)
}

/** The place seen from the team that made the action (attacking to the right). */
export function actorPoint(p: PitchPoint, side: TagSide): PitchPoint {
  return side === 'own' ? p : turn(p)
}

export type PitchThird = 'defence' | 'middle' | 'attack'
export type PitchChannel = 'left' | 'centre' | 'right'

export const THIRD_LABELS: Record<PitchThird, string> = { defence: 'Abwehr', middle: 'Mitte', attack: 'Angriff' }
export const CHANNEL_LABELS: Record<PitchChannel, string> = { left: 'links', centre: 'zentral', right: 'rechts' }

/** Third and channel from the actor's view; lines belong to the zone further forward / further right. */
export function pitchZone(p: PitchPoint, side: TagSide): { third: PitchThird; channel: PitchChannel } {
  const a = actorPoint(p, side)
  const third: PitchThird = a.x < PITCH_LENGTH / 3 ? 'defence' : a.x < (2 * PITCH_LENGTH) / 3 ? 'middle' : 'attack'
  const channel: PitchChannel = a.y < PITCH_WIDTH / 3 ? 'left' : a.y < (2 * PITCH_WIDTH) / 3 ? 'centre' : 'right'
  return { third, channel }
}

/** Inside the penalty area the actor attacks (the lines belong to the area). */
export function inBox(p: PitchPoint, side: TagSide): boolean {
  const a = actorPoint(p, side)
  return a.x >= PITCH_LENGTH - BOX_DEPTH && Math.abs(a.y - PITCH_WIDTH / 2) <= BOX_WIDTH / 2
}

export function hasPlace(tag: Pick<MatchTag, 'x' | 'y'>): tag is { x: number; y: number } {
  return typeof tag.x === 'number' && typeof tag.y === 'number'
}

/** "Angriff rechts", for shots with " · Strafraum" / " · außerhalb"; empty without a place. */
export function placeText(tag: Pick<MatchTag, 'x' | 'y' | 'side' | 'action'>): string {
  if (!hasPlace(tag)) return ''
  const p = { x: tag.x, y: tag.y }
  const { third, channel } = pitchZone(p, tag.side)
  const zone = `${THIRD_LABELS[third]} ${CHANNEL_LABELS[channel]}`
  return tag.action === 'shot' ? `${zone} · ${inBox(p, tag.side) ? 'Strafraum' : 'außerhalb'}` : zone
}
