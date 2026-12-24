import type Konva from 'konva'
import { createRoot } from 'react-dom/client'
import { Layer, Stage } from 'react-konva'
import type { ReactNode } from 'react'
import { FieldView } from '../components/FieldView'
import { groundItems, UprightItems } from '../components/UprightItems'
import { StadiumUpright } from '../components/StadiumUpright'
import { cameraDistance, DISTANCE_FACTOR } from '../perspective/perspective'
import { makeProjector } from '../perspective/upright'
import { warpCanvas } from '../perspective/warpCanvas'
import { fieldSize, getViewport, type FieldType, type Rect } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import { hasDepth, type PitchStyle } from '../field/pitchStyle'
import type { Scene } from '../model/types'
import { ghostsFor, type Ghosts } from '../animation/ghosts'
import { currentScene, useDrillStore } from '../store/drillStore'
import { useGhostStore } from '../store/ghostStore'
import { preloadImages } from '../import/imageCache'
import { flatFigureSpecs, holdFigures, uprightFigureSpecs } from '../realfigures/figureImages'
import { EXPORT_SCALE, exportSize } from './layout'

/** Renders the scene shown in the editor (see renderSceneToCanvas), with earlier scenes faded when switched on. */
export function renderDrillToCanvas(pxPerMeter = EXPORT_SCALE, crop?: Rect): Promise<HTMLCanvasElement> {
  const state = useDrillStore.getState()
  const ghosts = useGhostStore.getState().on ? ghostsFor(state.scenes, state.sceneIndex) : undefined
  return renderSceneToCanvas(state.fieldType, state.pitch, currentScene(state), pxPerMeter, state.images, false, ghosts, crop)
}

/**
 * Renders a scene into a canvas at a fixed resolution, independent of the
 * window size and without selection marks or handles.
 */
export async function renderSceneToCanvas(
  fieldType: FieldType,
  pitch: PitchStyle,
  { items, lines, zones }: Scene,
  pxPerMeter = EXPORT_SCALE,
  images: Record<string, string> = {},
  /** Only items lying on the ground (the perspective export draws the others upright) */
  groundOnly = false,
  /** Faded earlier scenes ("👻 Vorherige Szenen") */
  ghosts?: Ghosts,
  /** Only this part of the field (meters in view coordinates) */
  crop?: Rect,
): Promise<HTMLCanvasElement> {
  // Pictures must be loaded before drawing, or they would be missing in the export.
  await preloadImages(Object.values(images))
  const release = await holdFigures(groundOnly ? [] : flatFigureSpecs([...items, ...(ghosts?.items ?? [])], pitch.orientation))
  const viewport = getViewport(fieldType, pitch.area, pitch.surround)
  const view = viewRect(viewport, pitch.orientation)
  const shown = crop ?? view
  const { width, height } = exportSize(shown, pxPerMeter)

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-100000px'
  container.style.top = '0'
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    const stage = await new Promise<Konva.Stage>((resolve) => {
      root.render(
        <Stage
          width={width}
          height={height}
          listening={false}
          ref={(node) => {
            if (node) resolve(node)
          }}
        >
          <Layer>
            <FieldView
              fieldType={fieldType}
              pitch={pitch}
              items={groundOnly ? groundItems(items) : items}
              spots={items}
              lines={lines}
              zones={zones}
              viewport={viewport}
              scale={pxPerMeter}
              offsetX={(view.x - shown.x) * pxPerMeter}
              offsetY={(view.y - shown.y) * pxPerMeter}
              interactive={false}
              images={images}
              ghosts={ghosts}
            />
          </Layer>
        </Stage>,
      )
    })
    // Let react-konva finish creating all child nodes before drawing.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return stage.toCanvas({ pixelRatio: 1 })
  } finally {
    release()
    root.unmount()
    container.remove()
  }
}

/**
 * The scene in perspective: the ground is tilted as a picture, standing items are drawn
 * upright on top (as in the 3D view). background null = transparent around the pitch.
 */
export async function renderScenePerspective(
  fieldType: FieldType,
  pitch: PitchStyle,
  scene: Scene,
  tilt: number,
  background: string | null,
  pxPerMeter = EXPORT_SCALE,
  images: Record<string, string> = {},
  turn = 0,
  distance: number | null = null,
): Promise<HTMLCanvasElement> {
  const flat = await renderSceneToCanvas(fieldType, pitch, scene, pxPerMeter, images, true)
  // The flat picture shows exactly the visible field area, so the drill's own distance refers to it.
  const dist = cameraDistance(flat.width, flat.height, distance ?? DISTANCE_FACTOR)
  const out = warpCanvas(flat, tilt, background, turn, dist, { depth: hasDepth(pitch) })
  const viewport = getViewport(fieldType, pitch.area, pitch.surround)
  const project = makeProjector(
    { viewport, orientation: pitch.orientation, scale: pxPerMeter, offsetX: 0, offsetY: 0, width: flat.width, height: flat.height },
    tilt,
    out.width,
    out.height,
    turn,
    dist,
  )
  const release = await holdFigures(uprightFigureSpecs(scene.items, project))
  const overlay = await renderOffscreen(out.width, out.height, (
    <>
    {(pitch.surround?.kind === 'stadium' || pitch.surround?.kind === 'arena') && <StadiumUpright surround={pitch.surround} field={fieldSize(fieldType, pitch.area)} project={project} images={images} />}
    <UprightItems items={scene.items} project={project} pitchColor={pitch.color} orientation={pitch.orientation} images={images} field={fieldSize(fieldType, pitch.area)} />
    </>
  )).finally(release)
  out.getContext('2d')?.drawImage(overlay, 0, 0)
  return out
}

/** Draws Konva content into a canvas of the given size, off screen. */
export async function renderOffscreen(width: number, height: number, content: ReactNode): Promise<HTMLCanvasElement> {
  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-100000px'
  container.style.top = '0'
  document.body.appendChild(container)
  const root = createRoot(container)
  try {
    const stage = await new Promise<Konva.Stage>((resolve) => {
      root.render(
        <Stage
          width={width}
          height={height}
          listening={false}
          ref={(node) => {
            if (node) resolve(node)
          }}
        >
          <Layer>{content}</Layer>
        </Stage>,
      )
    })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return stage.toCanvas({ pixelRatio: 1 })
  } finally {
    root.unmount()
    container.remove()
  }
}
