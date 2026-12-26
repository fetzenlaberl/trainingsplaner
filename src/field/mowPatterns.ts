// Special mowing patterns of the grass (diagonal, diamonds, circles …), shared by the flat pitch
// (turfImage.ts) and the 3D figure view (stage3d/turf.ts).

import { PITCH } from './dimensions'
import type { Mowing } from './pitchStyle'

export type MowPattern = 'checkFine' | 'diagonal' | 'diamond' | 'circles' | 'checkCircle' | 'boxCheck'

/**
 * `mowing` is saved along with the pattern: versions of the app that do not know the pattern yet
 * leave it out and show this one instead, so the drill still opens there.
 */
export const MOW_PATTERNS: { value: MowPattern; label: string; mowing: Mowing }[] = [
  { value: 'checkFine', label: 'Karo fein', mowing: 'check' },
  { value: 'diagonal', label: 'Diagonal', mowing: 'across' },
  { value: 'diamond', label: 'Rauten', mowing: 'check' },
  { value: 'circles', label: 'Kreise', mowing: 'across' },
  { value: 'checkCircle', label: 'Karo + Kreis', mowing: 'check' },
  { value: 'boxCheck', label: 'Strafraum', mowing: 'across' },
]

export function isMowPattern(value: unknown): value is MowPattern {
  return MOW_PATTERNS.some((p) => p.value === value)
}

/** Direction the diagonal bands and both passes of the diamonds are counted in (degrees from the length) */
export const DIAGONAL_ANGLE = 45
export const DIAMOND_ANGLE = 55

export interface PatternGeometry {
  /** Middle of the pitch (centre spot) in meters */
  center: [number, number]
  /** Width of the diagonal and diamond bands */
  band: number
  /** Width of the rings of the pattern "circles" */
  ring: number
  /** Edges of the four rings inside the check; the second one is the centre circle */
  rings: [number, number, number, number]
  /** Direction of the diagonal bands and of the diamonds (degrees) */
  angles: { diagonal: number; diamond: number }
  /** Area in front of both goals: depth, half its width and the size of its check cells */
  box: { depth: number; half: number; cell: [number, number] }
}

/** Sizes of the special patterns: on the big pitch they follow its lines, small fields get them scaled down. */
export function patternGeometry(size: { length: number; width: number }, own?: { band: number; angle: number }): PatternGeometry {
  const big = size.length === PITCH.length && size.width === PITCH.width
  // 61: on the indoor pitch (20 m wide) the second ring is its centre circle of 3 m.
  const k = big ? 1 : Math.min(1, size.width / 61)
  const depth = (PITCH.penaltyAreaDepth * size.length) / PITCH.length
  const half = (20.16 * size.width) / PITCH.width
  // Own ring width: the centre circle stays an edge.
  const ring = own ? 9.15 / Math.max(1, Math.round(9.15 / own.band)) : 4.575
  return {
    center: [size.length / 2, size.width / 2],
    band: own ? own.band : Math.min(6, Math.min(size.length, size.width) / 3),
    ring: ring * k,
    rings: [4.575 * k, 9.15 * k, 14.65 * k, 20.15 * k],
    angles: own ? { diagonal: own.angle, diamond: own.angle } : { diagonal: DIAGONAL_ANGLE, diamond: DIAMOND_ANGLE },
    box: { depth, half, cell: [depth / 6, (2 * half) / 14] },
  }
}
