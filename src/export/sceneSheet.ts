// "Ablauf in Bildern": all scenes of a drill as numbered pictures on A4 portrait pages,
// the description behind them. Layout only, all sizes in millimeters.

import type { Box } from './drillCard'

export const SCENE_SHEET = { width: 210, height: 297, margin: 14 }
/** Pictures per page (2 × 3) */
export const SCENES_PER_PAGE = 6

const TITLE = 11
const GAP = 6
/** Room below a picture for its number and caption (two lines) */
const CAPTION = 10
/** Two wide pictures stand below each other, at most this high */
const BIG_HEIGHT = 95

export interface SceneSheetPage {
  /** Index of the first scene on this page */
  first: number
  pictures: Box[]
}

export interface SceneSheetLayout {
  pages: SceneSheetPage[]
  /** Text box of the description: on the last picture page if it fits there, otherwise on a page of its own */
  text: { newPage: boolean; x: number; y: number; maxWidth: number; maxHeight: number } | null
}

/** Places `count` pictures of the same proportions (width / height) and a description of the given height (0 = none). */
export function sceneSheetLayout(count: number, ratio: number, textHeight: number): SceneSheetLayout {
  const { margin, width, height } = SCENE_SHEET
  const top = margin + TITLE
  const inner = width - 2 * margin
  const columns = count <= 2 && ratio >= 1.2 ? 1 : 2
  const cell = (inner - (columns - 1) * GAP) / columns
  const rows = Math.min(3, Math.ceil(count / columns))
  const room = (height - margin - top - (rows - 1) * GAP) / rows - CAPTION
  const pictureHeight = Math.min(cell / ratio, room, columns === 1 ? BIG_HEIGHT : Infinity)
  const pictureWidth = pictureHeight * ratio

  const pages: SceneSheetPage[] = []
  for (let first = 0; first < count; first += SCENES_PER_PAGE) {
    const onPage = Math.min(SCENES_PER_PAGE, count - first)
    pages.push({
      first,
      pictures: Array.from({ length: onPage }, (_, i) => ({
        x: margin + (i % columns) * (cell + GAP) + (cell - pictureWidth) / 2,
        y: top + Math.floor(i / columns) * (pictureHeight + CAPTION + GAP),
        width: pictureWidth,
        height: pictureHeight,
      })),
    })
  }
  if (textHeight <= 0) return { pages, text: null }
  const last = pages[pages.length - 1].pictures
  const below = last[last.length - 1].y + pictureHeight + CAPTION + GAP / 2
  const newPage = below + textHeight > height - margin
  const y = newPage ? top : below
  return { pages, text: { newPage, x: margin, y, maxWidth: inner, maxHeight: height - margin - y } }
}
