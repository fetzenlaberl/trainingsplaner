import type { CardLook, InfoCard, TitleCard } from '../model/types'
import { CAPTION_FONT } from './caption'

// Title card ("Titelkarte") and info cards ("Unterkarten") over the picture and the video:
// the title card has a small kicker line in the accent color, the title of the drill in big
// letters with an accent dot, a short accent bar and the caption of the scene as subtitle;
// an info card has a heading in the accent color and a short text. Every card can be placed,
// turned, sized, colored, hidden or limited to some scenes. Own layout, drawn on a canvas,
// so the editor, exported pictures and videos look the same.

export const TITLE_CARD_ACCENTS: { value: string; name: string }[] = [
  { value: '#38bdf8', name: 'Hellblau' },
  { value: '#f472b6', name: 'Pink' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#22c55e', name: 'Grün' },
  { value: '#f97316', name: 'Orange' },
  { value: '#ef4444', name: 'Rot' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#9ca3af', name: 'Grau' },
  { value: '#111827', name: 'Schwarz' },
]

/** Card backgrounds: dark slate (usual), greys, black, white and a few deep colors. */
export const CARD_BACKGROUNDS: { value: string; name: string }[] = [
  { value: '#0f172a', name: 'Dunkelblau-grau' },
  { value: '#000000', name: 'Schwarz' },
  { value: '#374151', name: 'Dunkelgrau' },
  { value: '#6b7280', name: 'Grau' },
  { value: '#d1d5db', name: 'Hellgrau' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#1e3a8a', name: 'Blau' },
  { value: '#14532d', name: 'Grün' },
  { value: '#7f1d1d', name: 'Rot' },
]

export const CARD_TEXT_COLORS: { value: string; name: string }[] = [
  { value: '#ffffff', name: 'Weiß' },
  { value: '#e5e7eb', name: 'Hellgrau' },
  { value: '#9ca3af', name: 'Grau' },
  { value: '#374151', name: 'Dunkelgrau' },
  { value: '#000000', name: 'Schwarz' },
]

export const DEFAULT_TITLE_CARD: TitleCard = { kicker: '', accent: TITLE_CARD_ACCENTS[0].value }
export const MAX_KICKER_LENGTH = 40
export const MAX_HEADING_LENGTH = 60
export const MAX_BODY_LENGTH = 400
export const MAX_INFO_CARDS = 8
export const MIN_CARD_SCALE = 0.4
export const MAX_CARD_SCALE = 3
const DEFAULT_BACKGROUND = '#0f172a'
const DEFAULT_OPACITY = 0.82
/** Most text lines of an info card */
const MAX_BODY_LINES = 10

const MONO = "'Courier New', Menlo, ui-monospace, monospace"

/** A new info card: placed in the top right area, below the cards already there. */
export function newInfoCard(id: string, existing: InfoCard[], accent: string): InfoCard {
  return { id, heading: 'Ziel', body: '', accent, x: 0.66, y: Math.min(0.8, 0.04 + existing.length * 0.16) }
}

/** Whether a card is shown in a scene (1-based number). */
export function cardShownIn(look: CardLook, sceneNumber: number): boolean {
  return !look.hidden && (!look.scenes || look.scenes.includes(sceneNumber))
}

/** Whether the title card itself is shown in the scene (then the caption is its subtitle, not a band). */
export function titleCardShownIn(card: TitleCard | null | undefined, sceneNumber: number): boolean {
  return !!card && cardShownIn(card, sceneNumber)
}

/** "#rrggbb" with an opacity as CSS rgba(). */
function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/** Shortens a line with "…" until it fits. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1).trimEnd()
  return `${cut}…`
}

/** Breaks text (with its own line breaks) into lines that fit, at most `max` lines. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, max: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ').filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (ctx.measureText(next).width <= maxWidth || !line) line = next
      else {
        lines.push(line)
        line = word
      }
    }
    lines.push(line)
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  if (lines.length > max) {
    const kept = lines.slice(0, max)
    kept[max - 1] = `${kept[max - 1]} …`
    return kept.map((l) => fit(ctx, l, maxWidth))
  }
  return lines.map((l) => fit(ctx, l, maxWidth))
}

/** Spaced capitals for the kicker line ("83-P9 · FUNCTION"). */
function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number): number {
  let at = x
  for (const ch of text) {
    ctx.fillText(ch, at, y)
    at += ctx.measureText(ch).width + spacing
  }
  return at - x
}

/** Where a card lies on the picture, in pixels (before turning around its middle). */
export interface CardBox {
  /** 'title' or the id of the info card */
  key: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

/** A measured card: its size and how to draw it at (0, 0). */
interface Laid {
  width: number
  height: number
  draw: () => void
}

/** Base text size of a picture of this size. */
const baseSize = (width: number, height: number) => Math.max(10, Math.min(width, height * 1.6) / 34)

/** Background of a card: fading to the right at the left edge (the original look), otherwise a rounded box. */
function drawBackground(ctx: CanvasRenderingContext2D, look: CardLook, width: number, height: number, base: number, fade: boolean) {
  const color = look.background ?? DEFAULT_BACKGROUND
  const alpha = look.opacity ?? DEFAULT_OPACITY
  if (alpha <= 0) return
  if (fade) {
    const gradient = ctx.createLinearGradient(0, 0, width * 1.15, 0)
    gradient.addColorStop(0, rgba(color, alpha))
    gradient.addColorStop(0.75, rgba(color, alpha * 0.73))
    gradient.addColorStop(1, rgba(color, 0))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width * 1.15, height)
    return
  }
  ctx.fillStyle = rgba(color, alpha)
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, base * 0.35)
  ctx.fill()
}

function layTitleCard(ctx: CanvasRenderingContext2D, width: number, height: number, card: TitleCard, title: string, subtitle: string): Laid | null {
  const kicker = card.kicker.trim().toUpperCase()
  const name = title.trim()
  const sub = subtitle.trim()
  if (!kicker && !name) return null
  const base = baseSize(width, height) * (card.scale ?? 1)
  const pad = base * 0.9
  const maxWidth = width * 0.62 * Math.min(1.6, card.scale ?? 1)
  const kickerSize = base * 0.62
  const titleSize = base * 1.45
  const subSize = base * 0.75
  const textColor = card.text ?? '#ffffff'

  ctx.font = `700 ${titleSize}px ${CAPTION_FONT}`
  const titleText = name ? fit(ctx, name, maxWidth - titleSize * 0.4) : ''
  const titleWidth = titleText ? ctx.measureText(titleText).width + titleSize * 0.35 : 0
  ctx.font = `600 ${subSize}px ${CAPTION_FONT}`
  const subText = sub ? fit(ctx, sub, maxWidth) : ''
  const subWidth = subText ? ctx.measureText(subText).width : 0
  ctx.font = `700 ${kickerSize}px ${MONO}`
  const kickerSpacing = kickerSize * 0.35
  const kickerWidth = kicker ? [...kicker].reduce((w, ch) => w + ctx.measureText(ch).width + kickerSpacing, 0) : 0
  const boxWidth = Math.max(kickerWidth, titleWidth, subWidth) + pad * 2
  const rows = [kicker ? kickerSize * 1.7 : 0, titleText ? titleSize * 1.25 : 0, titleText ? base * 0.55 : 0, subText ? subSize * 1.6 : 0]
  const boxHeight = rows.reduce((a, b) => a + b, 0) + pad * 1.2
  // The original look: at the left edge, upright, usual background color, fading to the right.
  const fade = !card.x && !card.rotation && card.background === undefined

  return {
    width: boxWidth,
    height: boxHeight,
    draw: () => {
      drawBackground(ctx, card, boxWidth, boxHeight, base, fade)
      let y = pad * 0.6
      if (kicker) {
        y += kickerSize * 1.25
        ctx.font = `700 ${kickerSize}px ${MONO}`
        ctx.fillStyle = card.accent
        spaced(ctx, kicker, pad, y, kickerSpacing)
        y += kickerSize * 0.45
      }
      if (titleText) {
        y += titleSize * 1.05
        ctx.font = `700 ${titleSize}px ${CAPTION_FONT}`
        ctx.fillStyle = textColor
        ctx.fillText(titleText, pad, y)
        // Accent dot after the title and a short accent bar below it.
        const end = pad + ctx.measureText(titleText).width
        ctx.fillStyle = card.accent
        ctx.beginPath()
        ctx.arc(end + titleSize * 0.17, y - titleSize * 0.08, titleSize * 0.09, 0, Math.PI * 2)
        ctx.fill()
        y += titleSize * 0.2
        ctx.fillRect(pad, y + base * 0.1, Math.min(titleWidth, base * 4), Math.max(2, base * 0.12))
        y += base * 0.55
      }
      if (subText) {
        y += subSize * 1.15
        ctx.font = `600 ${subSize}px ${CAPTION_FONT}`
        ctx.fillStyle = textColor
        ctx.globalAlpha = 0.92
        ctx.fillText(subText, pad, y)
        ctx.globalAlpha = 1
      }
    },
  }
}

function layInfoCard(ctx: CanvasRenderingContext2D, width: number, height: number, card: InfoCard): Laid | null {
  const heading = card.heading.trim()
  const body = card.body.trim()
  if (!heading && !body) return null
  const base = baseSize(width, height) * (card.scale ?? 1)
  const pad = base * 0.75
  const headSize = base * 0.85
  const bodySize = base * 0.62
  const maxWidth = width * 0.3 * Math.min(1.6, card.scale ?? 1)
  ctx.font = `700 ${headSize}px ${CAPTION_FONT}`
  const headText = heading ? fit(ctx, heading, maxWidth) : ''
  const headWidth = headText ? ctx.measureText(headText).width : 0
  ctx.font = `500 ${bodySize}px ${CAPTION_FONT}`
  const lines = body ? wrap(ctx, body, maxWidth, MAX_BODY_LINES) : []
  const bodyWidth = Math.max(0, ...lines.map((l) => ctx.measureText(l).width))
  const bar = Math.max(2, base * 0.14)
  const gap = headText && lines.length ? base * 0.2 : 0
  const boxWidth = Math.max(headWidth, bodyWidth) + pad * 2 + bar
  const boxHeight = pad * 1.6 + (headText ? headSize * 1.25 : 0) + gap + lines.length * bodySize * 1.35
  const textColor = card.text ?? '#ffffff'
  return {
    width: boxWidth,
    height: boxHeight,
    draw: () => {
      drawBackground(ctx, card, boxWidth, boxHeight, base, false)
      ctx.fillStyle = card.accent
      ctx.fillRect(pad * 0.55, pad * 0.8, bar, boxHeight - pad * 1.6)
      const left = pad + bar
      let y = pad * 0.8
      if (headText) {
        y += headSize
        ctx.font = `700 ${headSize}px ${CAPTION_FONT}`
        ctx.fillStyle = card.accent
        ctx.fillText(headText, left, y)
        y += headSize * 0.25 + gap
      }
      ctx.font = `500 ${bodySize}px ${CAPTION_FONT}`
      ctx.fillStyle = textColor
      for (const line of lines) {
        y += bodySize * 1.35
        ctx.fillText(line, left, y - bodySize * 0.3)
      }
    },
  }
}

/** Measures all cards shown in the scene; with `draw` it paints each one placed and turned. */
function eachCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: TitleCard,
  title: string,
  subtitle: string,
  sceneNumber: number,
  draw: boolean,
): CardBox[] {
  const entries: { key: string; look: CardLook; laid: Laid | null }[] = []
  if (cardShownIn(card, sceneNumber)) entries.push({ key: 'title', look: card, laid: layTitleCard(ctx, width, height, card, title, subtitle) })
  for (const info of card.cards ?? []) {
    if (cardShownIn(info, sceneNumber)) entries.push({ key: info.id, look: info, laid: layInfoCard(ctx, width, height, info) })
  }
  const boxes: CardBox[] = []
  for (const { key, look, laid } of entries) {
    if (!laid) continue
    const box = { key, x: (look.x ?? 0) * width, y: (look.y ?? 0) * height, width: laid.width, height: laid.height, rotation: look.rotation ?? 0 }
    boxes.push(box)
    if (!draw) continue
    ctx.save()
    ctx.translate(box.x + box.width / 2, box.y + box.height / 2)
    ctx.rotate((box.rotation * Math.PI) / 180)
    ctx.translate(-box.width / 2, -box.height / 2)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    laid.draw()
    ctx.restore()
  }
  return boxes
}

