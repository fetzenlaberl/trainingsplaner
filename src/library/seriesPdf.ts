import { sceneRows } from '../export/sceneSheet'
import { usePrintScenesStore } from '../store/printCropStore'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import type { LibraryEntry } from './library'
import type { DrillSeries } from './series'

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 14
const WIDTH = PAGE_W - 2 * MARGIN
const MM_PER_PT = 0.3528
const PICTURE_SCALE = 18
const PICTURE_MAX_H = 125

/**
 * The series on paper: an overview page with all steps and their notes, then one page per step
 * with the drill's picture and description.
 */
export async function seriesPdf(series: DrillSeries, entries: LibraryEntry[]): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, { renderDrillForPrint }, { descriptionHeight, drawBlocks }, { drawScenePicture, scenePictures }] = await Promise.all([import('jspdf'), import('../export/printDrill'), import('../export/exportDrill'), import('../export/sceneSheetPdf')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const title = series.title.trim() || 'Übungsreihe'
  doc.setProperties({ title })
  const byId = new Map(entries.map((e) => [e.id, e]))
  const total = series.steps.length
  let y = MARGIN + 5

  const font = (size: number, style: 'normal' | 'bold' | 'italic' = 'normal', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(gray)
  }
  const lineH = (size: number) => size * MM_PER_PT * 1.35
  const lines = (text: string, size: number, width: number) => {
    font(size)
    return doc.splitTextToSize(text, width) as string[]
  }

  // Overview: title, aim, the steps with number, drill, info and note.
  font(20, 'bold')
  doc.text(doc.splitTextToSize(title, WIDTH)[0] ?? title, MARGIN, y)
  y += 6
  font(10, 'normal', 90)
  doc.text(`Übungsreihe · ${total} ${total === 1 ? 'Schritt' : 'Schritte'}`, MARGIN, y)
  y += 8
  if (series.description.trim()) {
    for (const line of lines(series.description.trim(), 11, WIDTH)) {
      doc.text(line, MARGIN, y)
      y += lineH(11)
    }
    y += 4
  }
  series.steps.forEach((step, i) => {
    const entry = byId.get(step.entryId)
    const info = entry ? drillInfoLine(entry.drill.info) : ''
    const note = step.note.trim() ? lines(step.note.trim(), 10, WIDTH - 14) : []
    const height = 9 + (info ? 5 : 0) + note.length * lineH(10)
    if (y + height > PAGE_H - MARGIN) {
      doc.addPage('a4', 'portrait')
      y = MARGIN + 5
    }
    doc.setFillColor(4, 120, 87)
    doc.circle(MARGIN + 4, y - 1.4, 4, 'F')
    font(10, 'bold', 255)
    doc.text(String(i + 1), MARGIN + 4, y, { align: 'center' })
    font(12, 'bold', entry ? 0 : 150)
    doc.text(doc.splitTextToSize(entry ? entry.drill.title.trim() || 'Übung ohne Titel' : 'Übung nicht mehr in der Bibliothek', WIDTH - 14)[0] ?? '', MARGIN + 12, y)
    y += 5
    if (info) {
      font(9, 'normal', 100)
      doc.text(info, MARGIN + 12, y)
      y += 5
    }
    font(10, 'italic', 40)
    for (const line of note) {
      doc.text(line, MARGIN + 12, y)
      y += lineH(10)
    }
    y += 4
  })

  // One page per step (more when all scenes of a long drill are shown).
  const allScenes = usePrintScenesStore.getState().on
  for (const [i, step] of series.steps.entries()) {
    const entry = byId.get(step.entryId)
    if (!entry) continue
    const { drill } = entry
    doc.addPage('a4', 'portrait')
    y = MARGIN + 3
    font(9, 'normal', 100)
    doc.text(`${title} · Schritt ${i + 1}/${total}`, MARGIN, y)
    y += 8
    font(16, 'bold')
    doc.text(doc.splitTextToSize(drill.title.trim() || 'Übung ohne Titel', WIDTH)[0] ?? '', MARGIN, y)
    y += 4
    if (step.note.trim()) {
      const note = lines(step.note.trim(), 10, WIDTH - 8)
      const boxH = note.length * lineH(10) + 4
      doc.setFillColor(236, 253, 245)
      doc.setDrawColor(4, 120, 87)
      doc.setLineWidth(0.3)
      doc.rect(MARGIN, y, WIDTH, boxH, 'FD')
      font(10, 'normal', 20)
      note.forEach((line, k) => doc.text(line, MARGIN + 4, y + 2 + lineH(10) * (k + 0.8)))
      y += boxH + 4
    } else y += 2
    const blocks = descriptionBlocks(drill.description, drill.sections, drillInfoLine(drill.info))
    if (allScenes && drill.scenes.length > 1) {
      const ensure = (height: number) => {
        if (y + height <= PAGE_H - MARGIN) return
        doc.addPage('a4', 'portrait')
        y = MARGIN + 3
        font(9, 'normal', 100)
        doc.text(`${title} · Schritt ${i + 1}/${total} (Fortsetzung)`, MARGIN, y)
        y += 6
      }
      const pictures = await scenePictures(drill)
      let number = 0
      for (const row of sceneRows(pictures.length, Math.min(...pictures.map((p) => p.ratio)), WIDTH)) {
        ensure(row.height)
        for (const box of row.pictures) drawScenePicture(doc, { ...box, x: MARGIN + box.x, y }, pictures[number], ++number)
        y += row.height + 2
      }
      if (blocks.length > 0) {
        ensure(descriptionHeight(doc, blocks, 10.5)(WIDTH) + 1)
        font(10.5)
        drawBlocks(doc, { x: MARGIN, y, maxWidth: WIDTH, maxHeight: PAGE_H - MARGIN - y }, blocks, 10.5)
      }
      doc.setTextColor(0)
      continue
    }
    const canvas = await renderDrillForPrint(drill, PICTURE_SCALE)
    let pictureW = WIDTH
    let pictureH = (WIDTH * canvas.height) / Math.max(1, canvas.width)
    if (pictureH > PICTURE_MAX_H) {
      pictureW = (pictureW * PICTURE_MAX_H) / pictureH
      pictureH = PICTURE_MAX_H
    }
    doc.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', MARGIN + (WIDTH - pictureW) / 2, y, pictureW, pictureH)
    y += pictureH + 3
    font(10.5)
    if (blocks.length > 0) drawBlocks(doc, { x: MARGIN, y, maxWidth: WIDTH, maxHeight: PAGE_H - MARGIN - y }, blocks, 10.5)
    doc.setTextColor(0)
  }

  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}
