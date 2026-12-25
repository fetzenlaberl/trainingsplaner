import type { jsPDF as JsPDF } from 'jspdf'
import { descriptionBlocks, printLines, type DescriptionBlock } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import { currentScene, useDrillStore } from '../store/drillStore'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import { downloadBlob } from './download'
import type { PdfLayout } from './layout'
import { pdfLayout } from './layout'
import { cardLayout, cardPage, type CardMode } from './drillCard'
import { usePrintCropStore } from '../store/printCropStore'
import { exportDistance, exportTilt, exportTurn } from '../store/perspectiveStore'
import { appendNotes } from './notesImage'
import { currentFootnote, stampFootnote } from '../settings/footnote'
import { stampCaption } from '../animation/caption'
import { stampTitleCards, titleCardShownIn } from '../animation/titleCard'
import { renderDrillToCanvas, renderScenePerspective } from './renderDrill'
import { cropZoom } from './cropArea'
import { drillCrop } from './drillCrop'
import { EXPORT_SCALE } from './layout'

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
  if (footnote) stampFootnote(ctx, canvas.width, canvas.height, footnote, state.pitch.color === 'white', band)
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

/** The part of the field with the drill, enlarged (at most four times); the whole picture where no part is possible. */
function renderCropped(background: string | null): Promise<HTMLCanvasElement> {
  const { fieldType, pitch } = useDrillStore.getState()
  const crop = drillCrop('picture')
  if (typeof crop === 'string') return renderForExport(background)
  const whole = viewRect(getViewport(fieldType, pitch.area, pitch.surround), pitch.orientation)
  return renderDrillToCanvas(EXPORT_SCALE * cropZoom(whole, crop), crop)
}

/** The scene shown as a picture, `cropped` to the part with the drill where possible. */
export async function drillPng(cropped = false): Promise<{ blob: Blob; fileName: string }> {
  // PNG keeps the area around the tilted pitch transparent.
  const notes = exportNotes()
  const rendered = withFootnote(await (cropped ? renderCropped(null) : renderForExport(null)))
  const canvas = notes ? appendNotes(rendered, notes) : rendered
  const blob = await canvasToBlob(canvas, 'image/png')
  const part = cropped && typeof drillCrop('picture') !== 'string'
  return { blob, fileName: `${fileNameFromTitle(useDrillStore.getState().title)}${part ? ' Ausschnitt' : ''}.png` }
}

export async function exportPng(cropped = false): Promise<void> {
  const { blob, fileName } = await drillPng(cropped)
  downloadBlob(blob, fileName)
}

/** Draws title, field image and (optional) description onto the current PDF page. */
export function drawDrillPage(
  doc: JsPDF,
  layout: PdfLayout,
  title: string,
  canvas: HTMLCanvasElement,
  description: string | DescriptionBlock[],
  titleSize = 18,
  textSize = DESCRIPTION_FONT_SIZE,
): void {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(titleSize)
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
  if (layout.description && blocks.length > 0) drawBlocks(doc, layout.description, blocks, textSize)
}

const BULLET_INDENT = 4
const DESCRIPTION_FONT_SIZE = 11
const DESCRIPTION_LINE = DESCRIPTION_FONT_SIZE * 0.3528 * 1.35 // pt to mm, with line spacing

const lineHeightOf = (fontSize: number) => fontSize * 0.3528 * 1.35 // pt to mm, with line spacing

function descriptionLines(doc: JsPDF, blocks: DescriptionBlock[], width: number, fontSize = DESCRIPTION_FONT_SIZE) {
  doc.setFontSize(fontSize)
  doc.setFont('helvetica', 'normal')
  return printLines(blocks, lineHeightOf(fontSize) * 0.5, (text, w) => doc.splitTextToSize(text, w) as string[], width, (BULLET_INDENT * fontSize) / DESCRIPTION_FONT_SIZE)
}

/** Height (mm) the description needs at a width, to choose the page orientation. */
export function descriptionHeight(doc: JsPDF, description: string | DescriptionBlock[]) {
  const blocks = typeof description === 'string' ? (description.trim() ? [{ text: description.trim() }] : []) : description
  return (width: number) => descriptionLines(doc, blocks, width).reduce((sum, line) => sum + line.gap + DESCRIPTION_LINE, 0)
}

