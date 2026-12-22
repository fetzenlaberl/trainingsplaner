// Squad planning on a pitch: every basic position is a spot with the own players and the candidates in focus.
import { basePosition, type Position, type Team, type TeamPlayer } from '../teams/team'
import { fitOf, profileOf, weightsFor, type Fit, type ProfileKey, type Weights } from './scoutFit'
import { SCOUT_POSITIONS, sortScouts, type ScoutPlayer } from './scout'

/** Spot on the pitch in per cent (x from left to right, y from the opponent's goal at the top to the own goal at the bottom). */
const LAYOUT: Partial<Record<Position, { x: number; y: number }>> = {
  TW: { x: 50, y: 92 },
  LV: { x: 12, y: 72 },
  IV: { x: 50, y: 75 },
  RV: { x: 88, y: 72 },
  ZDM: { x: 50, y: 58 },
  LM: { x: 12, y: 44 },
  ZM: { x: 50, y: 44 },
  RM: { x: 88, y: 44 },
  ZOM: { x: 50, y: 30 },
  LA: { x: 12, y: 18 },
  ST: { x: 50, y: 12 },
  RA: { x: 88, y: 18 },
}

export const spotOf = (pos: Position) => LAYOUT[pos] ?? { x: 50, y: 50 }

export type Occupancy = 'empty' | 'thin' | 'ok'

export interface PitchSpot {
  position: Position
  x: number
  y: number
  own: TeamPlayer[]
  candidates: { player: ScoutPlayer; fit: Fit }[]
  occupancy: Occupancy
}

/** The wanted number of own players per position (centre positions need more). */
export const wantedCount = (pos: Position): number => (pos === 'IV' ? 3 : pos === 'TW' ? 2 : pos === 'ST' || pos === 'ZM' ? 2 : 1)

export function occupancyOf(pos: Position, count: number): Occupancy {
  if (count === 0) return 'empty'
  return count < wantedCount(pos) ? 'thin' : 'ok'
}

/** One spot per basic position: own players (by base position), candidates (not dropped/signed, best fit first). */
export function pitchSpots(team: Team | null, scouts: ScoutPlayer[], own: Partial<Record<ProfileKey, Weights>>): PitchSpot[] {
  return SCOUT_POSITIONS.map((position) => {
    const profile = profileOf(position)
    const weights = profile ? weightsFor(profile, own) : {}
    const players = (team?.players ?? []).filter((p) => basePosition(p.position) === position)
    const candidates = sortScouts(
      scouts.filter((s) => s.status !== 'dropped' && s.status !== 'signed' && s.positions.includes(position)),
      'priority',
    )
      .map((player) => ({ player, fit: fitOf(player, weights) }))
      .sort((a, b) => (b.fit.score ?? 0) - (a.fit.score ?? 0))
    return { position, ...spotOf(position), own: players, candidates, occupancy: occupancyOf(position, players.length) }
  })
}
