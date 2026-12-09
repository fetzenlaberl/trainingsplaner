import type { LibraryEntry } from '../library/library'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { coachingPoints } from '../model/drillSections'
import { drawBlocks } from './exportDrill'
import { OVERVIEW_PAGE, cellLayout, overviewCells, overviewPages, type OverviewSize } from './overview'
import { renderSceneToCanvas } from './renderDrill'

/** Smaller pictures keep the file small; enough for a quarter or sixth of a page. */
const OVERVIEW_SCALE = 12

/** Short text for a cell: info line, coaching points (or the start of the description). */
function cellBlocks(entry: LibraryEntry) {
  const { drill } = entry
  const points = coachingPoints(drill.sections)
  if (points.length > 0) return [{ text: drillInfoLine(drill.info) }, { heading: 'Coaching-Punkte', bullets: points }].filter((b) => b.text !== '')
  return descriptionBlocks(drill.description, drill.sections, drillInfoLine(drill.info))
}

/** Several library drills on A4 pages (4 or 6 per page). */
export async function overviewPdf(entries: LibraryEntry[], size: OverviewSize, heading: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: heading })
  const pages = overviewPages(entries, size)
  const cells = overviewCells(size)
  for (const [pageIndex, page] of pages.entries()) {
    if (pageIndex > 0) doc.addPage('a4', 'portrait')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(0)
    doc.text(heading, OVERVIEW_PAGE.margin, OVERVIEW_PAGE.margin + 4)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(110)
    doc.text(`Seite ${pageIndex + 1} von ${pages.length}`, OVERVIEW_PAGE.width - OVERVIEW_PAGE.margin, OVERVIEW_PAGE.height - OVERVIEW_PAGE.margin + 2, { align: 'right' })
    for (const [i, entry] of page.entries()) {
      const { drill } = entry
      const canvas = await renderSceneToCanvas(drill.fieldType, drill.pitch, drill.scenes[0], OVERVIEW_SCALE, drill.images)
      const layout = cellLayout(cells[i], canvas.width, canvas.height)
      doc.setTextColor(0)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(size === 4 ? 11 : 10)
      doc.text(doc.splitTextToSize(drill.title, layout.title.maxWidth)[0] ?? '', layout.title.x, layout.title.y)
      doc.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', layout.image.x, layout.image.y, layout.image.width, layout.image.height)
      const blocks = cellBlocks(entry)
      if (blocks.length > 0) drawBlocks(doc, layout.text, blocks, size === 4 ? 8.5 : 7.5)
    }
  }
  return doc.output('blob')
}
