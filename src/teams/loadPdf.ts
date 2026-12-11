// "Belastung" of a team as an A4 landscape PDF: team bars of the weeks and the player table.
import { fileNameFromTitle } from '../model/serialize'
import { isoWeek } from '../sessions/week'
import { FLAG_TEXT, type PlayerLoadRow } from './load'
import { playerLabel } from './team'

const MARGIN = 14
const PAGE_W = 297
const PAGE_H = 210

export async function exportLoadPdf(teamName: string, weeks: string[], teamSeries: number[], rows: PlayerLoadRow[]): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Belastung ${teamName}` })
  const last = weeks.at(-1)!
  let y = MARGIN + 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`Belastung ${teamName}`, MARGIN, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90)
  doc.text(`bis KW ${isoWeek(last)} · Belastung = Anstrengung (1–10) × Minuten (AU)`, PAGE_W - MARGIN, y, { align: 'right' })
  doc.setTextColor(0)
  y += 8

  // Team bars
  const chartH = 30
  const colW = (PAGE_W - 2 * MARGIN) / weeks.length
  const max = Math.max(...teamSeries, 1)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  doc.text('Mannschaft (Schnitt je Spieler)', MARGIN, y)
  doc.setFont('helvetica', 'normal')
  y += 3
  teamSeries.forEach((v, i) => {
    const h = (v / max) * chartH
    const x = MARGIN + i * colW + colW * 0.2
    if (i === teamSeries.length - 1) doc.setFillColor(16, 150, 100)
    else doc.setFillColor(170, 178, 190)
    if (h > 0) doc.rect(x, y + chartH - h, colW * 0.6, h, 'F')
    doc.setFontSize(8)
    doc.setTextColor(60)
    if (v) doc.text(String(v), x + colW * 0.3, y + chartH - h - 1, { align: 'center' })
    doc.text(`KW${isoWeek(weeks[i])}`, x + colW * 0.3, y + chartH + 4, { align: 'center' })
  })
  doc.setTextColor(0)
  y += chartH + 11

  // Player table: number, name, one column per week, average, ratio, note
  const nameW = 52
  const weekW = 17
  const xs = { name: MARGIN, weeks: MARGIN + nameW, avg: MARGIN + nameW + weeks.length * weekW + 4 }
  const head = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('Spieler', xs.name, y)
    weeks.forEach((w, i) => doc.text(`KW${isoWeek(w)}`, xs.weeks + (i + 1) * weekW - 2, y, { align: 'right' }))
    doc.text('Schnitt 4 W.', xs.avg + 18, y, { align: 'right' })
    doc.text('×', xs.avg + 28, y, { align: 'right' })
    doc.text('Hinweis', xs.avg + 32, y)
    doc.setDrawColor(160)
    doc.line(MARGIN, y + 1.5, PAGE_W - MARGIN, y + 1.5)
    y += 6
    doc.setFont('helvetica', 'normal')
  }
  head()
  for (const r of rows) {
    if (y > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN + 4
      head()
    }
    doc.setFontSize(9.5)
    doc.text(playerLabel(r.player) || 'Ohne Namen', xs.name, y, { maxWidth: nameW - 2 })
    r.weeks.forEach((v, i) => doc.text(v ? String(v) : '–', xs.weeks + (i + 1) * weekW - 2, y, { align: 'right' }))
    doc.text(r.trend.average === null ? '–' : String(r.trend.average), xs.avg + 18, y, { align: 'right' })
    doc.text(r.trend.ratio === null ? '' : r.trend.ratio.toLocaleString('de'), xs.avg + 28, y, { align: 'right' })
    if (r.trend.flag === 'high') doc.setTextColor(200, 40, 40)
    else if (r.trend.flag === 'low') doc.setTextColor(30, 100, 170)
    doc.text(FLAG_TEXT[r.trend.flag], xs.avg + 32, y)
    doc.setTextColor(0)
    y += 5.5
  }
  doc.save(`${fileNameFromTitle(`Belastung ${teamName}`)}.pdf`)
}
