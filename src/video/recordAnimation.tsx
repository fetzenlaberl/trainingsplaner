import type { MotionOptions } from '../animation/stepTiming'
import { stampFootnote, type FootnoteStamp } from '../settings/footnote'
import { captionAt, sceneNumberAt, stampCaption } from '../animation/caption'
import { stampTitleCards, titleCardShownIn } from '../animation/titleCard'
import type Konva from 'konva'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Layer, Stage } from 'react-konva'
import { frameAt, totalDuration } from '../animation/interpolate'
import { FieldView } from '../components/FieldView'
import { groundItems, UprightItems } from '../components/UprightItems'
import { StadiumUpright } from '../components/StadiumUpright'
import { cameraDistance, DISTANCE_FACTOR } from '../perspective/perspective'
import { makeProjector } from '../perspective/upright'
import { fieldSize, getViewport, type FieldType, type Rect } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import { drawWarped } from '../perspective/warpCanvas'
import { hasDepth, type PitchStyle } from '../field/pitchStyle'
import type { Camera, Scene, TitleCard } from '../model/types'
import { cameraAt, sceneCamera, viewOf } from '../perspective/camera'
import { realFigureOf } from '../realfigures/figureList'
import { flatFigureSpecs, holdFigures, uprightFigureSpecs, type FigureSpec } from '../realfigures/figureImages'
import {
  animationTimeAt,
  pickMimeType,
  recordingLength,
  VIDEO_BITRATE,
  VIDEO_FPS,
  videoFrameSize,
  videoSize,
} from './plan'

/** Background around the pitch in 3D frames. */
const VIDEO_BACKGROUND = '#0f172a'

/** Thrown when a video cannot be created; the message is shown to the user. */
export class VideoExportError extends Error {}

interface RecordOptions {
  fieldType: FieldType
  pitch: PitchStyle
  scenes: Scene[]
  /** Imported pictures of the drill */
  images: Record<string, string>
  speed: number
  /** Base camera of the drill; scenes with an own camera override it, the view glides between them */
  camera: Camera
  /** How movements are timed inside a scene ("Schritte nacheinander") */
  motion?: MotionOptions
  /** The footnote (text, opacity, size, corner), or null */
  footnote?: FootnoteStamp | null
  /** Title card in the top left corner with the drill's title (the scene caption becomes its subtitle) */
  titleCard?: { card: TitleCard; title: string } | null
  /** The scenes are the steps of a single scene: title cards count them all as scene 1 */
  oneScene?: boolean
  /** Only this part of the field (meters in view coordinates; flat view only) */
  crop?: Rect
  /** Called with 0..1 */
  onProgress: (progress: number) => void
  signal: AbortSignal
}

/**
 * Plays the animation in an off-screen canvas and records it in real time
 * with canvas.captureStream + MediaRecorder.
 */
