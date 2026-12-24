// "Wie Übung" in the 3D figure view: the camera of the normal 3D view (tilt, turn, distance of the
// drill or of its scenes) as a place in the 3D world. Same model as src/perspective/perspective.ts:
// the camera stands at a distance in front of the middle of the field, which is turned and then
// tilted; the lens is chosen so that the whole field is in the picture. No three.js here (tested).

import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { Drill, Scene } from '../model/types'
import { cameraAt, sceneCamera } from '../perspective/camera'
import { DISTANCE_FACTOR } from '../perspective/perspective'

type Vec = [number, number, number]
type CameraDrill = Pick<Drill, 'fieldType' | 'pitch' | 'scenes' | 'camera'>

export interface DrillView {
  /** Degrees away from straight above */
  tilt: number
  /** Turn as in the normal 3D view (degrees) */
  turn: number
  /** From the camera to the middle of the field (meters) */
  distance: number
}

export interface DrillPose {
  position: Vec
  target: Vec
  /** Tangent of half the vertical opening angle */
  tan: number
}

/** The drill (or one of its scenes) is shown in the normal 3D view. */
export function hasDrillCamera(scenes: Pick<Scene, 'camera'>[], base: Drill['camera']): boolean {
  return scenes.some((s) => (s.camera ?? base)?.on === true)
}

/** Cameras further away look the same; behind this the 3D world ends (meters). */
const FAR = 400
/** The camera never stands exactly above the field: it needs to know which side is up. */
const MIN_ANGLE = 0.5

/** Camera of the drill at a time (ms), gliding from scene to scene as in the normal view. */
export function drillViewAt(drill: CameraDrill, timeMs: number, aspect: number): DrillView {
  const { scenes, pitch, fieldType } = drill
  const base = drill.camera ?? { on: false, tilt: 0, turn: 0 }
  const area = viewRect(getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation)
  const side = Math.max(area.width, area.height)
  // The usual distance goes by the window (the field fitted into it), an own one by the visible field.
  const window = Math.max(area.width, area.height * aspect) * Math.max(1, 1 / aspect)
  const usual = (DISTANCE_FACTOR * window) / side
  const filled = scenes.map((s) => {
    const c = sceneCamera(s, base)
    return { durationMs: s.durationMs, camera: { ...c, distance: c.distance ?? usual } }
  })
  const v = cameraAt(filled, base, 0, timeMs)
  return { tilt: v.tilt ?? 0, turn: v.tilt === null ? 0 : v.turn, distance: Math.min(FAR, (v.distance ?? usual) * side) }
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/**
 * Place, look-at point and lens of the camera so that all `points` (3D world: x along the field,
 * y up, z across) are in the picture, in its middle, with `margin` (share of the picture) used.
 */
export function drillPose(view: DrillView, portrait: boolean, aspect: number, points: Vec[], margin = 0.92): DrillPose {
  const angle = (Math.max(view.tilt, MIN_ANGLE) * Math.PI) / 180
  const turn = (view.turn * Math.PI) / 180
  // Where the viewer stands: the lower edge of the turned picture.
  const [sx, sy] = [Math.sin(turn), Math.cos(turn)]
  const [x, z] = portrait ? [-sy, sx] : [sx, sy]
  const d = view.distance
  const position: Vec = [x * Math.sin(angle) * d, Math.cos(angle) * d, z * Math.sin(angle) * d]
  let target: Vec = [0, 0, 0]
  let w = 0
  let h = 0
  // Looks at the middle of the picture of the field; a few rounds are enough.
  for (let round = 0; round < 6; round++) {
    const f = unit([target[0] - position[0], target[1] - position[1], target[2] - position[2]])
    const r = unit([-f[2], 0, f[0]])
    const u: Vec = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const px: number[] = []
    const py: number[] = []
    for (const p of points) {
      const q: Vec = [p[0] - position[0], p[1] - position[1], p[2] - position[2]]
      const depth = Math.max(0.1, dot(q, f))
      px.push(dot(q, r) / depth)
      py.push(dot(q, u) / depth)
    }
    const [x0, x1, y0, y1] = [Math.min(...px), Math.max(...px), Math.min(...py), Math.max(...py)]
    w = (x1 - x0) / 2
    h = (y1 - y0) / 2
    if (round === 5) break
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const dir: Vec = [f[0] + r[0] * cx + u[0] * cy, f[1] + r[1] * cx + u[1] * cy, f[2] + r[2] * cx + u[2] * cy]
    const k = position[1] / Math.max(1e-3, -dir[1])
    target = [position[0] + dir[0] * k, 0, position[2] + dir[2] * k]
  }
  return { position, target, tan: Math.max(h, w / aspect) / margin }
}
