import type { LibraryEntry } from '../library/library'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import { checklistRows, type HomeProgram } from './homeProgram'
import { dateText } from './match'

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 14
const WIDTH = PAGE_W - 2 * MARGIN
const MM_PER_PT = 0.3528
/** Pictures sharp enough for a third of the page width */
const PICTURE_SCALE = 14
const PICTURE_W = 82
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/**
 * Sheet for the players (no names of other players): title, period, what to do, every drill
 * with picture and description, and a tick table per week to fill in at home.
 */
export async function homeProgramPdf(program: HomeProgram, drills: LibraryEntry[], teamName: string): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, { renderSceneToCanvas }, { drawBlocks }] = await Promise.all([import('jspdf'), import('../export/renderDrill'), import('../export/exportDrill')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const title = program.title.trim() || 'Heimprogramm'
  doc.setProperties({ title })
  let y = MARGIN + 5

  const font = (size: number, style: 'normal' | 'bold' = 'normal', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(gray)
  }
  const lineH = (size: number) => size * MM_PER_PT * 1.35
  const newPage = () => {
    doc.addPage('a4', 'portrait')
    y = MARGIN + 5
  }
  const ensure = (height: number) => {
    if (y + height > PAGE_H - MARGIN) newPage()
  }
  const paragraph = (text: string, size: number) => {
    font(size)
    for (const line of doc.splitTextToSize(text, WIDTH) as string[]) {
      ensure(lineH(size))
      doc.text(line, MARGIN, y)
      y += lineH(size)
    }
  }

  // Head: title, team and period, a line for the player's name.
  font(18, 'bold')
  doc.text(doc.splitTextToSize(title, WIDTH - 60)[0] ?? title, MARGIN, y)
  font(10, 'normal', 60)
  doc.text('Name: ______________________', PAGE_W - MARGIN, y, { align: 'right' })
  y += 7
  doc.text([teamName.trim(), `${dateText(program.from)} – ${dateText(program.to)}`].filter(Boolean).join(' · '), MARGIN, y)
  y += 8
  if (program.description.trim()) {
    paragraph(program.description.trim(), 11)
    y += 4
  }

  // The drills: picture on the left, description on the right.
  for (const [i, entry] of drills.entries()) {
    const { drill } = entry
    const canvas = await renderSceneToCanvas(drill.fieldType, drill.pitch, drill.scenes[0], PICTURE_SCALE, drill.images)
    const pictureH = Math.min(95, (PICTURE_W * canvas.height) / Math.max(1, canvas.width))
    const height = 8 + Math.max(pictureH, 30)
    ensure(height)
    font(12, 'bold')
    doc.text(`${i + 1}. ${drill.title.trim() || 'Übung ohne Titel'}`, MARGIN, y)
    y += 3
    doc.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', MARGIN, y, PICTURE_W, pictureH)
    const blocks = descriptionBlocks(drill.description, drill.sections, drillInfoLine(drill.info))
    font(9.5)
    if (blocks.length > 0) drawBlocks(doc, { x: MARGIN + PICTURE_W + 5, y: y - 3, maxWidth: WIDTH - PICTURE_W - 5, maxHeight: Math.max(pictureH, 30) + 2 }, blocks, 9.5)
    doc.setTextColor(0)
    y += Math.max(pictureH, 30) + 7
  }

  // Tick table: one row per week, Monday to Sunday with the date; days outside are grey.
  const rows = checklistRows(program)
  const labelW = 22
  const cellW = (WIDTH - labelW) / 7
  const cellH = 10
  ensure(14 + cellH * Math.min(rows.length, 3))
  font(12, 'bold')
  doc.text('Zum Abhaken', MARGIN, y)
  font(9, 'normal', 90)
  doc.text('Jeden Tag, an dem du geübt hast, ankreuzen.', MARGIN + 34, y)
  y += 4
  const head = () => {
    font(9, 'bold')
    WEEKDAYS.forEach((d, k) => doc.text(d, MARGIN + labelW + k * cellW + cellW / 2, y + 4, { align: 'center' }))
    y += 6
  }
  head()
  doc.setDrawColor(150)
  doc.setLineWidth(0.3)
  for (const row of rows) {
    if (y + cellH > PAGE_H - MARGIN) {
      newPage()
      head()
    }
    font(9, 'bold')
    doc.text(row.label, MARGIN + 1, y + cellH / 2 + 1.2)
    row.days.forEach((day, k) => {
      const x = MARGIN + labelW + k * cellW
      if (!day.inside) {
        doc.setFillColor(225, 225, 225)
        doc.rect(x, y, cellW, cellH, 'FD')
      } else doc.rect(x, y, cellW, cellH)
      const [, m, d] = day.date.split('-').map(Number)
      font(6.5, 'normal', day.inside ? 110 : 160)
      doc.text(`${d}.${m}.`, x + 1.2, y + 2.8)
    })
    y += cellH
  }

  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}
