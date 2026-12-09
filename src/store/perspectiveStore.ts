// The 3D view is part of the drill (its base camera, drillStore.camera) and of each scene that
// has an own camera; these helpers give the picture exports the camera of the selected scene.

import { sceneCamera } from '../perspective/camera'
import { currentScene, useDrillStore } from './drillStore'

/** Tilt to use for exports, or null for a flat export. */
export function exportTilt(): number | null {
  const state = useDrillStore.getState()
  const camera = sceneCamera(currentScene(state), state.camera)
  return camera.on ? camera.tilt : null
}

/** Turn to use for exports (only matters when exportTilt() is not null). */
export function exportTurn(): number {
  const state = useDrillStore.getState()
  return sceneCamera(currentScene(state), state.camera).turn
}

/** Own camera distance for exports (null = the usual one). */
export function exportDistance(): number | null {
  const state = useDrillStore.getState()
  return sceneCamera(currentScene(state), state.camera).distance ?? null
}
