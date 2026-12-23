// 3D extras of a drill for the view "3D-Figuren" (file version 80). The field name `p3` and its
// contents are the same as in the standalone 3D planner, so its files open without loss.
// Everything is optional; loading keeps only valid values and never writes an empty `p3`.

import { realFigureOf, realPoseOf, type RealFigureStyle } from '../realfigures/figureList'
import type { FigurePose, ItemType } from './types'

/** Item types shown as human figures in "3D-Figuren". */
export const FIGURE_3D_TYPES: ReadonlySet<ItemType> = new Set<ItemType>(['player', 'coach', 'referee', 'assistant', 'refereeFigure', 'assistantFigure', 'figure'])

/** Action of a figure in one scene ("auto" = only what the movement shows). */
export type FigureAct = 'auto' | 'header' | 'demand' | 'slide' | 'dive' | 'cheer'
export const FIGURE_ACTS: { value: FigureAct; label: string }[] = [
  { value: 'auto', label: 'Automatisch' },
  { value: 'header', label: 'Kopfball' },
  { value: 'demand', label: 'Ball fordern' },
  { value: 'slide', label: 'Grätsche' },
  { value: 'dive', label: 'Hechtsprung' },
  { value: 'cheer', label: 'Jubel' },
]
const ACT_VALUES = FIGURE_ACTS.map((a) => a.value)
export type BallFlight = 'flat' | 'mid' | 'high'
const FLIGHTS: BallFlight[] = ['flat', 'mid', 'high']
/** Whether any of these items is shown as a human figure in 3D. */
export const hasFigures3d = (items: { type: ItemType }[]) => items.some((i) => FIGURE_3D_TYPES.has(i.type))

/** Number of figure looks (skin, hair, beard) in the 3D view. */
export const FIGURE_LOOKS = 12

/** At an item. Per scene: `act`, `face`, `height`; in all scenes alike: `gk`, `look`. */
export interface ItemP3 {
  /** Action in this scene (missing = automatic) */
  act?: FigureAct
  /** Flight of the ball to the next scene (only balls) */
  height?: BallFlight
  /** Goalkeeper yes/no (missing = from the label TW/TM/GK) */
  gk?: boolean
  /** Figure look 0–11 (missing = chosen from the id) */
  look?: number
  /** Fixed facing in degrees, 0 = towards the right goal, counter-clockwise seen from above (missing = automatic) */
  face?: number
}

/** A remembered 3D camera: place `p` and look-at point `t` in meters (three.js world, field centre = 0). */
export interface Camera3d {
  p: [number, number, number]
  t: [number, number, number]
}

export interface SceneP3 {
  /** Camera remembered for this scene ("Regie": the view glides from scene to scene) */
  cam?: Camera3d
}

export interface DrillP3 {
  /** Start view of the 3D figures */
  view?: Camera3d
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
/** Cameras further away than this are not plausible (meters). */
const MAX_CAMERA = 1000

export function parseCamera3d(value: unknown): Camera3d | undefined {
  if (!isRecord(value)) return undefined
  const vec = (v: unknown) =>
    Array.isArray(v) && v.length === 3 && v.every((n) => finite(n) && Math.abs(n) <= MAX_CAMERA)
      ? (v.map((n) => Math.round(n * 100) / 100) as [number, number, number])
      : null
  const p = vec(value.p), t = vec(value.t)
  if (!p || !t || (p[0] === t[0] && p[1] === t[1] && p[2] === t[2])) return undefined
  return { p, t }
}

/** Valid extras of an item, or undefined when none is left. */
export function parseItemP3(value: unknown, isBall: boolean): ItemP3 | undefined {
  if (!isRecord(value)) return undefined
  const out: ItemP3 = {}
  if (ACT_VALUES.includes(value.act as FigureAct) && value.act !== 'auto' && !isBall) out.act = value.act as FigureAct
  if (isBall && FLIGHTS.includes(value.height as BallFlight) && value.height !== 'flat') out.height = value.height as BallFlight
  if (typeof value.gk === 'boolean' && !isBall) out.gk = value.gk
  if (finite(value.look) && !isBall) out.look = ((Math.round(value.look) % FIGURE_LOOKS) + FIGURE_LOOKS) % FIGURE_LOOKS
  if (finite(value.face) && !isBall) out.face = ((Math.round(value.face) % 360) + 360) % 360
  return Object.keys(out).length ? out : undefined
}

export function parseSceneP3(value: unknown): SceneP3 | undefined {
  if (!isRecord(value)) return undefined
  const cam = parseCamera3d(value.cam)
  return cam ? { cam } : undefined
}

export function parseDrillP3(value: unknown): DrillP3 | undefined {
  if (!isRecord(value)) return undefined
  const view = parseCamera3d(value.view)
  return view ? { view } : undefined
}

/** Extras with one field changed (undefined removes it); undefined when nothing is left. */
export function withP3<K extends keyof ItemP3>(p3: ItemP3 | undefined, key: K, value: ItemP3[K] | undefined): ItemP3 | undefined {
  const next: ItemP3 = { ...p3 }
  if (value === undefined) delete next[key]
  else next[key] = value
  return Object.keys(next).length ? next : undefined
}

/** Action that a 2D figure pose stands for (only when the item has no own action). */
export function actFromPose(pose: FigurePose | undefined): FigureAct | undefined {
  switch (pose) {
    case 'header':
      return 'header'
    case 'demand':
      return 'demand'
    case 'tackle':
      return 'slide'
    case 'keeperDive':
      return 'dive'
    default:
      return undefined
  }
}

/** Goalkeeper poses count as goalkeeper (only when the item has no own setting). */
export function keeperFromPose(pose: FigurePose | undefined): boolean {
  return pose === 'keeper' || pose === 'keeperDive' || pose === 'keeperCatch' || pose === 'keeperThrow'
}

const REAL_ACTS: Record<string, FigureAct> = { kopfball: 'header', anfordern: 'demand', graetsche: 'slide', tw_hecht: 'dive', jubel: 'cheer' }

type Posed = { type: ItemType; pose?: FigurePose; real?: RealFigureStyle }

/** Action shown by the 2D look of an item: pose of a drawn or of a realistic player. */
export function actFromLook(item: Posed): FigureAct | undefined {
  const pose = item.type === 'player' ? realPoseOf(item) : undefined
  return pose ? REAL_ACTS[pose] : actFromPose(item.pose)
}

/** The 2D look shows a goalkeeper. */
export function keeperFromLook(item: Posed): boolean {
  return realFigureOf(item)?.group === 'keeper' || keeperFromPose(item.pose)
}

const idHash = (s: string) => {
  let h = 7
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

/** Figure look 0–11: the chosen one, or one picked from the id (same in every scene and on every device). */
export function figureLookOf(item: { id: string; p3?: ItemP3 }): number {
  return item.p3?.look ?? idHash(item.id + 'x') % FIGURE_LOOKS
}
