// Footnote at the bottom right of every graphic, e.g. "jfangm 29.11.2026": the text is set
// once on this device for all drills, the date is the drill's day of the last change.

import { create } from 'zustand'

const STORAGE_KEY = 'trainingsplaner.footnote'

export const MIN_FOOTNOTE_OPACITY = 0.1
export const DEFAULT_FOOTNOTE_OPACITY = 0.5

export type FootnoteSize = 'small' | 'medium' | 'large'
export type FootnotePosition = 'bottomRight' | 'bottomLeft' | 'topRight' | 'topLeft' | 'custom'

export const FOOTNOTE_SIZES: { key: FootnoteSize; name: string; factor: number }[] = [
  { key: 'small', name: 'Klein', factor: 0.8 },
  { key: 'medium', name: 'Mittel', factor: 1 },
  { key: 'large', name: 'Groß', factor: 1.5 },
]

export const FOOTNOTE_POSITIONS: { key: FootnotePosition; name: string }[] = [
  { key: 'bottomRight', name: 'Unten rechts' },
  { key: 'bottomLeft', name: 'Unten links' },
  { key: 'topRight', name: 'Oben rechts' },
  { key: 'topLeft', name: 'Oben links' },
  { key: 'custom', name: 'Frei (ziehen)' },
]

/** Free place: centre of the text as a share (0–1) of the picture width and height. */
export interface FootnotePlace {
  fx: number
  fy: number
}
export const clampShare = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 1000) / 1000)) : 0.5)
/** Where a corner lies as a free place (start of dragging). */
export function cornerPlace(position: FootnotePosition): FootnotePlace {
  return { fx: position === 'bottomLeft' || position === 'topLeft' ? 0.1 : 0.9, fy: position === 'topLeft' || position === 'topRight' ? 0.05 : 0.95 }
}

export interface FootnoteSettings {
  /** e.g. the author's short name; empty = no footnote */
  text: string
  /** Adds the drill's day of the last change */
  showDate: boolean
  /** 0.1 … 1 */
  opacity: number
  size: FootnoteSize
  position: FootnotePosition
  /** Free place (only with position `custom`) */
  fx: number
  fy: number
  /** Leaning back, 0–80 degrees (0 = upright) */
  tilt: number
}

export const MAX_FOOTNOTE_TILT = 80
export const DEFAULT_FOOTNOTE: FootnoteSettings = { text: '', showDate: true, opacity: DEFAULT_FOOTNOTE_OPACITY, size: 'medium', position: 'bottomRight', fx: 0.9, fy: 0.95, tilt: 0 }

export function clampFootnoteTilt(value: number): number {
  return Number.isFinite(value) ? Math.min(MAX_FOOTNOTE_TILT, Math.max(0, Math.round(value / 5) * 5)) : 0
}

/** Height factor of a leaning footnote: it looks lower the more it leans back. */
export const footnoteLean = (tilt: number) => Math.cos((clampFootnoteTilt(tilt) * Math.PI) / 180)

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FOOTNOTE_OPACITY
  return Math.min(1, Math.max(MIN_FOOTNOTE_OPACITY, Math.round(value * 100) / 100))
}

/** Validates stored settings; unknown or broken parts fall back to the defaults. */
export function parseFootnoteSettings(value: unknown): FootnoteSettings {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_FOOTNOTE }
  const v = value as Record<string, unknown>
  return {
    text: typeof v.text === 'string' ? v.text.slice(0, 80) : DEFAULT_FOOTNOTE.text,
    showDate: typeof v.showDate === 'boolean' ? v.showDate : DEFAULT_FOOTNOTE.showDate,
    opacity: typeof v.opacity === 'number' ? clampOpacity(v.opacity) : DEFAULT_FOOTNOTE.opacity,
    size: FOOTNOTE_SIZES.some((s) => s.key === v.size) ? (v.size as FootnoteSize) : DEFAULT_FOOTNOTE.size,
    position: FOOTNOTE_POSITIONS.some((p) => p.key === v.position) ? (v.position as FootnotePosition) : DEFAULT_FOOTNOTE.position,
    fx: typeof v.fx === 'number' ? clampShare(v.fx) : DEFAULT_FOOTNOTE.fx,
    fy: typeof v.fy === 'number' ? clampShare(v.fy) : DEFAULT_FOOTNOTE.fy,
    tilt: typeof v.tilt === 'number' ? clampFootnoteTilt(v.tilt) : 0,
  }
}

