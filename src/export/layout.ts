import type { Rect } from '../field/dimensions'

/** Export resolution in pixels per meter. */
export const EXPORT_SCALE = 25

/** Pixel size of the exported image for a viewport (meters). */
export function exportSize(viewport: Rect, pxPerMeter = EXPORT_SCALE) {
  return {
    width: Math.round(viewport.width * pxPerMeter),
    height: Math.round(viewport.height * pxPerMeter),
  }
}

// A4 page in millimeters
const A4_LONG = 297
const A4_SHORT = 210
const PAGE_MARGIN = 15
/** Space reserved above the image for the title */
const TITLE_AREA = 14
/** Space at least reserved below the image for the description, if there is one */
const DESCRIPTION_AREA = 40
const DESCRIPTION_GAP = 6

export interface PdfLayout {
  orientation: 'landscape' | 'portrait'
  pageWidth: number
  pageHeight: number
  /** Baseline position of the title */
  title: { x: number; y: number; maxWidth: number }
  image: { x: number; y: number; width: number; height: number }
  /** Box for the description below the image (down to the bottom margin), or null if there is none */
  description: { x: number; y: number; maxWidth: number; maxHeight: number } | null
}

function layoutFor(
  orientation: PdfLayout['orientation'],
  imageWidth: number,
  imageHeight: number,
  withDescription: boolean,
): PdfLayout {
  const pageWidth = orientation === 'landscape' ? A4_LONG : A4_SHORT
  const pageHeight = orientation === 'landscape' ? A4_SHORT : A4_LONG
  const boxWidth = pageWidth - 2 * PAGE_MARGIN
  const descriptionSpace = withDescription ? DESCRIPTION_AREA + DESCRIPTION_GAP : 0
  const boxHeight = pageHeight - 2 * PAGE_MARGIN - TITLE_AREA - descriptionSpace
  const factor = Math.min(boxWidth / imageWidth, boxHeight / imageHeight)
  const width = imageWidth * factor
  const height = imageHeight * factor
  const imageY = PAGE_MARGIN + TITLE_AREA
  return {
    orientation,
    pageWidth,
    pageHeight,
    title: { x: PAGE_MARGIN, y: PAGE_MARGIN + 7, maxWidth: boxWidth },
    image: {
      x: (pageWidth - width) / 2,
      y: imageY,
      width,
      height,
    },
    description: withDescription
      ? {
          x: PAGE_MARGIN,
          y: imageY + height + DESCRIPTION_GAP,
          maxWidth: boxWidth,
          // At least the reserved area; more when the image leaves room below it.
          maxHeight: pageHeight - PAGE_MARGIN - (imageY + height + DESCRIPTION_GAP),
        }
      : null,
  }
}

/**
 * Places the image (and optionally a description below it) on an A4 page,
 * choosing the orientation where the image appears larger – unless the description
 * (`textHeight`: height in mm it needs at a given width) only fits on the other one.
 */
export function pdfLayout(
  imageWidth: number,
  imageHeight: number,
  withDescription = false,
  textHeight?: (maxWidth: number) => number,
): PdfLayout {
  const landscape = layoutFor('landscape', imageWidth, imageHeight, withDescription)
  const portrait = layoutFor('portrait', imageWidth, imageHeight, withDescription)
  const [larger, other] = portrait.image.width > landscape.image.width ? [portrait, landscape] : [landscape, portrait]
  const fits = (l: PdfLayout) => !l.description || !textHeight || textHeight(l.description.maxWidth) <= l.description.maxHeight
  if (!fits(larger) && other.description && larger.description && other.description.maxHeight > larger.description.maxHeight) return other
  return larger
}

/**
 * One of two drills on an A4 portrait page ("kompakt"): slot 0 = upper half, 1 = lower half.
 * A wide picture takes at most 55 % of the half with the text below; a tall one stands on the left with the text next to it.
 */
export function halfPageLayout(slot: 0 | 1, imageWidth: number, imageHeight: number): PdfLayout {
  const pageWidth = A4_SHORT
  const pageHeight = A4_LONG
  const half = pageHeight / 2
  const top = slot * half + (slot === 0 ? PAGE_MARGIN : PAGE_MARGIN / 2)
  const bottom = (slot + 1) * half - (slot === 0 ? PAGE_MARGIN / 2 : PAGE_MARGIN)
  const boxWidth = pageWidth - 2 * PAGE_MARGIN
  const titleArea = 10
  // A tall picture (field upright) goes to the left, the text next to it.
  if (imageHeight > imageWidth * 0.9) {
    const sideGap = 6
    const factor = Math.min((boxWidth * 0.45) / imageWidth, (bottom - top - titleArea) / imageHeight)
    const width = imageWidth * factor
    const imageY = top + titleArea
    const textX = PAGE_MARGIN + width + sideGap
    return {
      orientation: 'portrait',
      pageWidth,
      pageHeight,
      title: { x: PAGE_MARGIN, y: top + 6, maxWidth: boxWidth },
      image: { x: PAGE_MARGIN, y: imageY, width, height: imageHeight * factor },
      description: { x: textX, y: imageY - 3, maxWidth: pageWidth - PAGE_MARGIN - textX, maxHeight: bottom - imageY + 3 },
    }
  }
  const factor = Math.min(boxWidth / imageWidth, ((bottom - top - titleArea) * 0.55) / imageHeight)
  const width = imageWidth * factor
  const height = imageHeight * factor
  const imageY = top + titleArea
  const textY = imageY + height + 4
  return {
    orientation: 'portrait',
    pageWidth,
    pageHeight,
    title: { x: PAGE_MARGIN, y: top + 6, maxWidth: boxWidth },
    image: { x: (pageWidth - width) / 2, y: imageY, width, height },
    description: { x: PAGE_MARGIN, y: textY, maxWidth: boxWidth, maxHeight: bottom - textY },
  }
}
