import type { jsPDF as JsPDF } from 'jspdf'
import { descriptionBlocks, printLines, type DescriptionBlock } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import { currentScene, useDrillStore } from '../store/drillStore'
import { downloadBlob } from './download'
import type { PdfLayout } from './layout'
import { pdfLayout } from './layout'
import { exportDistance, exportTilt, exportTurn } from '../store/perspectiveStore'
import { appendNotes } from './notesImage'
import { currentFootnote, stampFootnote } from '../settings/footnote'
import { stampCaption } from '../animation/caption'
import { stampTitleCards, titleCardShownIn } from '../animation/titleCard'
import { renderDrillToCanvas, renderScenePerspective } from './renderDrill'

/** The drill as shown in the editor: flat, or in perspective when the 3D view is on. */
async function renderForExport(background: string | null): Promise<HTMLCanvasElement> {
  const tilt = exportTilt()
  if (tilt === null) return renderDrillToCanvas()
  const state = useDrillStore.getState()
  return renderScenePerspective(state.fieldType, state.pitch, currentScene(state), tilt, background, undefined, state.images, exportTurn(), exportDistance())
}

/** Writes the caption of the current scene along the bottom and the footnote (author and date) above it. */
function withFootnote(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const state = useDrillStore.getState()
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const caption = currentScene(state).caption ?? ''
  // With a title card the caption is its subtitle instead of the band at the bottom.
  const sceneNumber = state.sceneIndex + 1
  if (state.titleCard) stampTitleCards(ctx, canvas.width, canvas.height, state.titleCard, state.title, caption, sceneNumber)
  const band = caption && !titleCardShownIn(state.titleCard, sceneNumber) ? stampCaption(ctx, canvas.width, canvas.height, caption) : 0
  const footnote = currentFootnote(state)
  if (footnote) stampFootnote(ctx, canvas.width, canvas.height, footnote.text, footnote.opacity, state.pitch.color === 'white', band)
  return canvas
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Bild konnte nicht erzeugt werden.'))),
      type,
      quality,
    )
  })
}

/** Notes below the pitch, if shown and not empty */
function exportNotes(): string {
  const { pitch } = useDrillStore.getState()
  return pitch.showNotes ? (pitch.notes ?? '').trim() : ''
}

export async function exportPng(): Promise<void> {
  // PNG keeps the area around the tilted pitch transparent.
  const notes = exportNotes()
  const rendered = withFootnote(await renderForExport(null))
  const canvas = notes ? appendNotes(rendered, notes) : rendered
  const blob = await canvasToBlob(canvas, 'image/png')
  downloadBlob(blob, `${fileNameFromTitle(useDrillStore.getState().title)}.png`)
}

/** Draws title, field image and (optional) description onto the current PDF page. */
export function drawDrillPage(
  doc: JsPDF,
  layout: PdfLayout,
  title: string,
  canvas: HTMLCanvasElement,
  description: string | DescriptionBlock[],
): void {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(0)
  const titleLine = doc.splitTextToSize(title, layout.title.maxWidth)[0] ?? ''
  doc.text(titleLine, layout.title.x, layout.title.y)
  // JPEG keeps the file small; the grass and lines survive compression well.
  doc.addImage(
    canvas.toDataURL('image/jpeg', 0.92),
    'JPEG',
    layout.image.x,
    layout.image.y,
    layout.image.width,
    layout.image.height,
  )
  const blocks = typeof description === 'string' ? (description.trim() ? [{ text: description.trim() }] : []) : description
  if (layout.description && blocks.length > 0) drawBlocks(doc, layout.description, blocks)
}

const BULLET_INDENT = 4
const DESCRIPTION_FONT_SIZE = 11
const DESCRIPTION_LINE = DESCRIPTION_FONT_SIZE * 0.3528 * 1.35 // pt to mm, with line spacing

function descriptionLines(doc: JsPDF, blocks: DescriptionBlock[], width: number) {
  doc.setFontSize(DESCRIPTION_FONT_SIZE)
  doc.setFont('helvetica', 'normal')
  return printLines(blocks, DESCRIPTION_LINE * 0.5, (text, w) => doc.splitTextToSize(text, w) as string[], width, BULLET_INDENT)
}

/** Height (mm) the description needs at a width, to choose the page orientation. */
export function descriptionHeight(doc: JsPDF, description: string | DescriptionBlock[]) {
  const blocks = typeof description === 'string' ? (description.trim() ? [{ text: description.trim() }] : []) : description
  return (width: number) => descriptionLines(doc, blocks, width).reduce((sum, line) => sum + line.gap + DESCRIPTION_LINE, 0)
}

/** Description blocks in a box: headings bold, coaching points as bullets; cut with "…" when full. */
function drawBlocks(doc: JsPDF, box: { x: number; y: number; maxWidth: number; maxHeight: number }, blocks: DescriptionBlock[]) {
  const lineHeight = DESCRIPTION_LINE
  const lines = descriptionLines(doc, blocks, box.maxWidth)
  const bottom = box.y + box.maxHeight
  let y = box.y
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    y += line.gap + lineHeight
    if (y > bottom + 0.01) break
    const next = lines[i + 1]
    const cut = next !== undefined && y + next.gap + lineHeight > bottom + 0.01
    doc.setFont('helvetica', line.bold ? 'bold' : 'normal')
    doc.text(cut ? `${line.text} …` : line.text, box.x + line.indent, y)
    if (cut) break
  }
}

export async function exportPdf(): Promise<void> {
  // Loaded on demand so jsPDF does not slow down the app start.
  // White around the tilted pitch, so the printed page has no black corners.
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), renderForExport('#ffffff').then(withFootnote)])
  const { title, description: text, info, sections } = useDrillStore.getState()
  const notes = exportNotes()
  const description = [...descriptionBlocks(text, sections, drillInfoLine(info)), ...(notes ? [{ heading: 'Notizen', text: notes }] : [])]
  const measure = new jsPDF({ unit: 'mm', format: 'a4' })
  const layout = pdfLayout(canvas.width, canvas.height, description.length > 0, descriptionHeight(measure, description))

  const doc = new jsPDF({ orientation: layout.orientation, unit: 'mm', format: 'a4' })
  doc.setProperties({ title })
  drawDrillPage(doc, layout, title, canvas, description)
  doc.save(`${fileNameFromTitle(title)}.pdf`)
}
