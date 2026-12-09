// "Übersicht drucken": several drills on A4 portrait pages, 4 (2 × 2) or 6 (2 × 3) per page,
// each with title, picture, info line and coaching points. Sizes in millimeters.

import type { Box } from './drillCard'

export type OverviewSize = 4 | 6

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 12
const HEADER = 8
const FOOTER = 6
const GAP = 6

/** Frames of the cells on one page, row by row. */
export function overviewCells(size: OverviewSize): Box[] {
  const columns = 2
  const rows = size / columns
  const width = (PAGE_WIDTH - 2 * MARGIN - (columns - 1) * GAP) / columns
  const top = MARGIN + HEADER
  const height = (PAGE_HEIGHT - top - MARGIN - FOOTER - (rows - 1) * GAP) / rows
  return Array.from({ length: size }, (_, i) => ({
    x: MARGIN + (i % columns) * (width + GAP),
    y: top + Math.floor(i / columns) * (height + GAP),
    width,
    height,
  }))
}

/** Drills split into pages. */
export function overviewPages<T>(items: T[], size: OverviewSize): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size))
  return pages
}

export interface CellLayout {
  title: { x: number; y: number; maxWidth: number }
  image: Box
  text: { x: number; y: number; maxWidth: number; maxHeight: number }
}

/** Inside a cell: title on top, picture (at most half the cell, in proportion, centered), text below. */
export function cellLayout(cell: Box, imageWidth: number, imageHeight: number): CellLayout {
  const titleHeight = 6
  const factor = Math.min(cell.width / imageWidth, (cell.height * 0.5) / imageHeight)
  const width = imageWidth * factor
  const height = imageHeight * factor
  const imageY = cell.y + titleHeight
  const textY = imageY + height + 2
  return {
    title: { x: cell.x, y: cell.y + 4, maxWidth: cell.width },
    image: { x: cell.x + (cell.width - width) / 2, y: imageY, width, height },
    text: { x: cell.x, y: textY, maxWidth: cell.width, maxHeight: cell.y + cell.height - textY },
  }
}

export const OVERVIEW_PAGE = { width: PAGE_WIDTH, height: PAGE_HEIGHT, margin: MARGIN, header: HEADER, footer: FOOTER }
