import { playScenes } from '../animation/playScenes'
import { ghostsFor } from '../animation/ghosts'
import { textBoxLayout } from '../components/textBoxLayout'
import { getViewport, type Rect } from '../field/dimensions'
import type { Drill, Item } from '../model/types'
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

/** What the common part of all scenes depends on (a library drill or the open one) */
export type SceneSource = Pick<Drill, 'scenes' | 'camera' | 'fieldType' | 'pitch'> & { stepTiming?: boolean }

/** The part of the field all scenes of a drill need (runs included), or why there is none. */
export function allScenesCrop({ scenes, camera, fieldType, pitch, stepTiming = false }: SceneSource): Rect | '3d' | 'full' {
  if (scenes.some((scene) => (scene.camera ?? camera)?.on)) return '3d'
  return cropArea(playScenes(scenes, stepTiming), getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation, boxReach) ?? 'full'
}

/** "Nur Ausschnitt" of the picture (scene shown) or video (all scenes): the area, or why there is none. */
export function drillCrop(kind: 'picture' | 'video', state: DrillState = useDrillStore.getState()): Rect | '3d' | 'full' {
  if (kind === 'video') return allScenesCrop(state)
  const { scenes, camera, fieldType, pitch, sceneIndex } = state
  const shown = currentScene(state)
  if (sceneCamera(shown, camera).on) return '3d'
  const earlier = useGhostStore.getState().on ? [{ ...ghostsFor(scenes, sceneIndex), zones: [] }] : []
  return cropArea([shown, ...earlier], getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation, boxReach) ?? 'full'
}
