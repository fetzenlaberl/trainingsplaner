import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { cellText, columnTitle, FORM_COUNT, type GridSource, type MarkGrid } from './markGrid'
import { markColor, markText, NOT_PLAYED } from './performance'
import { hexRgb } from './ratingsExport'

const MARGIN = 12
const PAGE_W = 297
const PAGE_H = 210
const NAME_W = 52
const CELL_W = 9
const SUM_W = 14
const HEAD_H = 30
const MAX_ROW_H = 6
const MIN_ROW_H = 4.6
/** Match/training columns per page (more go on further pages) */
export const COLUMNS_PER_PAGE = Math.floor((PAGE_W - 2 * MARGIN - NAME_W - 3 * SUM_W) / CELL_W)

const SOURCE_TEXT: Record<GridSource, string> = { matches: 'Spiele', trainings: 'Trainings', both: 'Spiele und Trainings' }

/** "Notenübersicht" as A4 landscape: coloured cells, MotM, average, form. */
export async function exportMarkGridPdf(teamName: string, rangeLabel: string, source: GridSource, grid: MarkGrid): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Notenübersicht ${teamName}` })
  const chunks: number[][] = []
  const all = grid.columns.map((_, i) => i)
  for (let i = 0; i < Math.max(1, all.length); i += COLUMNS_PER_PAGE) chunks.push(all.slice(i, i + COLUMNS_PER_PAGE))

  let first = true
  chunks.forEach((chunk, page) => {
    const cellX = (k: number) => MARGIN + NAME_W + k * CELL_W
    const sumX = MARGIN + NAME_W + chunk.length * CELL_W
    // Header of a page; returns where the rows start
    const head = () => {
      if (!first) doc.addPage()
      first = false
      let y = MARGIN + 4
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(15)
      doc.text(`Notenübersicht ${teamName}`, MARGIN, y)
      y += 6
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.text(
        `${SOURCE_TEXT[source]} · ${rangeLabel}${chunks.length > 1 ? ` · Seite ${page + 1} von ${chunks.length}` : ''} · 5 sehr gut, 4 gut, 3 Durchschnitt, 2 schwach, 1 Totalversager, 0 nicht eingesetzt · * = Man of the Match`,
        MARGIN,
        y,
      )
      y += 4
      // Headings (turned upright) above the cells
      doc.setFontSize(7.5)
      chunk.forEach((col, k) => {
        const c = grid.columns[col]
        const title = `${c.kind === 'training' ? 'T ' : ''}${columnTitle(c)}`
        doc.text(title.length > 28 ? `${title.slice(0, 27)}…` : title, cellX(k) + CELL_W / 2 + 1.2, y + HEAD_H - 1, { angle: 90 })
      })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      const sums = ['Ø', `Form (${FORM_COUNT})`, 'MotM']
      sums.forEach((t, i) => doc.text(t, sumX + i * SUM_W + SUM_W / 2, y + HEAD_H - 1, { align: 'center' }))
      doc.text('Spieler', MARGIN + 1, y + HEAD_H - 1)
      y += HEAD_H + 1.5
      doc.setDrawColor(160)
      doc.line(MARGIN, y - 1.5, sumX + 3 * SUM_W, y - 1.5)
      return y
    }
    let y = head()
    // Smaller rows for a big squad, further pages when it still does not fit
    const ROW_H = Math.max(MIN_ROW_H, Math.min(MAX_ROW_H, (PAGE_H - MARGIN - y) / Math.max(1, grid.rows.length)))

    grid.rows.forEach((r, i) => {
      if (y + ROW_H > PAGE_H - MARGIN) y = head()
      if (i % 2 === 1) {
        doc.setFillColor(244, 244, 244)
        doc.rect(MARGIN, y - 0.5, sumX + 3 * SUM_W - MARGIN, ROW_H, 'F')
      }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(0)
      const name = `${r.number ? `${r.number}  ` : ''}${r.name || 'Ohne Namen'}`
      doc.text(name.length > 30 ? `${name.slice(0, 29)}…` : name, MARGIN + 1, y + ROW_H / 2 + 1.3)
      chunk.forEach((col, k) => {
        const c = r.cells[col]
        if (c.mark !== null) {
          doc.setFillColor(...hexRgb(markColor(c.mark)))
          doc.roundedRect(cellX(k) + 0.6, y, CELL_W - 1.2, ROW_H - 1, 0.8, 0.8, 'F')
          const light = Math.round(c.mark) === 3 || c.mark === NOT_PLAYED
          doc.setTextColor(light ? 20 : 255)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          doc.text(cellText(c, '*'), cellX(k) + CELL_W / 2, y + (ROW_H - 1) / 2 + 1.1, { align: 'center' })
          doc.setTextColor(0)
        } else if (c.motm) {
          doc.setFontSize(8)
          doc.text('*', cellX(k) + CELL_W / 2, y + (ROW_H - 1) / 2 + 1.1, { align: 'center' })
        }
      })
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      if (r.average !== null) {
        const [cr, cg, cb] = hexRgb(markColor(r.average))
        doc.setTextColor(Math.round(r.average) === 3 ? 150 : cr, Math.round(r.average) === 3 ? 120 : cg, Math.round(r.average) === 3 ? 0 : cb)
      }
      doc.text(markText(r.average), sumX + SUM_W / 2, y + ROW_H / 2 + 1.3, { align: 'center' })
      doc.setTextColor(0)
      doc.setFont('helvetica', 'normal')
      doc.text(markText(r.form) + (r.trend === 'up' ? ' +' : r.trend === 'down' ? ' -' : ''), sumX + SUM_W * 1.5, y + ROW_H / 2 + 1.3, { align: 'center' })
      doc.text(r.motm ? String(r.motm) : '', sumX + SUM_W * 2.5, y + ROW_H / 2 + 1.3, { align: 'center' })
      y += ROW_H
    })
    if (grid.columns.length === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text('Im Zeitraum gibt es noch keine Bewertungen.', MARGIN, y + 6)
    }
  })
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Notenuebersicht ${teamName}`)}.pdf`)
}
