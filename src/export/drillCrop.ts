import { playScenes } from '../animation/playScenes'
import { ghostsFor } from '../animation/ghosts'
import { textBoxLayout } from '../components/textBoxLayout'
import { getViewport, type Rect } from '../field/dimensions'
import type { Item } from '../model/types'
import { sceneCamera } from '../perspective/camera'
import { currentScene, useDrillStore } from '../store/drillStore'
import { useGhostStore } from '../store/ghostStore'
import { cropArea } from './cropArea'

type DrillState = ReturnType<typeof useDrillStore.getState>

/** Reach of a text box from its middle, pointer included (meters at size 1). */
export function boxReach(item: Item): number {
  const { width, height } = textBoxLayout(item.label, item.box)
  const tip = item.box?.tailTip
  return Math.max(Math.hypot(width, height) / 2 + (item.box?.tail ? 2 : 0), tip ? Math.hypot(tip.x, tip.y) : 0)
}

/** "Nur Ausschnitt" of the picture (scene shown) or video (all scenes): the area, or why there is none. */
export function drillCrop(kind: 'picture' | 'video', state: DrillState = useDrillStore.getState()): Rect | '3d' | 'full' {
  const { scenes, camera, fieldType, pitch, stepTiming, sceneIndex } = state
  const shown = kind === 'video' ? scenes : [currentScene(state)]
  if (shown.some((scene) => sceneCamera(scene, camera).on)) return '3d'
  const earlier = kind === 'picture' && useGhostStore.getState().on ? [{ ...ghostsFor(scenes, sceneIndex), zones: [] }] : []
  const drawn = kind === 'video' ? playScenes(scenes, stepTiming) : [...shown, ...earlier]
  return cropArea(drawn, getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation, boxReach) ?? 'full'
}
