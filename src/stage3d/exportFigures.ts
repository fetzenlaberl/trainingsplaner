// Picture (PNG) and video (MP4) of the 3D figure view. Both are drawn in an own, invisible 3D view
// with the camera of the visible one, frame by frame through renderAt. The video goes through
// WebCodecs and mp4-muxer; without WebCodecs the invisible view is recorded in real time
// (MediaRecorder, as the flat video in src/video/) and turned into MP4 by the existing converter.

import { captionAt, stampCaption } from '../animation/caption'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { pickMimeType, VIDEO_FPS, extensionFor } from '../video/plan'
import type { VideoProgress } from '../video/exportVideo'
import { FIGURE_VIDEO_BITRATE, FIGURE_VIDEO_HEIGHT, FIGURE_VIDEO_WIDTH, figureFrameTimes, pictureSize } from './framePlan'
import type { SignSource } from './signs'
import type { CameraPose, CameraView, Stage3d, Stage3dDrill, StageOptions } from './figuresStage'

export interface FigureExportInput {
  drill: Stage3dDrill & { title: string }
  settings: StageOptions
  /** Camera of the visible view; with 'frei' the pose is taken over */
  camera: CameraView
  pose: CameraPose | null
  /** Playback speed (the video runs at this speed, like the flat video) */
  speed: number
  /** Draws the texts and pictures of the drill */
  drawSign?: SignSource
}

/** Thrown when a picture or video cannot be created; the message is shown to the user. */
export class FiguresExportError extends Error {}

const abortError = () => new DOMException('Abgebrochen', 'AbortError')
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** An invisible 3D view of this size with the drill, settings and camera of the input. */
async function offscreenStage(input: FigureExportInput, width: number, height: number) {
  const mod = await import('./figuresStage')
  await mod.loadStageAssets()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const stage = mod.createStage3d(canvas, { drawSign: input.drawSign }, 'export')
  stage.setOptions(input.settings)
  stage.resize(width, height)
  stage.setDrill(input.drill)
  if (input.camera === 'frei' && input.pose) stage.setCameraPose(input.pose)
  else stage.setView(input.camera === 'frei' ? 'seite' : input.camera, false)
  await stage.signsReady()
  return { stage, canvas }
}

/** Draws one frame: the 3D picture and the caption of the scene shown at this time. */
function composeFrame(stage: Stage3d, glCanvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, drill: Stage3dDrill, timeMs: number) {
  stage.renderAt(timeMs)
  const { width, height } = ctx.canvas
  ctx.drawImage(glCanvas, 0, 0, width, height)
  const timeline = stage.durations().timeline
  const caption = captionAt(drill.scenes, 0, Math.min(timeMs, timeline))
  if (caption) stampCaption(ctx, width, height, caption)
}

function canvas2d(width: number, height: number) {
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')
  if (!ctx) throw new FiguresExportError('Zeichnen ist in diesem Browser nicht möglich.')
  return { out, ctx }
}

/** Saves the current place of the drill as a PNG (aspect of the visible view). */
export async function exportFiguresPicture(input: FigureExportInput, timeMs: number, aspect: number): Promise<void> {
  const { width, height } = pictureSize(aspect)
  const { stage, canvas } = await offscreenStage(input, width, height)
  try {
    const { out, ctx } = canvas2d(width, height)
    composeFrame(stage, canvas, ctx, input.drill, timeMs)
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'))
    if (!blob) throw new FiguresExportError('Das Bild konnte nicht erstellt werden.')
    downloadBlob(blob, `${fileNameFromTitle(input.drill.title)} 3D.png`)
  } finally {
    stage.dispose()
  }
}

