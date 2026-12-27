import { sceneRows } from '../export/sceneSheet'
import { usePrintScenesStore } from '../store/printCropStore'
import type { LibraryEntry } from '../library/library'
import { descriptionBlocks } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { fileNameFromTitle } from '../model/serialize'
import { checklistRows, homeShareText, shortDay, type HomeProgram, type HomeStatus } from './homeProgram'
import type { ParticipantTable } from './homeParticipants'
import { dateText } from './match'
import { markColor, markText } from './performance'
import { hexRgb } from './ratingsExport'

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
  const [{ jsPDF }, { renderDrillForPrint }, { descriptionHeight, drawBlocks }, { drawScenePicture, scenePictures }] = await Promise.all([import('jspdf'), import('../export/printDrill'), import('../export/exportDrill'), import('../export/sceneSheetPdf')])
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
  const allScenes = usePrintScenesStore.getState().on
  for (const [i, entry] of drills.entries()) {
    const { drill } = entry
    const heading = `${i + 1}. ${drill.title.trim() || 'Übung ohne Titel'}`
    const blocks = descriptionBlocks(drill.description, drill.sections, drillInfoLine(drill.info))
    // "Alle Szenen zeigen": the pictures in rows, the description below in full width.
    if (allScenes && drill.scenes.length > 1) {
      const pictures = await scenePictures(drill)
      const rows = sceneRows(pictures.length, Math.min(...pictures.map((p) => p.ratio)), WIDTH)
      ensure(3 + rows[0].height)
      font(12, 'bold')
      doc.text(heading, MARGIN, y)
      y += 3
      let number = 0
      for (const row of rows) {
        ensure(row.height)
        for (const box of row.pictures) drawScenePicture(doc, { ...box, x: MARGIN + box.x, y }, pictures[number], ++number)
        y += row.height + 2
      }
      if (blocks.length > 0) {
        const textH = descriptionHeight(doc, blocks, 9.5)(WIDTH) + 1
        y += 2
        ensure(textH)
        drawBlocks(doc, { x: MARGIN, y: y - 3, maxWidth: WIDTH, maxHeight: Math.min(textH, PAGE_H - MARGIN - y + 3) }, blocks, 9.5)
        y += textH
      }
      doc.setTextColor(0)
      y += 6
      continue
    }
    const canvas = await renderDrillForPrint(drill, PICTURE_SCALE)
    const pictureH = Math.min(95, (PICTURE_W * canvas.height) / Math.max(1, canvas.width))
    const height = 8 + Math.max(pictureH, 30)
    ensure(height)
    font(12, 'bold')
    doc.text(heading, MARGIN, y)
    y += 3
    doc.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', MARGIN, y, PICTURE_W, pictureH)
    font(9.5)
    if (blocks.length > 0) drawBlocks(doc, { x: MARGIN + PICTURE_W + 5, y: y - 3, maxWidth: WIDTH - PICTURE_W - 5, maxHeight: Math.max(pictureH, 30) + 2 }, blocks, 9.5)
    doc.setTextColor(0)
    y += Math.max(pictureH, 30) + 7
  }

  // With units: one row per unit (day, title, what to do) and a box to tick.
  if (program.units?.length) {
    const boxW = 14
    const dayW = 22
    const textW = WIDTH - dayW - boxW - 4
    ensure(14)
    font(12, 'bold')
    doc.text('Einheiten zum Abhaken', MARGIN, y)
    y += 6
    doc.setDrawColor(150)
    doc.setLineWidth(0.3)
    for (const unit of program.units) {
      const content = unit.content.trim() ? (doc.splitTextToSize(unit.content.trim(), textW) as string[]) : []
      font(9)
      const shown = content.slice(0, 8)
      const rowH = Math.max(11, 6 + lineH(9) * shown.length + 2)
      ensure(rowH)
      doc.rect(MARGIN, y, WIDTH, rowH)
      font(9, 'bold')
      doc.text(shortDay(unit.date), MARGIN + 1.5, y + 4.5)
      font(10, 'bold')
      doc.text((doc.splitTextToSize(unit.title.trim() || 'Einheit', textW) as string[])[0] ?? '', MARGIN + dayW, y + 4.5)
      font(9, 'normal', 60)
      shown.forEach((line, k) => doc.text(line, MARGIN + dayW, y + 8.5 + lineH(9) * k))
      doc.rect(MARGIN + WIDTH - boxW + 3, y + 2.5, 7, 7)
      y += rowH
    }
    font(8, 'normal', 110)
    ensure(6)
    doc.text('Jede Einheit, die du gemacht hast, ankreuzen.', MARGIN, y + 4)
    return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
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

/** Participant list for the coach (has names): A4 landscape, a column per week, share per player. */
export async function participantPdf(program: HomeProgram, table: ParticipantTable, teamName: string): Promise<{ blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const title = `Teilnehmerliste ${program.title.trim() || 'Heimprogramm'}`
  doc.setProperties({ title })
  const pageW = 297
  const pageH = 210
  const nameW = 55
  const shareW = table.hasScores ? 52 : 38
  const colW = Math.min(22, (pageW - 2 * MARGIN - nameW - shareW) / Math.max(1, table.periods.length))
  const rowH = 7
  let y = MARGIN + 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(title, MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(90)
  doc.text([teamName.trim(), `${dateText(program.from)} – ${dateText(program.to)}`, 'nur für das Trainerteam'].filter(Boolean).join(' · '), MARGIN, y)
  doc.setTextColor(0)
  y += 8
  const colX = (k: number) => MARGIN + nameW + k * colW + colW / 2
  const withUnits = (program.units?.length ?? 0) > 0
  const head = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(table.periods.length > 10 ? 6.5 : 8)
    table.labels.forEach((label, k) => doc.text(table.periods.length > 1 ? label.split(' · ')[0] : 'Zeitraum', colX(k), y, { align: 'center' }))
    doc.text(table.hasScores ? 'Anteil · Note Ø' : 'Anteil', pageW - MARGIN, y, { align: 'right' })
    if (withUnits) {
      // Second line with the unit's title, cut to the column.
      y += 3.2
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(5.8)
      table.labels.forEach((label, k) => {
        const name = label.split(' · ').slice(1).join(' · ').replace(/^Heimprogramm\s*/i, '')
        doc.text((doc.splitTextToSize(name, colW - 1) as string[])[0] ?? '', colX(k), y, { align: 'center' })
      })
    }
    doc.setDrawColor(150)
    doc.line(MARGIN, y + 1.5, pageW - MARGIN, y + 1.5)
    y += 6
  }
  const mark = (status: HomeStatus | null, x: number, cy: number) => {
    if (status === 'done') {
      doc.setDrawColor(22, 163, 74)
      doc.setLineWidth(0.6)
      doc.line(x - 1.6, cy, x - 0.4, cy + 1.2)
      doc.line(x - 0.4, cy + 1.2, x + 1.8, cy - 1.4)
    } else if (status === 'partial') {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(202, 138, 4)
      doc.text('½', x, cy + 1.2, { align: 'center' })
      doc.setTextColor(0)
    } else if (status === 'sick' || status === 'own') {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      if (status === 'sick') doc.setTextColor(124, 58, 237)
      else doc.setTextColor(8, 145, 178)
      doc.text(status === 'sick' ? 'K' : 'R', x, cy + 1.2, { align: 'center' })
      doc.setTextColor(0)
    } else if (status === 'missed') {
      doc.setDrawColor(220, 38, 38)
      doc.setLineWidth(0.6)
      doc.line(x - 1.3, cy - 1.3, x + 1.3, cy + 1.3)
      doc.line(x - 1.3, cy + 1.3, x + 1.3, cy - 1.3)
    } else {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(170)
      doc.text('–', x, cy + 1, { align: 'center' })
      doc.setTextColor(0)
    }
    doc.setLineWidth(0.2)
  }
  head()
  table.rows.forEach((r, i) => {
    if (y + rowH > pageH - MARGIN - 10) {
      doc.addPage('a4', 'landscape')
      y = MARGIN + 5
      head()
    }
    if (i % 2 === 1) {
      doc.setFillColor(242, 242, 242)
      doc.rect(MARGIN, y - 4.6, pageW - 2 * MARGIN, rowH, 'F')
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text(`${r.number ? `${r.number}  ` : ''}${r.name}`, MARGIN + 1, y)
    r.statuses.forEach((s, k) => {
      const score = r.scores[k]
      mark(s, colX(k) - (score !== null ? 2.2 : 0), y - 1.2)
      if (score !== null) {
        // Coloured chip like the match ratings (0 grey … 5 blue)
        doc.setFillColor(...hexRgb(markColor(score)))
        doc.roundedRect(colX(k) + 0.9, y - 3, 3.8, 3.7, 0.6, 0.6, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.5)
        doc.setTextColor(score === 3 || score === 0 ? 20 : 255)
        doc.text(String(score), colX(k) + 2.8, y, { align: 'center' })
        doc.setTextColor(0)
      }
    })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text(homeShareText(r.share) + (r.share.avgScore !== null ? ` · Ø ${markText(r.share.avgScore)}` : ''), pageW - MARGIN, y, { align: 'right' })
    y += rowH
  })
  // Counts per week below the table.
  doc.setDrawColor(150)
  doc.line(MARGIN, y - 4, pageW - MARGIN, y - 4)
  doc.setFontSize(7.5)
  for (const [key, label] of [['done', 'gemacht'], ['partial', 'teilweise'], ['missed', 'nicht gemacht'], ['sick', 'K krank / verletzt'], ['own', 'R Reha / eigenes Programm'], ['open', 'offen']] as const) {
    doc.setFont('helvetica', 'bold')
    doc.text(label, MARGIN + 1, y)
    doc.setFont('helvetica', 'normal')
    table.totals.forEach((t, k) => doc.text(String(t[key]), colX(k), y, { align: 'center' }))
    y += 4.5
  }
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}
