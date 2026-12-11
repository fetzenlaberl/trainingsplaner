// "Gruppe setzen": several objects of one kind at once, as a row, circle, grid, zigzag, the
// corners of a square, diamond, hexagon or octagon, a Y, or a formation (4-4-2 …). Places are worked out on the screen ("view") around the drop
// point, so a row is level on the screen also in portrait.

import { fromView, toView, type Orientation } from '../field/orientation'
import type { Point } from '../model/types'
import { ITEM_TEMPLATES, type ItemTemplate } from './palette'
import { FORMATIONS } from '../teams/formations'

export type GroupShape = 'row' | 'circle' | 'grid' | 'zigzag' | 'square' | 'diamond' | 'hexagon' | 'octagon' | 'y' | 'formation'

export const GROUP_SHAPES: { key: GroupShape; name: string; size: string }[] = [
  { key: 'row', name: 'Reihe', size: 'Abstand' },
  { key: 'circle', name: 'Kreis', size: 'Durchmesser' },
  { key: 'grid', name: 'Raster', size: 'Abstand' },
  { key: 'zigzag', name: 'Zickzack', size: 'Abstand' },
  { key: 'square', name: 'Quadrat (4 Ecken)', size: 'Seitenlänge' },
  { key: 'diamond', name: 'Raute (4 Ecken)', size: 'Diagonale' },
  { key: 'hexagon', name: 'Sechseck (6 Ecken)', size: 'Durchmesser' },
  { key: 'octagon', name: 'Achteck (8 Ecken)', size: 'Durchmesser' },
  { key: 'y', name: 'Ypsilon (4)', size: 'Abstand' },
  { key: 'formation', name: 'Formation (11)', size: 'Breite' },
]

/** Formations offered for groups: the line-up systems of the squad (4-4-2, 4-2-3-1, 3-5-2 …). */
export const GROUP_FORMATIONS = FORMATIONS.map((f) => ({ key: f.key, name: f.name }))

/** Shapes with a fixed number of places (no "Anzahl" field). */
export const FIXED_COUNT: Partial<Record<GroupShape, number>> = { square: 4, diamond: 4, hexagon: 6, octagon: 8, y: 4, formation: 11 }

/** Objects offered for groups (keys of `ITEM_TEMPLATES`). */
export const GROUP_OBJECTS = [
  'cone',
  'disc',
  'pole',
  'flag-pole',
  'dummy',
  'minigoal',
  'ball',
  'player-red',
  'player-blue',
  'neutral',
  'marker-number',
] as const

export interface GroupSettings {
  object: string
  shape: GroupShape
  count: number
  /** Spacing, diameter (circle) or side length (square) in meters */
  size: number
  /** Columns of a grid */
  columns: number
  /** Key of the formation (shape "formation") */
  formation: string
}

export const MIN_GROUP_COUNT = 2
export const MAX_GROUP_COUNT = 30
export const MIN_GROUP_SIZE = 0.5
export const MAX_GROUP_SIZE = 100

export const DEFAULT_GROUP: GroupSettings = { object: 'cone', shape: 'row', count: 6, size: 2, columns: 3, formation: '4-4-2' }

/** Depth of a formation compared with its width (half a pitch: 52.5 × 68 m). */
const FORMATION_DEPTH = 52.5 / 68

const clamp = (v: number, min: number, max: number, fallback: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback)

/** Settings brought into range (e.g. after loading them). */
export function cleanGroupSettings(value: Partial<GroupSettings> | null | undefined): GroupSettings {
  const v = value ?? {}
  return {
    object: typeof v.object === 'string' && (GROUP_OBJECTS as readonly string[]).includes(v.object) ? v.object : DEFAULT_GROUP.object,
    shape: GROUP_SHAPES.some((s) => s.key === v.shape) ? (v.shape as GroupShape) : DEFAULT_GROUP.shape,
    count: Math.round(clamp(Number(v.count), MIN_GROUP_COUNT, MAX_GROUP_COUNT, DEFAULT_GROUP.count)),
    size: clamp(Number(v.size), MIN_GROUP_SIZE, MAX_GROUP_SIZE, DEFAULT_GROUP.size),
    columns: Math.round(clamp(Number(v.columns), 1, MAX_GROUP_COUNT, DEFAULT_GROUP.columns)),
    formation: FORMATIONS.some((f) => f.key === v.formation) ? (v.formation as string) : DEFAULT_GROUP.formation,
  }
}

