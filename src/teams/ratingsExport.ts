// The rating of one match or training as a sheet: one row per player with the points per
// criterion (detailed mode) or the mark, the total and the note – as CSV for Excel and as PDF.

import { fileNameFromTitle } from '../model/serialize'
import { DEFAULT_CRITERIA, markText, ratingTotal, teamAverage, type Ratings } from './performance'
import { safeCell } from './tagExport'
import { playerLabel, type TeamPlayer } from './team'

const rated = (r: Ratings | undefined, players: TeamPlayer[]) => players.filter((p) => r?.players[p.id])

/** Semicolon-separated, UTF-8 with BOM; decimals with a comma. */
export function ratingsCsv(r: Ratings | undefined, players: TeamPlayer[]): string {
  const criteria = r?.detailed ? (r.criteria ?? DEFAULT_CRITERIA) : []
  const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
  const lines = [
    line(['Nr.', 'Name', ...criteria.map((c) => `${c.name} (${c.weight} %)`), r?.detailed ? 'Gesamt' : 'Note', 'Notiz']),
    ...rated(r, players).map((p) => {
      const pr = r!.players[p.id]
      const total = ratingTotal(r, p.id)
      return line([p.number, p.name.trim() || playerLabel(p), ...criteria.map((c) => pr.parts?.[c.id] ?? ''), total === null ? '' : markText(total), pr.note ?? ''])
    }),
  ]
  return '﻿' + lines.join('\r\n') + '\r\n'
}

/** A4 landscape: head with title and line below, table, team average. */
export async function ratingsPdf(r: Ratings | undefined, players: TeamPlayer[], title: string, subtitle: string): Promise<{ blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  doc.setProperties({ title })
  const pageW = 297
  const pageH = 210
  const margin = 14
  const criteria = r?.detailed ? (r.criteria ?? DEFAULT_CRITERIA) : []
  const list = rated(r, players)
  const nameW = 46
  const totalW = 20
  const noteW = criteria.length ? 48 : 150
  const colW = criteria.length ? Math.min(26, (pageW - 2 * margin - nameW - totalW - noteW) / criteria.length) : 0
  let y = margin + 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(title, margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(90)
  doc.text(subtitle, margin, y)
  doc.setTextColor(0)
  y += 9
  const totalX = margin + nameW + criteria.length * colW + totalW / 2
  const noteX = margin + nameW + criteria.length * colW + totalW + 3
  const head = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('Spieler', margin + 1, y)
    criteria.forEach((c, k) => {
      const x = margin + nameW + k * colW + colW / 2
      doc.text((doc.splitTextToSize(c.name, colW - 1) as string[]).slice(0, 2), x, y - 3, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.text(`${c.weight} %`, x, y + 3.5, { align: 'center' })
      doc.setFont('helvetica', 'bold')
    })
    doc.text(criteria.length ? 'Gesamt' : 'Note', totalX, y, { align: 'center' })
    doc.text('Notiz', noteX, y)
    doc.setDrawColor(150)
    doc.line(margin, y + 5, pageW - margin, y + 5)
    y += 10
  }
  head()
  list.forEach((p, i) => {
    const pr = r!.players[p.id]
    const note = pr.note ? (doc.splitTextToSize(pr.note, pageW - margin - noteX) as string[]).slice(0, 2) : []
    const rowH = Math.max(7, 3 + note.length * 3.8)
    if (y + rowH > pageH - margin) {
      doc.addPage('a4', 'landscape')
      y = margin + 8
      head()
    }
    if (i % 2 === 1) {
      doc.setFillColor(242, 242, 242)
      doc.rect(margin, y - 4.6, pageW - 2 * margin, rowH, 'F')
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text(`${p.number ? `${p.number}  ` : ''}${p.name.trim() || playerLabel(p)}`, margin + 1, y)
    criteria.forEach((c, k) => {
      const v = pr.parts?.[c.id]
      if (v !== undefined) doc.text(String(v), margin + nameW + k * colW + colW / 2, y, { align: 'center' })
    })
    doc.setFont('helvetica', 'bold')
    doc.text(markText(ratingTotal(r, p.id)), totalX, y, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    note.forEach((t, k) => doc.text(t, noteX, y + k * 3.8))
    y += rowH
  })
  doc.setDrawColor(150)
  doc.line(margin, y - 3.5, pageW - margin, y - 3.5)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(`Mannschaft Ø ${markText(teamAverage(r, players.map((p) => p.id)))} · ${list.length} bewertet`, margin + 1, y + 2)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(110)
  doc.text(
    criteria.length ? 'Punkte 1–10 je Eigenschaft (10 = überragend); Gesamt = nach Gewichtung gemittelt. Nur für das Trainerteam.' : 'Leistungsnote 1–10 (10 = überragend). Nur für das Trainerteam.',
    margin + 1,
    y + 7,
  )
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}
