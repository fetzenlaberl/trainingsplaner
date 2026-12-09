import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { dateText } from './match'
import { attendanceText, cardsText, type DateRange, type PlayerSeasonRow, type TeamRecord } from './seasonStats'

const MARGIN = 14

export function rangeText(range: DateRange): string {
  if (!range.from && !range.to) return 'alle Daten'
  if (!range.to) return `ab ${dateText(range.from)}`
  if (!range.from) return `bis ${dateText(range.to)}`
  return `${dateText(range.from)} – ${dateText(range.to)}`
}

/** Season evaluation as an A4 landscape PDF: team record and the player table. */
export async function exportSeasonPdf(teamName: string, range: DateRange, record: TeamRecord, trainings: number, rows: PlayerSeasonRow[]): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: `Auswertung ${teamName}` })
  const pageHeight = 210
  let y = MARGIN + 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`Auswertung ${teamName}`, MARGIN, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(
    `${rangeText(range)} · ${record.games} Spiele: ${record.wins} S, ${record.draws} U, ${record.losses} N · Tore ${record.goalsFor}:${record.goalsAgainst} · ${trainings} Trainings mit Anwesenheit`,
    MARGIN,
    y,
  )
  y += 9

  // Column x positions: left-aligned text columns, right-aligned number columns.
  const cols: { title: string; x: number; align: 'left' | 'right'; value: (r: PlayerSeasonRow) => string }[] = [
    { title: 'Nr.', x: MARGIN + 8, align: 'right', value: (r) => r.number },
    { title: 'Spieler', x: MARGIN + 12, align: 'left', value: (r) => r.name + (r.inSquad ? '' : ' (nicht mehr im Kader)') },
    { title: 'Training', x: MARGIN + 130, align: 'right', value: attendanceText },
    { title: 'Einsätze', x: MARGIN + 150, align: 'right', value: (r) => String(r.appearances) },
    { title: 'Startelf', x: MARGIN + 168, align: 'right', value: (r) => String(r.starts) },
    { title: 'Minuten', x: MARGIN + 188, align: 'right', value: (r) => String(r.minutes) + (r.unknownMinutes ? '*' : '') },
    { title: 'Tore', x: MARGIN + 202, align: 'right', value: (r) => String(r.goals || '') },
    { title: 'Vorl.', x: MARGIN + 216, align: 'right', value: (r) => String(r.assists || '') },
    { title: 'G/GR/R', x: MARGIN + 238, align: 'right', value: cardsText },
  ]
  const head = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    for (const c of cols) doc.text(c.title, c.x, y, { align: c.align })
    doc.setDrawColor(160)
    doc.line(MARGIN, y + 1.5, 297 - MARGIN, y + 1.5)
    y += 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
  }
  head()
  rows.forEach((r, i) => {
    if (y > pageHeight - MARGIN) {
      doc.addPage()
      y = MARGIN + 4
      head()
    }
    if (i % 2 === 1) {
      doc.setFillColor(242, 242, 242)
      doc.rect(MARGIN, y - 4, 297 - 2 * MARGIN, 5.6, 'F')
    }
    for (const c of cols) doc.text(c.value(r), c.x, y, { align: c.align })
    y += 5.6
  })
  if (rows.some((r) => r.unknownMinutes)) {
    y += 3
    doc.setFontSize(8)
    doc.text('* In mindestens einem Spiel fehlt bei einem Wechsel oder Platzverweis die Minute; diese Minuten fehlen in der Summe.', MARGIN, Math.min(y, pageHeight - 6))
  }
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Auswertung ${teamName}`)}.pdf`)
}