/** Description blocks in a box: headings bold, coaching points as bullets; cut with "…" when full. */
export function drawBlocks(
  doc: JsPDF,
  box: { x: number; y: number; maxWidth: number; maxHeight: number },
  blocks: DescriptionBlock[],
  fontSize = DESCRIPTION_FONT_SIZE,
) {
  const lineHeight = lineHeightOf(fontSize)
  const lines = descriptionLines(doc, blocks, box.maxWidth, fontSize)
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

/** Field picture of the open drill for the PDF, the cards and sharing; only the part with the drill if switched on. */
async function drillPicture(): Promise<HTMLCanvasElement> {
  // White around the tilted pitch, so the printed page has no black corners.
  const white = '#ffffff'
  return withFootnote(await (usePrintCropStore.getState().on ? renderCropped(white) : renderForExport(white)))
}

/** Description blocks of the open drill (info line, introduction, sections). */
function openDrillBlocks(): DescriptionBlock[] {
  const { description, info, sections } = useDrillStore.getState()
  return descriptionBlocks(description, sections, drillInfoLine(info))
}

const CARD_FONT_SIZE = 9

/** "Übungskarte": the open drill as one A5 card or two cards on A4 (to cut apart). Returns the PDF. */
export async function drillCardPdf(mode: CardMode): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), drillPicture()])
  const { title } = useDrillStore.getState()
  const blocks = openDrillBlocks()
  const page = cardPage(mode)
  const doc = new jsPDF({ orientation: page.orientation, unit: 'mm', format: page.format })
  doc.setProperties({ title })
  const picture = canvas.toDataURL('image/jpeg', 0.9)
  for (const frame of page.frames) {
    const layout = cardLayout(frame, canvas.width, canvas.height)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(0)
    doc.text(doc.splitTextToSize(title, layout.title.maxWidth)[0] ?? '', layout.title.x, layout.title.y)
    doc.addImage(picture, 'JPEG', layout.image.x, layout.image.y, layout.image.width, layout.image.height)
    if (blocks.length > 0) drawBlocks(doc, layout.text, blocks, CARD_FONT_SIZE)
  }
  if (page.cutX !== null) {
    doc.setLineDashPattern([2, 2], 0)
    doc.setDrawColor(150)
    doc.setLineWidth(0.2)
    doc.line(page.cutX, 4, page.cutX, 206)
    doc.setLineDashPattern([], 0)
  }
  const suffix = mode === 'a5' ? 'Karte' : 'Karten'
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)} ${suffix}.pdf` }
}

export async function shareableDrillCard(mode: CardMode): Promise<File> {
  const { blob, fileName } = await drillCardPdf(mode)
  return new File([blob], fileName, { type: 'application/pdf' })
}

export async function exportDrillCard(mode: CardMode): Promise<void> {
  const { blob, fileName } = await drillCardPdf(mode)
  downloadBlob(blob, fileName)
}

/** The open drill on one A4 page: picture and description. */
export async function drillPdf(): Promise<{ blob: Blob; fileName: string }> {
  // Loaded on demand so jsPDF does not slow down the app start.
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), drillPicture()])
  const { title, description: text, info, sections } = useDrillStore.getState()
  const notes = exportNotes()
  const description = [...descriptionBlocks(text, sections, drillInfoLine(info)), ...(notes ? [{ heading: 'Notizen', text: notes }] : [])]
  const measure = new jsPDF({ unit: 'mm', format: 'a4' })
  const layout = pdfLayout(canvas.width, canvas.height, description.length > 0, descriptionHeight(measure, description))

  const doc = new jsPDF({ orientation: layout.orientation, unit: 'mm', format: 'a4' })
  doc.setProperties({ title })
  drawDrillPage(doc, layout, title, canvas, description)
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}

export async function exportPdf(): Promise<void> {
  const { blob, fileName } = await drillPdf()
  downloadBlob(blob, fileName)
}
