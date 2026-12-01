// Camera of a drill: flat view or 3D view with tilt and turn. Saved in the drill, restored when
// it is opened, and used by the video and picture exports. Zoom and point of view may follow
// later as further optional values.

import type { Orientation } from '../field/orientation'
import type { Camera } from '../model/types'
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
