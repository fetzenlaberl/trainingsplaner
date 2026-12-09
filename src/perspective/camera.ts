// Camera of a drill: flat view or 3D view with tilt and turn. Saved in the drill, restored when
// it is opened, and used by the video and picture exports. Zoom and point of view may follow
// later as further optional values.

import type { Orientation } from '../field/orientation'
import type { Camera, Scene } from '../model/types'
import { lerpAngle, locateTime } from '../animation/interpolate'
import { DEFAULT_TILT, LOW_TILT, MAX_DISTANCE, MAX_TILT, MIN_DISTANCE, MIN_TILT, normalizeTurn } from './perspective'

/** Flat view; the 3D values are kept for when 3D is switched on. */
export const DEFAULT_CAMERA: Camera = { on: false, tilt: DEFAULT_TILT, turn: 0 }

/** Keeps tilt, turn and distance in their ranges (tilt 15–75°, turn −180…180° in whole degrees, distance 1–4 in steps of 0.05). */
export function normalizeCamera(camera: Camera): Camera {
  const distance =
    typeof camera.distance === 'number' && Number.isFinite(camera.distance)
      ? Math.round(Math.min(Math.max(camera.distance, MIN_DISTANCE), MAX_DISTANCE) * 20) / 20
      : undefined
  return {
    on: camera.on,
    tilt: Math.min(Math.max(camera.tilt, MIN_TILT), MAX_TILT),
    turn: normalizeTurn(Math.round(camera.turn)),
    ...(distance !== undefined ? { distance } : {}),
  }
}

/** True for the usual flat view; such a camera is not written into files. */
export function isDefaultCamera(camera: Camera): boolean {
  return (
    camera.on === DEFAULT_CAMERA.on &&
    camera.tilt === DEFAULT_CAMERA.tilt &&
    camera.turn === DEFAULT_CAMERA.turn &&
    camera.distance === undefined
  )
}

/** Same camera (on/off, tilt, turn and distance). */
export function equalCameras(a: Camera, b: Camera): boolean {
  return a.on === b.on && a.tilt === b.tilt && a.turn === b.turn && a.distance === b.distance
}

export type CameraPresetKey = 'top' | 'stand' | 'behindGoal' | 'lowTouchline'

export const CAMERA_PRESETS: { key: CameraPresetKey; name: string; hint: string }[] = [
  { key: 'top', name: 'Von oben', hint: 'Flache Draufsicht (3D aus)' },
  { key: 'stand', name: 'Tribüne', hint: 'Von der Seitenlinie, schräg von oben' },
  { key: 'behindGoal', name: 'Hinter dem Tor', hint: 'Hinter dem linken (unteren) Tor, Blick über das Feld' },
  { key: 'lowTouchline', name: 'Seitenlinie tief', hint: 'Von der Seitenlinie, flach wie aus Kopfhöhe' },
]

/**
 * Camera of a preset. Turn 0 looks at the pitch as on screen (from the bottom edge); in
 * landscape the left goal comes to the front with a turn of −90°, in portrait it is already
 * at the bottom.
 */
export function cameraPreset(key: CameraPresetKey, orientation: Orientation): Camera {
  switch (key) {
    case 'top':
      return { ...DEFAULT_CAMERA }
    case 'stand':
      return { on: true, tilt: 40, turn: 0 }
    case 'behindGoal':
      return { on: true, tilt: 45, turn: orientation === 'portrait' ? 0 : -90 }
    case 'lowTouchline':
      return { on: true, tilt: LOW_TILT, turn: 0 }
  }
}

/** The preset a camera matches, if any (to mark it in the menu). */
export function matchingPreset(camera: Camera, orientation: Orientation): CameraPresetKey | null {
  for (const { key } of CAMERA_PRESETS) {
    const preset = cameraPreset(key, orientation)
    if (!camera.on && !preset.on) return key
    if (camera.on && preset.on && camera.tilt === preset.tilt && camera.turn === preset.turn) return key
  }
  return null
}

// ---------------------------------------------------------------------------------------
// Camera per scene, with smooth transitions

/** What the view shows at one moment: tilt in degrees (null = flat view), turn and own distance (null = usual). */
export interface CameraView {
  tilt: number | null
  turn: number
  distance: number | null
}

/** Camera of a scene: its own one, otherwise the base camera of the drill. */
export function sceneCamera(scene: Pick<Scene, 'camera'> | undefined, base: Camera): Camera {
  return scene?.camera ?? base
}

export function viewOf(camera: Camera): CameraView {
  return { tilt: camera.on ? camera.tilt : null, turn: camera.turn, distance: camera.distance ?? null }
}

/** Starts slowly, ends slowly (like a camera operator). */
export function easeInOut(t: number): number {
  const c = Math.min(Math.max(t, 0), 1)
  return c * c * (3 - 2 * c)
}

function sameCamera(a: Camera, b: Camera): boolean {
  return a.on === b.on && (!a.on || (a.tilt === b.tilt && a.turn === b.turn && a.distance === b.distance))
}

/**
 * Camera at a moment of the playback (or of the selected scene when nothing plays). Between two
 * scenes it glides with ease-in/out: tilt evenly, turn along the shorter way; the flat view
 * counts as tilt 0° and turn 0°, so the pitch tips smoothly in and out of 3D.
 */
export function cameraAt(scenes: Pick<Scene, 'camera' | 'durationMs'>[], base: Camera, sceneIndex: number, time: number | null): CameraView {
  if (time === null) return viewOf(sceneCamera(scenes[sceneIndex], base))
  const { index, progress } = locateTime(scenes, time)
  const from = sceneCamera(scenes[index], base)
  const to = index + 1 < scenes.length ? sceneCamera(scenes[index + 1], base) : from
  if (progress <= 0 || sameCamera(from, to)) return viewOf(from)
  const e = easeInOut(progress)
  const a = from.on ? from : { tilt: 0, turn: 0 }
  const b = to.on ? to : { tilt: 0, turn: 0 }
  // Own distances glide too; between the usual and an own distance it switches halfway.
  const da = from.distance ?? null
  const db = to.distance ?? null
  const distance = da !== null && db !== null ? da + (db - da) * e : e < 0.5 ? da : db
  return { tilt: a.tilt + (b.tilt - a.tilt) * e, turn: normalizeTurn(lerpAngle(a.turn, b.turn, e)), distance }
}
