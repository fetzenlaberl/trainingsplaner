// Which drill time every frame of a 3D figure video shows (no three.js, tested). The video is drawn
// frame by frame, not recorded in real time, so it has no stutter on slow devices.

import { HOLD_END_MS, HOLD_START_MS, VIDEO_FPS } from '../video/plan'

/** Size of a 3D figure video (landscape 16:9). */
export const FIGURE_VIDEO_WIDTH = 1920
export const FIGURE_VIDEO_HEIGHT = 1080
export const FIGURE_VIDEO_BITRATE = 12_000_000
/** Longer side of a 3D figure picture (PNG) in pixels. */
export const FIGURE_PICTURE_SIZE = 2400

/**
 * Drill time (ms) of every frame: a still start, the whole motion at the chosen speed – the
 * timeline and the outro after the last scene (motionMs ≥ timelineMs) – and a still end.
 */
export function figureFrameTimes(motionMs: number, speed: number, fps = VIDEO_FPS): number[] {
  const step = (1000 / fps) * (speed > 0 ? speed : 1)
  const times: number[] = []
  const hold = (ms: number, t: number) => {
    for (let i = 0; i < Math.round((ms / 1000) * fps); i++) times.push(t)
  }
  hold(HOLD_START_MS, 0)
  const end = Math.max(0, motionMs)
  const moving = Math.ceil(end / step)
  for (let i = 0; i <= moving; i++) times.push(Math.min(end, i * step))
  hold(HOLD_END_MS, end)
  return times
}

/** Size of a picture with the given aspect (width / height), the longer side `longSide`, both even. */
export function pictureSize(aspect: number, longSide = FIGURE_PICTURE_SIZE): { width: number; height: number } {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
  return a >= 1 ? { width: even(longSide), height: even(longSide / a) } : { width: even(longSide * a), height: even(longSide) }
}
