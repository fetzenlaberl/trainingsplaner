// The 3D view is part of the drill now (its camera, see drillStore.camera); these helpers
// give the exports the camera of the drill in the editor.

import { useDrillStore } from './drillStore'

/** Tilt to use for exports, or null for a flat export. */
export function exportTilt(): number | null {
  const { camera } = useDrillStore.getState()
  return camera.on ? camera.tilt : null
}

/** Turn to use for exports (only matters when exportTilt() is not null). */
export function exportTurn(): number {
  return useDrillStore.getState().camera.turn
}