/**
 * Draws the title card and the info cards shown in this scene (1-based number) onto a picture
 * of width × height pixels. Returns where they lie.
 */
export function stampTitleCards(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: TitleCard,
  title: string,
  subtitle: string,
  sceneNumber: number,
): CardBox[] {
  ctx.save()
  const boxes = eachCard(ctx, width, height, card, title, subtitle, sceneNumber, true)
  ctx.restore()
  return boxes
}

/** Where the cards shown in the scene lie, without drawing (for the handles in the editor). */
export function titleCardBoxes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: TitleCard,
  title: string,
  subtitle: string,
  sceneNumber: number,
): CardBox[] {
  ctx.save()
  const boxes = eachCard(ctx, width, height, card, title, subtitle, sceneNumber, false)
  ctx.restore()
  return boxes
}

/** A card look with the given changes, numbers kept in range; undefined values are removed. */
export function changeLook<T extends CardLook>(look: T, change: Partial<CardLook>): T {
  const next: T = { ...look, ...change }
  if (next.scale !== undefined) next.scale = Math.min(Math.max(next.scale, MIN_CARD_SCALE), MAX_CARD_SCALE)
  if (next.x !== undefined) next.x = Math.min(Math.max(next.x, -0.3), 0.98)
  if (next.y !== undefined) next.y = Math.min(Math.max(next.y, -0.3), 0.98)
  if (next.rotation !== undefined) next.rotation = ((((next.rotation + 180) % 360) + 360) % 360) - 180
  if (next.opacity !== undefined) next.opacity = Math.min(Math.max(next.opacity, 0), 1)
  for (const key of Object.keys(change) as (keyof CardLook)[]) if (change[key] === undefined) delete next[key]
  return next
}

