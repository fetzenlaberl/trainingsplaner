// Scene captions: one line of text per scene (e.g. "1. Pass in die Tiefe"), shown in a band at the
// bottom of the pitch while playing, in PNG/PDF and in the video. The same wrapping is used on
// screen and in exported images, so both look alike.

import type { Scene } from '../model/types'
import { locateTime } from './interpolate'

export const MAX_CAPTION_LENGTH = 200
/** At most two lines; longer captions end with "…". */
export const MAX_CAPTION_LINES = 2

/** One line, no surrounding spaces, at most MAX_CAPTION_LENGTH characters. */
export function cleanCaption(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_CAPTION_LENGTH)
}

/**
 * Caption to show: of the scene being played (from its start until the next scene begins),
 * or of the selected scene when nothing plays. Empty when there is none.
 */
/** 1-based number of the scene shown at this time (or the current scene when not playing). */
export function sceneNumberAt(scenes: Scene[], sceneIndex: number, time: number | null): number {
  return (time === null ? sceneIndex : locateTime(scenes, time).index) + 1
}

export function captionAt(scenes: Scene[], sceneIndex: number, time: number | null): string {
  const index = time === null ? sceneIndex : locateTime(scenes, time).index
  return scenes[index]?.caption ?? ''
}

/** Font size in pixels for a picture of this size (clearly readable, larger than the footnote). */
export function captionFontSize(width: number, height: number): number {
  return Math.max(13, Math.round(Math.min(width, height * 1.5) / 40))
}

/** Breaks the caption into at most MAX_CAPTION_LINES lines that fit `maxWidth` (measured by `measure`). */
export function wrapCaption(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const words = text.split(' ').filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]
    if (measure(next) <= maxWidth || !line) {
      line = next
      continue
    }
    lines.push(line)
    line = words[i]
    if (lines.length === MAX_CAPTION_LINES) {
      line = ''
      break
    }
  }
  if (line) lines.push(line)
  if (lines.length > MAX_CAPTION_LINES || lines.join(' ').length < words.join(' ').length) {
    // Too long: cut the last line and end it with an ellipsis.
    const kept = lines.slice(0, MAX_CAPTION_LINES)
    let last = kept[kept.length - 1]
    while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1).trimEnd()
    kept[kept.length - 1] = `${last}…`
    return kept
  }
  return lines
}

/** Size of the caption band for a picture: lines, font size, padding and the total height in pixels. */
export interface CaptionBand {
  lines: string[]
  fontSize: number
  padding: number
  height: number
}

/** Band for a picture of width × height; `fontSize` can be given when the band is narrower than the picture (zoom). */
export function captionBand(
  text: string,
  width: number,
  height: number,
  measure: (s: string, fontSize: number) => number,
  fontSize = captionFontSize(width, height),
): CaptionBand | null {
  if (!text) return null
  const padding = Math.round(fontSize * 0.45)
  const lines = wrapCaption(text, width - padding * 4, (s) => measure(s, fontSize))
  const lineHeight = Math.round(fontSize * 1.25)
  return { lines, fontSize, padding, height: lines.length * lineHeight + padding * 2 }
}

export const CAPTION_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'
export const CAPTION_BACKGROUND = 'rgba(15, 23, 42, 0.78)'

/** Writes the caption band at the bottom of a finished picture; returns its height in pixels (0 = none). */
export function stampCaption(ctx: CanvasRenderingContext2D, width: number, height: number, text: string): number {
  const measure = (s: string, fontSize: number) => {
    ctx.font = `600 ${fontSize}px ${CAPTION_FONT}`
    return ctx.measureText(s).width
  }
  ctx.save()
  const band = captionBand(text, width, height, measure)
  if (!band) {
    ctx.restore()
    return 0
  }
  const lineHeight = Math.round(band.fontSize * 1.25)
  ctx.fillStyle = CAPTION_BACKGROUND
  ctx.fillRect(0, height - band.height, width, band.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 ${band.fontSize}px ${CAPTION_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  band.lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, height - band.height + band.padding + lineHeight * (i + 0.5))
  })
  ctx.restore()
  return band.height
}
