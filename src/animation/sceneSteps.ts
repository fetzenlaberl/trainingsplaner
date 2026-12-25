// Showing a drill scene by scene ("◀ Szene 2 von 4 ▶"): where the next and previous stop is.

import type { Scene } from '../model/types'
import { locateTime, sceneStartTime } from './interpolate'

/** Time at which the next scene is reached (also from the middle of a movement); null on the last scene. */
export function nextStop(scenes: Scene[], time: number): number | null {
  const { index } = locateTime(scenes, time)
  return index >= scenes.length - 1 ? null : sceneStartTime(scenes, index + 1)
}

/** Start of the scene being left, or of the one before when standing on a scene; null at the very start. */
export function previousStop(scenes: Scene[], time: number): number | null {
  if (time <= 0) return null
  const { index, progress } = locateTime(scenes, time)
  return sceneStartTime(scenes, progress > 0 ? index : Math.max(0, index - 1))
}