/** Reads the place and look of a card leniently (broken values are left out). */
export function parseCardLook(value: Record<string, unknown>): CardLook {
  const look: CardLook = {}
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const color = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
  if (num(value.x)) look.x = value.x
  if (num(value.y)) look.y = value.y
  if (num(value.rotation)) look.rotation = value.rotation
  if (num(value.scale)) look.scale = value.scale
  if (num(value.opacity)) look.opacity = value.opacity
  if (color(value.background)) look.background = value.background
  if (color(value.text)) look.text = value.text
  if (value.hidden === true) look.hidden = true
  if (Array.isArray(value.scenes)) {
    look.scenes = [...new Set(value.scenes.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 999))].sort((a, b) => a - b)
  }
  return changeLook(look, {})
}

/** The title card with one card ('title' or an info card id) changed. */
export function withCardLook(card: TitleCard, key: string, change: Partial<CardLook>): TitleCard {
  if (key === 'title') return changeLook(card, change)
  return { ...card, cards: (card.cards ?? []).map((c) => (c.id === key ? changeLook(c, change) : c)) }
}

/** The look of one card ('title' or an info card id), or null. */
export function cardLookOf(card: TitleCard, key: string): CardLook | null {
  return key === 'title' ? card : (card.cards ?? []).find((c) => c.id === key) ?? null
}
