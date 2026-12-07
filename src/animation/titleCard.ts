import type { TitleCard } from '../model/types'
import { CAPTION_FONT } from './caption'

// Title card in the top left corner of the picture and the video ("Titelkarte"): a small
// kicker line in the accent color, the title of the drill in big letters with an accent dot,
// a short accent bar and the caption of the scene as subtitle. Own layout, drawn on a canvas,
// so the editor, exported pictures and videos look the same.

export const TITLE_CARD_ACCENTS: { value: string; name: string }[] = [
  { value: '#38bdf8', name: 'Hellblau' },
  { value: '#f472b6', name: 'Pink' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#22c55e', name: 'Grün' },
  { value: '#f97316', name: 'Orange' },
  { value: '#ef4444', name: 'Rot' },
  { value: '#ffffff', name: 'Weiß' },
]

export const DEFAULT_TITLE_CARD: TitleCard = { kicker: '', accent: TITLE_CARD_ACCENTS[0].value }
export const MAX_KICKER_LENGTH = 40

const MONO = "'Courier New', Menlo, ui-monospace, monospace"

/** Shortens a line with "…" until it fits. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1).trimEnd()
  return `${cut}…`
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

/**
 * Draws the title card into the top left corner of a picture of width × height pixels.
 * Nothing is drawn without a title and kicker. Returns the height of the card (0 = none).
 */
export function stampTitleCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  card: TitleCard,
  title: string,
  subtitle: string,
): number {
  const kicker = card.kicker.trim().toUpperCase()
  const name = title.trim()
  const sub = subtitle.trim()
  if (!kicker && !name) return 0
  const base = Math.max(10, Math.min(width, height * 1.6) / 34)
  const pad = base * 0.9
  const maxWidth = width * 0.62
  const kickerSize = base * 0.62
  const titleSize = base * 1.45
  const subSize = base * 0.75
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  // Measure the lines first, then draw the dark background behind them.
  ctx.font = `700 ${titleSize}px ${CAPTION_FONT}`
  const titleText = name ? fit(ctx, name, maxWidth - titleSize * 0.4) : ''
  const titleWidth = titleText ? ctx.measureText(titleText).width + titleSize * 0.35 : 0
  ctx.font = `600 ${subSize}px ${CAPTION_FONT}`
  const subText = sub ? fit(ctx, sub, maxWidth) : ''
  const subWidth = subText ? ctx.measureText(subText).width : 0
  ctx.font = `700 ${kickerSize}px ${MONO}`
  const kickerSpacing = kickerSize * 0.35
  const kickerWidth = kicker ? [...kicker].reduce((w, ch) => w + ctx.measureText(ch).width + kickerSpacing, 0) : 0
  const boxWidth = Math.min(width - pad, Math.max(kickerWidth, titleWidth, subWidth) + pad * 2)
  const rows = [kicker ? kickerSize * 1.7 : 0, titleText ? titleSize * 1.25 : 0, titleText ? base * 0.55 : 0, subText ? subSize * 1.6 : 0]
  const boxHeight = rows.reduce((a, b) => a + b, 0) + pad * 1.2

  const gradient = ctx.createLinearGradient(0, 0, boxWidth * 1.15, 0)
  gradient.addColorStop(0, 'rgba(15, 23, 42, 0.82)')
  gradient.addColorStop(0.75, 'rgba(15, 23, 42, 0.6)')
  gradient.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, boxWidth * 1.15, boxHeight)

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
    ctx.fillStyle = '#ffffff'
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
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)'
    ctx.fillText(subText, pad, y)
  }
  ctx.restore()
  return boxHeight
}
