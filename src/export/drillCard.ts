// "Übungskarte": a compact card with the field picture and the description, as one A5 page
// or two cards side by side on an A4 landscape page (to cut apart). All sizes in millimeters.

export type CardMode = 'a5' | 'a4x2'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface CardPage {
  orientation: 'portrait' | 'landscape'
  format: 'a5' | 'a4'
  /** One frame per card on the page */
  frames: Box[]
  /** Dashed cutting line between two cards (x position), or null */
  cutX: number | null
}

const A5_SHORT = 148
const A5_LONG = 210

export function cardPage(mode: CardMode): CardPage {
  if (mode === 'a5') return { orientation: 'portrait', format: 'a5', frames: [{ x: 0, y: 0, width: A5_SHORT, height: A5_LONG }], cutX: null }
  const half = 297 / 2
  return {
    orientation: 'landscape',
    format: 'a4',
    frames: [
      { x: 0, y: 0, width: half, height: A5_LONG },
      { x: half, y: 0, width: half, height: A5_LONG },
    ],
    cutX: half,
  }
}

const MARGIN = 9
const TITLE_HEIGHT = 9
const GAP = 4
/** The picture takes at most this share of the card height, the rest is for the text. */
const MAX_IMAGE_SHARE = 0.42

export interface CardLayout {
  /** Baseline of the title */
  title: { x: number; y: number; maxWidth: number }
  image: Box
  text: { x: number; y: number; maxWidth: number; maxHeight: number }
}

/** Places title, picture (kept in proportion, centered) and text box inside one card frame. */
export function cardLayout(frame: Box, imageWidth: number, imageHeight: number): CardLayout {
  const inner = frame.width - 2 * MARGIN
  const top = frame.y + MARGIN
  const maxImageHeight = frame.height * MAX_IMAGE_SHARE
  const factor = Math.min(inner / imageWidth, maxImageHeight / imageHeight)
  const width = imageWidth * factor
  const height = imageHeight * factor
  const imageY = top + TITLE_HEIGHT
  const textY = imageY + height + GAP
  return {
    title: { x: frame.x + MARGIN, y: top + 5.5, maxWidth: inner },
    image: { x: frame.x + (frame.width - width) / 2, y: imageY, width, height },
    text: { x: frame.x + MARGIN, y: textY, maxWidth: inner, maxHeight: frame.y + frame.height - MARGIN - textY },
  }
}
