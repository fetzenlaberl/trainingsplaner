import { descriptionHeight, drawDrillPage } from '../export/exportDrill'
import { halfPageLayout, pdfLayout } from '../export/layout'
import { downloadBlob } from '../export/download'
import type { DescriptionBlock } from '../model/descriptionBlocks'
import { renderDrillForPrint } from '../export/printDrill'
import { drawSceneSheet } from '../export/sceneSheetPdf'
import { usePrintScenesStore } from '../store/printCropStore'
import type { LibraryEntry } from '../library/library'
import { listEntries } from '../library/libraryDb'
import { drillInfoLine } from '../model/drillInfo'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { fileNameFromTitle } from '../model/serialize'
import { phaseInfo, phaseMinutes, scheduleRows, sessionMetaLine, totalMinutes, type SessionBlock, type TrainingSession } from './session'
import { materialLine, sessionNeeds } from './material'
import { listNotebooks } from '../board/boardDb'
import { findBoardPage, pageSize, type Notebook } from '../board/board'

const MARGIN = 15
const PAGE_WIDTH = 210
const PAGE_BOTTOM = 297 - MARGIN
const TIME_COL = MARGIN
const TITLE_COL = MARGIN + 30
const DURATION_COL = PAGE_WIDTH - MARGIN
const TITLE_WIDTH = DURATION_COL - 20 - TITLE_COL
const MM_PER_PT = 0.3528

/** A finished PDF and its file name. */
export interface PdfResult {
  blob: Blob
  fileName: string
}

export async function exportSessionPdf(session: TrainingSession, compact = false): Promise<void> {
  const { blob, fileName } = await sessionPdf(session, compact)
  downloadBlob(blob, fileName)
}

export async function exportSessionSheet(session: TrainingSession): Promise<void> {
  const { blob, fileName } = await sessionSheetPdf(session)
  downloadBlob(blob, fileName)
}

/**
 * PDF of a training session: an overview page with the schedule, followed by one page
 * per drill (image, description and the block's notes) and per page of the drawing board –
 * or, `compact`, two of them per page.
 */