/** Creates the video of the whole drill (with outro) and downloads it as MP4. */
export async function exportFiguresVideo(input: FigureExportInput, onProgress: (progress: VideoProgress) => void, signal: AbortSignal): Promise<void> {
  const width = FIGURE_VIDEO_WIDTH, height = FIGURE_VIDEO_HEIGHT
  const { stage, canvas } = await offscreenStage(input, width, height)
  try {
    const times = figureFrameTimes(stage.durations().motion, input.speed)
    const { out, ctx } = canvas2d(width, height)
    const draw = (t: number) => composeFrame(stage, canvas, ctx, input.drill, t)
    const encoded = await encodeWithWebCodecs(times, out, draw, width, height, onProgress, signal)
    let blob = encoded ?? (await recordInRealTime(times, out, draw, onProgress, signal))
    if (blob.type !== 'video/mp4') {
      onProgress({ phase: 'preparing' })
      const { convertToMp4 } = await import('../video/convertToMp4')
      blob = await convertToMp4(
        blob,
        {
          onLoaded: () => onProgress({ phase: 'converting', progress: 0 }),
          onProgress: (progress) => onProgress({ phase: 'converting', progress }),
        },
        signal,
      )
    }
    downloadBlob(blob, `${fileNameFromTitle(input.drill.title)} 3D.mp4`)
  } finally {
    stage.dispose()
  }
}

/** H.264 (or VP9) in MP4 frame by frame; null when the browser has no fitting encoder. */
async function encodeWithWebCodecs(
  times: number[],
  out: HTMLCanvasElement,
  draw: (t: number) => void,
  width: number,
  height: number,
  onProgress: (progress: VideoProgress) => void,
  signal: AbortSignal,
): Promise<Blob | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null
  const fps = VIDEO_FPS
  let config: VideoEncoderConfig | null = null
  let codec: 'avc' | 'vp9' = 'avc'
  for (const c of ['avc1.640032', 'avc1.640028', 'avc1.4d0028', 'avc1.42002a']) {
    const q: VideoEncoderConfig = { codec: c, width, height, bitrate: FIGURE_VIDEO_BITRATE, framerate: fps }
    try {
      if ((await VideoEncoder.isConfigSupported(q)).supported) { config = q; break }
    } catch { /* try the next one */ }
  }
  if (!config) {
    const q: VideoEncoderConfig = { codec: 'vp09.00.41.08', width, height, bitrate: FIGURE_VIDEO_BITRATE, framerate: fps }
    try {
      if ((await VideoEncoder.isConfigSupported(q)).supported) { config = q; codec = 'vp9' }
    } catch { /* no encoder */ }
  }
  if (!config) return null
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer')
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec, width, height, frameRate: fps }, fastStart: 'in-memory' })
  let failure: unknown = null
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e } })
  encoder.configure(config)
  try {
    for (let i = 0; i < times.length; i++) {
      if (failure) throw failure
      if (signal.aborted) throw abortError()
      draw(times[i])
      const frame = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) })
      encoder.encode(frame, { keyFrame: i % 60 === 0 })
      frame.close()
      while (encoder.encodeQueueSize > 6) await pause(4)
      if (i % 3 === 0) {
        onProgress({ phase: 'recording', progress: i / times.length })
        await pause(0)
      }
    }
    await encoder.flush()
    if (failure) throw failure
    muxer.finalize()
    return new Blob([muxer.target.buffer], { type: 'video/mp4' })
  } finally {
    if (encoder.state !== 'closed') encoder.close()
  }
}

/** Without WebCodecs: plays the frames in real time into MediaRecorder (WebM or MP4). */
async function recordInRealTime(
  times: number[],
  out: HTMLCanvasElement,
  draw: (t: number) => void,
  onProgress: (progress: VideoProgress) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') throw new FiguresExportError('Dieser Browser kann keine Videos aufnehmen.')
  const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type))
  if (!mimeType) throw new FiguresExportError('Dieser Browser kann keine Videos aufnehmen.')
  draw(times[0])
  const stream = out.captureStream(VIDEO_FPS)
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: FIGURE_VIDEO_BITRATE })
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
    })
    recorder.start(250)
    const lengthMs = (times.length / VIDEO_FPS) * 1000
    const start = performance.now()
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) {
          reject(abortError())
          return
        }
        const elapsed = performance.now() - start
        draw(times[Math.min(times.length - 1, Math.floor((elapsed / 1000) * VIDEO_FPS))])
        onProgress({ phase: 'recording', progress: Math.min(elapsed / lengthMs, 1) })
        if (elapsed >= lengthMs) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }).finally(() => {
      if (recorder.state !== 'inactive') recorder.stop()
    })
    await stopped
    return new Blob(chunks, { type: extensionFor(mimeType) === 'mp4' ? 'video/mp4' : 'video/webm' })
  } finally {
    stream.getTracks().forEach((track) => track.stop())
  }
}
