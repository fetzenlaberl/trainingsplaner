// Camera of a drill: flat view or 3D view with tilt and turn. Saved in the drill, restored when
// it is opened, and used by the video and picture exports. Zoom and point of view may follow
// later as further optional values.

import type { Orientation } from '../field/orientation'
import type { Camera, Scene } from '../model/types'
import { lerpAngle, locateTime } from '../animation/interpolate'
import { DEFAULT_TILT, MAX_TILT, MIN_TILT, normalizeTurn } from './perspective'

/** Flat view; the 3D values are kept for when 3D is switched on. */
export const DEFAULT_CAMERA: Camera = { on: false, tilt: DEFAULT_TILT, turn: 0 }

/** Keeps tilt and turn in their ranges (tilt 15–65°, turn −180…180° in whole degrees). */
export function normalizeCamera(camera: Camera): Camera {
  return {
    on: camera.on,
    tilt: Math.min(Math.max(camera.tilt, MIN_TILT), MAX_TILT),
    turn: normalizeTurn(Math.round(camera.turn)),
  }
}

/** True for the usual flat view; such a camera is not written into files. */
export function isDefaultCamera(camera: Camera): boolean {
  return camera.on === DEFAULT_CAMERA.on && camera.tilt === DEFAULT_CAMERA.tilt && camera.turn === DEFAULT_CAMERA.turn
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
      return { on: true, tilt: MAX_TILT, turn: 0 }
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

/** What the view shows at one moment: tilt in degrees (null = flat view) and turn. */
export interface CameraView {
  tilt: number | null
  turn: number
}

/** Camera of a scene: its own one, otherwise the base camera of the drill. */
export function sceneCamera(scene: Pick<Scene, 'camera'> | undefined, base: Camera): Camera {
  return scene?.camera ?? base
}

export function viewOf(camera: Camera): CameraView {
  return camera.on ? { tilt: camera.tilt, turn: camera.turn } : { tilt: null, turn: camera.turn }
}

/** Starts slowly, ends slowly (like a camera operator). */
export function easeInOut(t: number): number {
  const c = Math.min(Math.max(t, 0), 1)
  return c * c * (3 - 2 * c)
}

function sameCamera(a: Camera, b: Camera): boolean {
  return a.on === b.on && (!a.on || (a.tilt === b.tilt && a.turn === b.turn))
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
  return { tilt: a.tilt + (b.tilt - a.tilt) * e, turn: normalizeTurn(lerpAngle(a.turn, b.turn, e)) }
}