export async function sessionPdf(session: TrainingSession, compact = false): Promise<PdfResult> {
  const [{ jsPDF }, entries, notebooks] = await Promise.all([import('jspdf'), listEntries(), listNotebooks().catch((): Notebook[] => [])])
  const byId = new Map<string, LibraryEntry>(entries.map((e) => [e.id, e]))
  const sketchOf = (block: SessionBlock) => (block.board ? findBoardPage(notebooks, block.board) : null)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: session.title })

  let y = MARGIN + 7
  const ensureSpace = (height: number) => {
    if (y + height > PAGE_BOTTOM) {
      doc.addPage('a4', 'portrait')
      y = MARGIN + 5
    }
  }
  const paragraph = (text: string, fontSize: number, style: 'normal' | 'bold', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(fontSize)
    doc.setTextColor(gray)
    const lineHeight = fontSize * MM_PER_PT * 1.3
    for (const line of doc.splitTextToSize(text, PAGE_WIDTH - 2 * MARGIN) as string[]) {
      ensureSpace(lineHeight)
      doc.text(line, MARGIN, y)
      y += lineHeight
    }
  }

  paragraph(session.title, 20, 'bold')
  const meta = sessionMetaLine(session)
  if (meta) paragraph(meta, 11, 'normal', 90)
  y += 3
  if (session.goal.trim()) paragraph(`Ziel: ${session.goal.trim()}`, 11, 'normal')
  if (session.notes.trim()) paragraph(session.notes.trim(), 11, 'normal')
  y += 4

  // Schedule table
  doc.setDrawColor(180)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(0)
  ensureSpace(8)
  doc.text('Zeit', TIME_COL, y)
  doc.text('Inhalt', TITLE_COL, y)
  doc.text('Dauer', DURATION_COL, y, { align: 'right' })
  y += 2
  doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y)
  y += 5

  const rows = scheduleRows(session)
  for (const row of rows) {
    const entry = row.block.drillId ? byId.get(row.block.drillId) : undefined
    const missing = row.block.drillId !== null && !entry
    const sketch = sketchOf(row.block)
    const sketchGone = row.block.board !== undefined && !sketch
    const title = `${row.number}. ${entry?.drill.title ?? sketch?.title ?? row.block.title}${missing ? ' (nicht mehr in der Bibliothek)' : ''}${sketchGone ? ' (nicht mehr im Zeichenbrett)' : ''}`
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    const titleLines = doc.splitTextToSize(title, TITLE_WIDTH) as string[]
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    const noteLines = row.block.notes.trim()
      ? (doc.splitTextToSize(row.block.notes.trim(), TITLE_WIDTH) as string[])
      : []
    const height = titleLines.length * 5 + noteLines.length * 4 + 3
    ensureSpace(height)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(0)
    doc.text(row.time, TIME_COL, y)
    doc.text(`${row.block.durationMin} min`, DURATION_COL, y, { align: 'right' })
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(titleLines, TITLE_COL, y)
    let rowY = y + titleLines.length * 5
    if (noteLines.length) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(90)
      doc.text(noteLines, TITLE_COL, rowY - 1)
      rowY += noteLines.length * 4
    }
    y = rowY + 1
    doc.line(MARGIN, y - 3, PAGE_WIDTH - MARGIN, y - 3)
    y += 2
  }
  ensureSpace(8)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(0)
  doc.text(`Gesamtdauer: ${totalMinutes(session)} min`, DURATION_COL, y + 2, { align: 'right' })

  // One page (compact: half a page) per drill and per page of the drawing board
  let slot: 0 | 1 = 1
  const place = (canvas: HTMLCanvasElement, title: string, description: string | DescriptionBlock[]) => {
    if (compact) {
      slot = slot === 0 ? 1 : 0
      if (slot === 0) doc.addPage('a4', 'portrait')
      drawDrillPage(doc, halfPageLayout(slot, canvas.width, canvas.height), title, canvas, description, 13, 9)
      if (slot === 0) {
        doc.setDrawColor(200)
        doc.setLineWidth(0.2)
        doc.line(MARGIN, 297 / 2, PAGE_WIDTH - MARGIN, 297 / 2)
      }
      return
    }
    const hasText = typeof description === 'string' ? description !== '' : description.length > 0
    const layout = pdfLayout(canvas.width, canvas.height, hasText, descriptionHeight(doc, description))
    doc.addPage('a4', layout.orientation)
    drawDrillPage(doc, layout, title, canvas, description)
  }
  // "🎬 Alle Szenen zeigen": drills with several scenes get their picture sequence (not in the compact version).
  const allScenes = !compact && usePrintScenesStore.getState().on
  for (const row of rows) {
    const sketch = sketchOf(row.block)
    if (sketch) {
      const { renderBoardPage } = await import('../board/boardExport')
      const canvas = await renderBoardPage(sketch.page, pageSize(sketch.page.orientation).width * 1.25)
      place(canvas, `${row.number}. ${sketch.title} (${row.time})`, row.block.notes.trim())
      continue
    }
    const entry = row.block.drillId ? byId.get(row.block.drillId) : undefined
    if (!entry) continue
    const heading = `${row.number}. ${entry.drill.title} (${row.time})`
    const description = [
      ...descriptionBlocks(entry.drill.description, entry.drill.sections, drillInfoLine(entry.drill.info)),
      ...(row.block.notes.trim() ? [{ heading: 'Hinweis für diese Einheit', text: row.block.notes.trim() }] : []),
    ]
    if (allScenes && entry.drill.scenes.length > 1) {
      doc.addPage('a4', 'portrait')
      await drawSceneSheet(doc, entry.drill, { title: heading, blocks: description, pageWord: 'Blatt' })
      continue
    }
    place(await renderDrillForPrint(entry.drill), heading, description)
  }

  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(session.title)}${compact ? '-kompakt' : ''}.pdf` }
}


/** Fits a picture (data URL) into a box, centered; nothing if it cannot be read. */
function drawThumb(doc: import('jspdf').jsPDF, src: string, x: number, y: number, w: number, h: number) {
  try {
    const props = doc.getImageProperties(src)
    const scale = Math.min(w / props.width, h / props.height)
    const iw = props.width * scale
    const ih = props.height * scale
    doc.addImage(src, src.startsWith('data:image/png') ? 'PNG' : 'JPEG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
  } catch {
    // unreadable picture: the row stays without it
  }
}

/**
 * The session on one A4 page to take onto the pitch: schedule with clock times and phases,
 * small pictures of the drills and sketches, the material and players needed. Very long
 * sessions continue on a second page.
 */
export async function sessionSheetPdf(session: TrainingSession): Promise<PdfResult> {
  const [{ jsPDF }, entries, notebooks] = await Promise.all([import('jspdf'), listEntries(), listNotebooks().catch((): Notebook[] => [])])
  const byId = new Map<string, LibraryEntry>(entries.map((e) => [e.id, e]))
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: session.title })
  const right = PAGE_WIDTH - MARGIN
  let y = MARGIN + 5

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(0)
  for (const line of doc.splitTextToSize(session.title || 'Trainingseinheit', right - MARGIN) as string[]) {
    doc.text(line, MARGIN, y)
    y += 7
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(80)
  const meta = [sessionMetaLine(session), `${totalMinutes(session)} min`].filter(Boolean).join(' · ')
  doc.text(meta, MARGIN, y)
  y += 5
  if (session.goal.trim()) {
    doc.setTextColor(0)
    for (const line of doc.splitTextToSize(`Ziel: ${session.goal.trim()}`, right - MARGIN) as string[]) {
      doc.text(line, MARGIN, y)
      y += 4.5
    }
  }
  // Minutes per phase as small colored labels
  let x = MARGIN
  doc.setFontSize(9)
  for (const p of phaseMinutes(session)) {
    const label = `${p.name} ${p.minutes} min`
    doc.setFillColor(p.color)
    doc.rect(x, y - 2.6, 2.6, 2.6, 'F')
    doc.setTextColor(60)
    doc.text(label, x + 3.6, y)
    x += 3.6 + doc.getTextWidth(label) + 5
  }
  y += 5

  const needs = sessionNeeds(session.blocks.flatMap((b) => (b.drillId && byId.get(b.drillId) ? [byId.get(b.drillId)!.drill] : [])))
  const material = materialLine(needs)
  const footer = [material ? `Material: ${material}` : '', needs.players !== null ? `Spieler: bis zu ${needs.players}` : ''].filter(Boolean).join('   ·   ')
  doc.setFontSize(9.5)
  const footerLines = footer ? (doc.splitTextToSize(footer, right - MARGIN) as string[]) : []
  const footerHeight = footerLines.length > 0 ? footerLines.length * 4.5 + 6 : 0

  const rows = scheduleRows(session)
  const pictureOf = (block: SessionBlock): string | null => {
    const entry = block.drillId ? byId.get(block.drillId) : undefined
    return entry?.thumbnail ?? (block.board ? findBoardPage(notebooks, block.board)?.page.thumbnail : undefined) ?? null
  }
  // Rows without a picture (breaks, free blocks) stay low; pictured rows share the rest of the page.
  const PLAIN_ROW = 13
  const pictured = rows.filter((r) => pictureOf(r.block)).length
  const available = PAGE_BOTTOM - footerHeight - y - (rows.length - pictured) * PLAIN_ROW
  const rowHeight = Math.max(11, Math.min(34, pictured > 0 ? available / pictured : 34))
  const thumbHeight = rowHeight - 3
  const thumbWidth = thumbHeight * 1.5
  const timeCol = MARGIN + 4
  const thumbCol = MARGIN + 30
  const textCol = thumbCol + thumbWidth + 3
  const textWidth = right - 14 - textCol

  doc.setDrawColor(200)
  doc.line(MARGIN, y, right, y)
  for (const row of rows) {
    const picture = pictureOf(row.block)
    const height = picture ? rowHeight : PLAIN_ROW
    if (y + height > PAGE_BOTTOM) {
      doc.addPage('a4', 'portrait')
      y = MARGIN
    }
    const block: SessionBlock = row.block
    const entry = block.drillId ? byId.get(block.drillId) : undefined
    const sketch = block.board ? findBoardPage(notebooks, block.board) : null
    if (block.phase) {
      doc.setFillColor(phaseInfo(block.phase).color)
      doc.rect(MARGIN, y + 1, 2, height - 2, 'F')
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(0)
    doc.text(row.time, timeCol, y + 5)
    if (block.phase) {
      doc.setFontSize(8)
      doc.setTextColor(110)
      doc.text(phaseInfo(block.phase).name, timeCol, y + 9)
    }
    if (picture) drawThumb(doc, picture, thumbCol, y + 1.5, thumbWidth, thumbHeight)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(0)
    const title = `${row.number}. ${entry?.drill.title ?? sketch?.title ?? block.title}`
    const titleLines = (doc.splitTextToSize(title, textWidth) as string[]).slice(0, 2)
    doc.text(titleLines, textCol, y + 5)
    let textY = y + 5 + titleLines.length * 4.6
    const extra = [entry ? drillInfoLine(entry.drill.info) : '', block.notes.trim()].filter(Boolean).join(' – ')
    if (extra) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(80)
      const room = Math.max(0, Math.floor((y + height - 1.5 - textY) / 3.6) + 1)
      const lines = (doc.splitTextToSize(extra, textWidth) as string[]).slice(0, room)
      if (lines.length > 0) doc.text(lines, textCol, textY - 0.8)
      textY += lines.length * 3.6
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(0)
    doc.text(`${block.durationMin} min`, right, y + 5, { align: 'right' })
    y += height
    doc.line(MARGIN, y, right, y)
  }

  if (footerLines.length > 0) {
    if (y + footerHeight > PAGE_BOTTOM + 0.01) {
      doc.addPage('a4', 'portrait')
      y = MARGIN
    }
    y += 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(0)
    doc.text(footerLines, MARGIN, y)
  }
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(session.title)}-plan.pdf` }
}
