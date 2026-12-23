import type { PitchSurround } from './surround'
import { stadiumViewport } from './stadium'
import { arenaViewport } from './arena'

// All values in meters (FIFA Laws of the Game, standard international pitch).
// Coordinate system: x runs along the length (goal line to goal line),
// y runs along the width (touchline to touchline), origin at the top-left corner.

export const PITCH = {
  length: 105,
  width: 68,
  lineWidth: 0.12,
  centerCircleRadius: 9.15,
  spotRadius: 0.2,
  penaltyAreaDepth: 16.5,
  penaltyAreaWidth: 40.32,
  goalAreaDepth: 5.5,
  goalAreaWidth: 18.32,
  penaltySpotDistance: 11,
  penaltyArcRadius: 9.15,
  cornerArcRadius: 1,
  goalWidth: 7.32,
  goalDepth: 2,
} as const

/** Grass margin around the pitch so goals and corners are not cut off. */
export const RUNOFF = 4

export type FieldType =
  | 'full'
  | 'half'
  | 'halfRight'
  | 'penalty'
  | 'cornerLeft'
  | 'cornerRight'
  | 'futsal'
  | 'hall'
  | 'corridor'
  | 'quarter'
  | 'empty'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  full: 'Ganzfeld',
  half: 'Halbfeld',
  halfRight: 'Halbfeld (andere Seite)',
  penalty: 'Strafraum',
  cornerLeft: 'Ecke links',
  cornerRight: 'Ecke rechts',
  futsal: 'Futsal',
  hall: 'Halle mit Bande',
  corridor: 'Korridor',
  quarter: 'Viertelfeld',
  empty: 'Leere Fläche',
}

export const FIELD_TYPES: FieldType[] = [
  'full',
  'half',
  'halfRight',
  'penalty',
  'cornerLeft',
  'cornerRight',
  'futsal',
  'hall',
  'corridor',
  'quarter',
  'empty',
]

/** Smaller fields of their own (not a part of the big pitch): playing area in meters. */
export const SMALL_FIELDS = {
  futsal: { length: 40, width: 20 },
  hall: { length: 40, width: 20 },
  corridor: { length: 50, width: 25 },
  quarter: { length: 52, width: 34 },
} as const

/** Room around a small field for goals, boards and labels (meters). */
export const SMALL_FIELD_RUNOFF = 3

/** Own size of the empty field (e.g. a small-sided training field), in meters. */
export interface FieldArea {
  length: number
  width: number
}

export const MIN_AREA = 5
export const MAX_AREA = 120

/** Room around an own-size empty field for goals, cones and size labels (meters). */
export function areaRunoff(area: FieldArea): number {
  return Math.max(4, Math.round(Math.max(area.length, area.width) * 0.15))
}

/**
 * Playing area (length along x, width along y) the lines and grids of a field type refer to.
 * The empty field can have an own size (`area`); otherwise it is as big as the big pitch.
 */
export function fieldSize(type: FieldType, area?: FieldArea): { length: number; width: number } {
  if (type === 'empty' && area) return { length: area.length, width: area.width }
  return type in SMALL_FIELDS ? SMALL_FIELDS[type as keyof typeof SMALL_FIELDS] : { length: PITCH.length, width: PITCH.width }
}

/** Corner sections: depth from the goal line, and how far they reach past the far side of the penalty area. */
export const CORNER_VIEW_DEPTH = 30
export const CORNER_VIEW_BEYOND_BOX = 6

/** Visible area (in meters) for each field type (`area` = own size of the empty field). */
export function getViewport(type: FieldType, area?: FieldArea, surround?: PitchSurround): Rect {
  // A stadium around the whole field makes the view bigger.
  if (surround?.kind === 'stadium') {
    const big = stadiumViewport(type, fieldSize(type, area), surround)
    if (big) return big
  }
  if (surround?.kind === 'arena') {
    const big = arenaViewport(type, fieldSize(type, area))
    if (big) return big
  }
  return getBaseViewport(type, area)
}

function getBaseViewport(type: FieldType, area?: FieldArea): Rect {
  const { length, width } = PITCH
  if (type === 'empty' && area) {
    const runoff = areaRunoff(area)
    return { x: -runoff, y: -runoff, width: area.length + 2 * runoff, height: area.width + 2 * runoff }
  }
  switch (type) {
    case 'futsal':
    case 'hall':
    case 'corridor':
    case 'quarter': {
      const size = SMALL_FIELDS[type]
      return {
        x: -SMALL_FIELD_RUNOFF,
        y: -SMALL_FIELD_RUNOFF,
        width: size.length + 2 * SMALL_FIELD_RUNOFF,
        height: size.width + 2 * SMALL_FIELD_RUNOFF,
      }
    }
    case 'full':
    case 'empty':
      return {
        x: -RUNOFF,
        y: -RUNOFF,
        width: length + 2 * RUNOFF,
        height: width + 2 * RUNOFF,
      }
    case 'half':
      return {
        x: -RUNOFF,
        y: -RUNOFF,
        width: length / 2 + RUNOFF,
        height: width + 2 * RUNOFF,
      }
    case 'halfRight':
      // The other half: from the halfway line to the right goal.
      return {
        x: length / 2,
        y: -RUNOFF,
        width: length / 2 + RUNOFF,
        height: width + 2 * RUNOFF,
      }
    case 'penalty': {
      // Left penalty area including the penalty arc, plus some space in front of it.
      const depth = 30
      const halfHeight = 26
      return {
        x: -RUNOFF,
        y: width / 2 - halfHeight,
        width: depth + RUNOFF,
        height: 2 * halfHeight,
      }
    }
    case 'cornerLeft':
    case 'cornerRight': {
      // Right goal (attacking direction), from the corner flag past the far side of the penalty area.
      // Left/right as seen by the attacking team facing the goal: left corner = top touchline (y = 0).
      const farSide = width / 2 + PITCH.penaltyAreaWidth / 2 + CORNER_VIEW_BEYOND_BOX
      return {
        x: length - CORNER_VIEW_DEPTH,
        y: type === 'cornerLeft' ? -RUNOFF : width - farSide,
        width: CORNER_VIEW_DEPTH + RUNOFF,
        height: farSide + RUNOFF,
      }
    }
  }
}
