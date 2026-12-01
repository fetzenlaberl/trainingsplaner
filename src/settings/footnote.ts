// Footnote at the bottom right of every graphic, e.g. "jfangm 29.11.2026": the text is set
// once on this device for all drills, the date is the drill's day of the last change.

import { create } from 'zustand'

const STORAGE_KEY = 'trainingsplaner.footnote'

export const MIN_FOOTNOTE_OPACITY = 0.1
export const DEFAULT_FOOTNOTE_OPACITY = 0.5

export interface FootnoteSettings {
  /** e.g. the author's short name; empty = no footnote */
  text: string
  /** Adds the drill's day of the last change */
  showDate: boolean
  /** 0.1 … 1 */
  opacity: number
}

export const DEFAULT_FOOTNOTE: FootnoteSettings = { text: '', showDate: true, opacity: DEFAULT_FOOTNOTE_OPACITY }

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
    const { text, showDate, opacity } = get()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ text, showDate, opacity }))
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

/** Font size in pixels for an image of this size (readable, but small). */
export function footnoteFontSize(width: number, height: number): number {
  return Math.max(11, Math.round(Math.min(width, height * 1.5) / 75))
}

/** Writes the footnote into the bottom right corner of a finished image (PNG, PDF, video frame). */
export function stampFootnote(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  opacity: number,
  onWhitePitch: boolean,
  /** Height of a caption band at the bottom (px); the footnote sits above it */
  bottomOffset = 0,
): void {
  if (!text) return
  const fontSize = footnoteFontSize(width, height)
  const margin = Math.round(fontSize * 0.8)
  ctx.save()
  ctx.globalAlpha = clampOpacity(opacity)
  ctx.fillStyle = footnoteColor(onWhitePitch)
  ctx.font = `${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.fillText(text, width - margin, height - margin - bottomOffset)
  ctx.restore()
}

/** The footnote of the drill in the editor, ready for an export; null when there is none. */
export function currentFootnote(drill: { changedAt?: string; hideFootnote?: boolean }): { text: string; opacity: number } | null {
  const settings = useFootnoteStore.getState()
  const text = footnoteText(settings, drill)
  return text ? { text, opacity: settings.opacity } : null
}