function load(): FootnoteSettings {
  try {
    return parseFootnoteSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return { ...DEFAULT_FOOTNOTE }
  }
}

interface FootnoteStore extends FootnoteSettings {
  change: (change: Partial<FootnoteSettings>) => void
}

export const useFootnoteStore = create<FootnoteStore>((set, get) => ({
  ...load(),
  change: (change) => {
    set(change)
    const { text, showDate, opacity, size, position, fx, fy, tilt } = get()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ text, showDate, opacity, size, position, fx, fy, tilt }))
    } catch {
      // Storage full or blocked: the setting only lasts until the page is reloaded.
    }
  },
}))

/** "2026-11-29" → "29.11.2026" */
function germanDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return match ? `${match[3]}.${match[2]}.${match[1]}` : ''
}

/** Text of the footnote for a drill; empty when there is none. */
export function footnoteText(
  settings: Pick<FootnoteSettings, 'text' | 'showDate'>,
  drill: { changedAt?: string; hideFootnote?: boolean },
): string {
  const text = settings.text.trim()
  if (!text || drill.hideFootnote) return ''
  const date = settings.showDate && drill.changedAt ? germanDate(drill.changedAt) : ''
  return date ? `${text} ${date}` : text
}

/** Footnote color: white on the pitch, dark on a white pitch. */
export function footnoteColor(onWhitePitch: boolean): string {
  return onWhitePitch ? '#1f2937' : '#ffffff'
}

/** Font size in pixels for an image of this size (readable, but small; "Mittel" = the earlier size). */
export function footnoteFontSize(width: number, height: number, size: FootnoteSize = 'medium'): number {
  const factor = FOOTNOTE_SIZES.find((s) => s.key === size)?.factor ?? 1
  return Math.max(Math.round(11 * Math.min(1, factor)), Math.round((Math.min(width, height * 1.5) / 75) * factor))
}

export const isTop = (position: FootnotePosition) => position === 'topRight' || position === 'topLeft'
export const isLeft = (position: FootnotePosition) => position === 'bottomLeft' || position === 'topLeft'

/** A footnote ready to draw: text and how it looks. */
export interface FootnoteStamp {
  text: string
  opacity: number
  size: FootnoteSize
  position: FootnotePosition
  fx?: number
  fy?: number
  tilt?: number
}

/** Writes the footnote into a corner of a finished image (PNG, PDF, video frame). */
export function stampFootnote(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  footnote: FootnoteStamp,
  onWhitePitch: boolean,
  /** Height of a caption band at the bottom (px); a footnote at the bottom sits above it */
  bottomOffset = 0,
): void {
  if (!footnote.text) return
  const fontSize = footnoteFontSize(width, height, footnote.size)
  const margin = Math.round(fontSize * 0.8)
  const top = isTop(footnote.position)
  const left = isLeft(footnote.position)
  ctx.save()
  ctx.globalAlpha = clampOpacity(footnote.opacity)
  ctx.fillStyle = footnoteColor(onWhitePitch)
  ctx.font = `${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
  if (footnote.position === 'custom') {
    // Free place: centre of the text in the picture above the caption band, like on the screen.
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.translate(clampShare(footnote.fx ?? 0.9) * width, clampShare(footnote.fy ?? 0.95) * (height - bottomOffset))
    ctx.scale(1, footnoteLean(footnote.tilt ?? 0))
    ctx.fillText(footnote.text, 0, 0)
    ctx.restore()
    return
  }
  ctx.textAlign = left ? 'left' : 'right'
  // Drawn from its foot line, so leaning back squeezes it towards the foot.
  ctx.textBaseline = 'bottom'
  ctx.translate(left ? margin : width - margin, top ? margin + fontSize : height - margin - bottomOffset)
  ctx.scale(1, footnoteLean(footnote.tilt ?? 0))
  ctx.fillText(footnote.text, 0, 0)
  ctx.restore()
}

/** The footnote of the drill in the editor, ready for an export; null when there is none. */
export function currentFootnote(drill: { changedAt?: string; hideFootnote?: boolean }): FootnoteStamp | null {
  const settings = useFootnoteStore.getState()
  const text = footnoteText(settings, drill)
  return text ? { text, opacity: settings.opacity, size: settings.size, position: settings.position, fx: settings.fx, fy: settings.fy, tilt: settings.tilt } : null
}