/** How many objects a shape really places (a square always has four, a formation eleven). */
export function groupCount(settings: GroupSettings): number {
  if (settings.shape === 'formation') return formationOf(settings).slots.length
  return FIXED_COUNT[settings.shape] ?? settings.count
}

function formationOf(settings: GroupSettings) {
  return FORMATIONS.find((f) => f.key === settings.formation) ?? FORMATIONS[0]
}

/** Corners of a regular polygon with the diameter, the first one at the top (a flat side up for even counts > 4). */
function polygon(n: number, diameter: number, turn: number): Point[] {
  const r = diameter / 2
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + turn + (i * 2 * Math.PI) / n
    return { x: round(r * Math.cos(a)), y: round(r * Math.sin(a)) }
  })
}

/** Places on the screen (meters), centred on (0, 0). */
export function groupOffsets(settings: GroupSettings): Point[] {
  const { shape, size } = settings
  const n = groupCount(settings)
  const centred = (i: number, count: number) => (i - (count - 1) / 2) * size
  switch (shape) {
    case 'row':
      return Array.from({ length: n }, (_, i) => ({ x: centred(i, n), y: 0 }))
    case 'zigzag':
      // Every second one half a step to the side.
      return Array.from({ length: n }, (_, i) => ({ x: centred(i, n), y: (i % 2 === 0 ? -1 : 1) * (size / 2) }))
    case 'circle': {
      const r = size / 2
      return Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
        return { x: round(r * Math.cos(a)), y: round(r * Math.sin(a)) }
      })
    }
    case 'diamond':
      return polygon(4, size, 0)
    case 'hexagon':
      return polygon(6, size, Math.PI / 6)
    case 'octagon':
      return polygon(8, size, Math.PI / 8)
    case 'y': {
      // Foot, fork and two arms at 45°, every leg as long as the spacing; centred on the fork.
      const d = round(size / Math.SQRT2)
      return [
        { x: 0, y: size },
        { x: 0, y: 0 },
        { x: -d, y: -d },
        { x: d, y: -d },
      ]
    }
    case 'formation': {
      // Playing to the right on the screen; the goalkeeper first. Size = width of the formation.
      const depth = size * FORMATION_DEPTH
      return formationOf(settings).slots.map((s) => ({ x: round((s.depth - 0.5) * depth), y: round((s.width - 0.5) * size) }))
    }
    case 'square': {
      const h = size / 2
      return [
        { x: -h, y: -h },
        { x: h, y: -h },
        { x: h, y: h },
        { x: -h, y: h },
      ]
    }
    case 'grid': {
      const columns = Math.min(n, settings.columns)
      const rows = Math.ceil(n / columns)
      return Array.from({ length: n }, (_, i) => ({ x: centred(i % columns, columns), y: centred(Math.floor(i / columns), rows) }))
    }
  }
}

/** Field places of the group around a point on the field. */
export function groupPositions(settings: GroupSettings, at: Point, orientation: Orientation): Point[] {
  const centre = toView(at, orientation)
  return groupOffsets(settings).map((o) => {
    const p = fromView({ x: centre.x + o.x, y: centre.y + o.y }, orientation)
    return { x: round(p.x), y: round(p.y) }
  })
}

/** Facing (field degrees) of players in a formation: towards the right of the screen. */
export function formationFacing(at: Point, orientation: Orientation): number {
  const v = toView(at, orientation)
  return facingCentre(at, fromView({ x: v.x + 1, y: v.y }, orientation))
}

/** Facing of a player in a circle: towards the middle (whole degrees, 0–359, field coordinates). */
export function facingCentre(p: Point, centre: Point): number {
  const deg = Math.round((Math.atan2(centre.y - p.y, centre.x - p.x) * 180) / Math.PI)
  return ((deg % 360) + 360) % 360
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000 + 0
}

/** The sidebar entry the group is made of (falls back to cones). */
export function groupTemplate(settings: GroupSettings): ItemTemplate {
  return ITEM_TEMPLATES.find((t) => t.key === settings.object) ?? ITEM_TEMPLATES.find((t) => t.key === 'cone')!
}

const SETTINGS_KEY = 'trainingsplaner.groupPlace'

/** Last group settings on this device. */
export function loadGroupSettings(): GroupSettings {
  try {
    return cleanGroupSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<GroupSettings> | null)
  } catch {
    return cleanGroupSettings(null)
  }
}

export function saveGroupSettings(settings: GroupSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Not remembered (e.g. private mode).
  }
}