export async function recordAnimation({
  fieldType,
  pitch,
  scenes,
  images,
  speed,
  camera,
  motion = {},
  footnote = null,
  titleCard = null,
  oneScene = false,
  crop,
  onProgress,
  signal,
}: RecordOptions): Promise<{ blob: Blob; mimeType: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new VideoExportError('Dieser Browser kann keine Videos aufnehmen.')
  }
  const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type))
  if (!mimeType) throw new VideoExportError('Dieser Browser unterstützt kein passendes Videoformat.')

  const animationMs = totalDuration(scenes)
  const lengthMs = recordingLength(animationMs, speed)
  const viewport = getViewport(fieldType, pitch.area, pitch.surround)
  const view = viewRect(viewport, pitch.orientation)
  const shown = crop ?? view
  const { width, height, pxPerMeter } = videoSize(shown)

  // Recording canvas: the Konva layer is copied into it, independent of the screen's pixel ratio.
  // The size stays the same for the whole video; it fits the largest view of all scene cameras.
  const outputSize = videoFrameSize(width, height, scenes.map((scene) => viewOf(sceneCamera(scene, camera))))
  const output = document.createElement('canvas')
  output.width = outputSize.width
  output.height = outputSize.height
  const ctx = output.getContext('2d')
  if (!ctx) throw new VideoExportError('Die Zeichenfläche für das Video konnte nicht erstellt werden.')

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-100000px'
  container.style.top = '0'
  document.body.appendChild(container)
  const root = createRoot(container)
  let stage: Konva.Stage | null = null
  let uprightStage: Konva.Stage | null = null

  /** Everything about the view at one moment; `project` only in perspective */
  const viewAt = (time: number) => {
    // Camera of this moment; in perspective, standing items are drawn upright on top of the tilted ground.
    const { tilt, turn, distance } = cameraAt(scenes, camera, 0, time)
    // The flat picture shows exactly the visible field area, so the drill's own distance refers to it.
    const dist = cameraDistance(width, height, distance ?? DISTANCE_FACTOR)
    const project =
      tilt === null
        ? null
        : makeProjector(
            { viewport, orientation: pitch.orientation, scale: pxPerMeter, offsetX: 0, offsetY: 0, width, height },
            tilt,
            outputSize.width,
            outputSize.height,
            turn,
            dist,
          )
    return { tilt, turn, dist, project }
  }

  // Realistic figures: every picture the video will show is ready before the recording starts.
  const figureSpecs = new Map<string, FigureSpec>()
  if (scenes.some((scene) => scene.items.some((i) => realFigureOf(i)))) {
    for (let time = 0; time <= animationMs; time += 1000 / VIDEO_FPS) {
      const { items } = frameAt(scenes, time, motion)
      const { project } = viewAt(time)
      for (const spec of project ? uprightFigureSpecs(items, project) : flatFigureSpecs(items, pitch.orientation)) figureSpecs.set(spec.key, spec)
    }
    for (const spec of flatFigureSpecs(scenes[scenes.length - 1].items, pitch.orientation)) figureSpecs.set(spec.key, spec)
  }

  const drawFrame = (time: number) => {
    const frame = frameAt(scenes, time, motion)
    const { tilt, turn, dist, project } = viewAt(time)
    flushSync(() =>
      root.render(
        <>
        <Stage
          width={width}
          height={height}
          listening={false}
          ref={(node) => {
            stage = node
          }}
        >
          <Layer>
            <FieldView
              fieldType={fieldType}
              pitch={pitch}
              items={project ? groundItems(frame.items) : frame.items}
              spots={frame.items}
              lines={frame.lines}
              zones={frame.zones}
              viewport={viewport}
              scale={pxPerMeter}
              offsetX={(view.x - shown.x) * pxPerMeter}
              offsetY={(view.y - shown.y) * pxPerMeter}
              interactive={false}
              images={images}
            />
          </Layer>
        </Stage>
        {project && (
          <Stage
            width={outputSize.width}
            height={outputSize.height}
            listening={false}
            ref={(node) => {
              uprightStage = node
            }}
          >
            <Layer>
              {(pitch.surround?.kind === 'stadium' || pitch.surround?.kind === 'arena') && <StadiumUpright surround={pitch.surround} field={fieldSize(fieldType, pitch.area)} project={project} images={images} />}
              <UprightItems items={frame.items} project={project} pitchColor={pitch.color} orientation={pitch.orientation} images={images} field={fieldSize(fieldType, pitch.area)} />
            </Layer>
          </Stage>
        )}
        </>,
      ),
    )
    const layer = stage?.getLayers()[0]
    if (!layer) return
    layer.draw()
    ctx.fillStyle = VIDEO_BACKGROUND
    ctx.fillRect(0, 0, output.width, output.height)
    if (tilt === null) {
      // Flat: centered in the frame (the frame may be higher when other scenes show more in 3D).
      ctx.drawImage(layer.getNativeCanvasElement(), (output.width - width) / 2, (output.height - height) / 2, width, height)
    } else {
      drawWarped(ctx, layer.getNativeCanvasElement(), tilt, output.width, output.height, turn, dist, { depth: hasDepth(pitch) })
      const upright = (uprightStage as Konva.Stage | null)?.getLayers()[0]
      if (upright) {
        upright.draw()
        ctx.drawImage(upright.getNativeCanvasElement(), 0, 0, output.width, output.height)
      }
    }
    // The caption changes with the scenes; the footnote sits above its band.
    const caption = captionAt(scenes, 0, time)
    const sceneNumber = oneScene ? 1 : sceneNumberAt(scenes, 0, time)
    // With a title card the caption is its subtitle instead of the band at the bottom.
    if (titleCard) stampTitleCards(ctx, output.width, output.height, titleCard.card, titleCard.title, caption, sceneNumber)
    const band = caption && !titleCardShownIn(titleCard?.card, sceneNumber) ? stampCaption(ctx, output.width, output.height, caption) : 0
    if (footnote) stampFootnote(ctx, output.width, output.height, footnote, pitch.color === 'white', band)
  }

  const releaseFigures = await holdFigures([...figureSpecs.values()])
  const stream = output.captureStream(VIDEO_FPS)
  try {
    drawFrame(0)
    // Give react-konva one frame to finish creating all nodes, then draw again.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    drawFrame(0)

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: VIDEO_BITRATE })
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
    })

    recorder.start(250)
    const start = performance.now()
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) {
          reject(new DOMException('Abgebrochen', 'AbortError'))
          return
        }
        const elapsed = performance.now() - start
        drawFrame(animationTimeAt(elapsed, animationMs, speed))
        onProgress(Math.min(elapsed / lengthMs, 1))
        if (elapsed >= lengthMs) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }).finally(() => {
      if (recorder.state !== 'inactive') recorder.stop()
    })
    await stopped

    return { blob: new Blob(chunks, { type: mimeType.split(';')[0] }), mimeType }
  } finally {
    releaseFigures()
    stream.getTracks().forEach((track) => track.stop())
    root.unmount()
    container.remove()
  }
}
