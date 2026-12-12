import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { dateText, matchPlayerLabel, matchTitle, type Match } from './match'
import { changeText, periodText, plannedMinutes, rotationChanges, type Rotation } from './rotation'

const MARGIN = 14

/** Substitution plan for the bench: table players × periods (A4 landscape, readable in black and white). */
export async function exportRotationPdf(match: Match, rotation: Rotation, teamName: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const title = matchTitle(match, teamName)
  doc.setProperties({ title: `Wechselplan ${title}` })
  const label = (id: string) => matchPlayerLabel(match.players.find((p) => p.playerId === id))
  let y = MARGIN + 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(`Wechselplan · ${title}`, MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(
    [dateText(match.date), `${rotation.onField} auf dem Feld`, rotation.keeperId ? `Tor: ${label(rotation.keeperId)}` : ''].filter(Boolean).join(' · '),
    MARGIN,
    y,
  )
  y += 8

  const minutes = plannedMinutes(rotation)
  const rows = match.players
  const nameWidth = 55
  const minWidth = 16
  const cellWidth = Math.min(22, (297 - 2 * MARGIN - nameWidth - minWidth) / rotation.periods.length)
  const rowHeight = Math.min(8, (210 - MARGIN - y - 40) / Math.max(1, rows.length + 1))

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Spieler', MARGIN, y)
  rotation.periods.forEach((p, i) => doc.text(periodText(p), MARGIN + nameWidth + i * cellWidth + cellWidth / 2, y, { align: 'center' }))
  doc.text('Min.', MARGIN + nameWidth + rotation.periods.length * cellWidth + minWidth - 2, y, { align: 'right' })
  doc.setDrawColor(150)
  doc.line(MARGIN, y + 1.5, MARGIN + nameWidth + rotation.periods.length * cellWidth + minWidth, y + 1.5)
  y += rowHeight
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  for (const p of rows) {
    doc.text(matchPlayerLabel(p), MARGIN, y)
    rotation.periods.forEach((period, i) => {
      const x = MARGIN + nameWidth + i * cellWidth
      if (period.ids.includes(p.playerId)) {
        doc.setFillColor(60, 60, 60)
        doc.rect(x + 1, y - rowHeight + 2.5, cellWidth - 2, rowHeight - 2, 'F')
      } else {
        doc.setDrawColor(190, 190, 190)
        doc.rect(x + 1, y - rowHeight + 2.5, cellWidth - 2, rowHeight - 2)
      }
    })
    doc.text(String(minutes.get(p.playerId) ?? 0), MARGIN + nameWidth + rotation.periods.length * cellWidth + minWidth - 2, y, { align: 'right' })
    y += rowHeight
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.text('Wechsel', MARGIN, y)
  doc.setFont('helvetica', 'normal')
  y += 5.5
  const changes = rotationChanges(rotation)
  if (changes.length === 0) doc.text('Keine Wechsel geplant.', MARGIN, y)
  for (const c of changes) {
    if (y > 210 - MARGIN) {
      doc.addPage()
      y = MARGIN + 4
    }
    const lines = doc.splitTextToSize(changeText(c, label), 297 - 2 * MARGIN) as string[]
    doc.text(lines, MARGIN, y)
    y += lines.length * 5
  }
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Wechselplan ${title}`)}.pdf`)
}
