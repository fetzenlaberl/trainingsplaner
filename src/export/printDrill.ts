// Picture of a library drill for the PDFs of a session, a series and a home programme.

import { getViewport, type Rect } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { Drill } from '../model/types'
import { usePrintCropStore } from '../store/printCropStore'
import { cropArea, cropZoom } from './cropArea'
import { boxReach } from './drillCrop'
import { EXPORT_SCALE } from './layout'
import { renderSceneToCanvas } from './renderDrill'

/** "Nur Ausschnitt drucken" for the first scene: the area, or null to print the whole field (3D drills, or the drill fills it). */
export function printCrop({ fieldType, pitch, scenes, camera }: Pick<Drill, 'fieldType' | 'pitch' | 'scenes' | 'camera'>): Rect | null {
  if (!usePrintCropStore.getState().on || (scenes[0].camera ?? camera)?.on) return null
  return cropArea([scenes[0]], getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation, boxReach)
}

/** The first scene of the drill (flat), each drill on its own cropped to its part of the field when that is switched on. */
export function renderDrillForPrint(drill: Drill, pxPerMeter = EXPORT_SCALE): Promise<HTMLCanvasElement> {
  const { fieldType, pitch, scenes, images } = drill
  const crop = printCrop(drill)
  if (!crop) return renderSceneToCanvas(fieldType, pitch, scenes[0], pxPerMeter, images)
  const zoom = cropZoom(viewRect(getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation), crop)
  return renderSceneToCanvas(fieldType, pitch, scenes[0], pxPerMeter * zoom, images, false, undefined, crop)
}
