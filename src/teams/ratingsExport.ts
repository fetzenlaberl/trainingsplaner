// The rating of one match or training as a sheet: one row per player with the points per
// criterion (detailed mode) or the mark, the total and the note – as CSV for Excel and as PDF.

import { fileNameFromTitle } from '../model/serialize'
import { DEFAULT_CRITERIA, markColor, markLevel, markText, notPlayed, ratingTotal, teamAverage, type Ratings } from './performance'
import { safeCell } from './tagExport'
import { playerLabel, type TeamPlayer } from './team'

const rated = (r: Ratings | undefined, players: TeamPlayer[]) => players.filter((p) => r?.players[p.id] || r?.motm === p.id)

/** Mark column: the total, "0" for not played, empty without a mark. */
const totalText = (r: Ratings | undefined, id: string) => {
  if (notPlayed(r, id)) return '0'
  const total = ratingTotal(r, id)
  return total === null ? '' : markText(total)
}

export const hexRgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** Semicolon-separated, UTF-8 with BOM; decimals with a comma. */
export function ratingsCsv(r: Ratings | undefined, players: TeamPlayer[]): string {
  const criteria = r?.detailed ? (r.criteria ?? DEFAULT_CRITERIA) : []
  const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
  const lines = [
    line(['Nr.', 'Name', ...criteria.map((c) => `${c.name} (${c.weight} %)`), r?.detailed ? 'Gesamt' : 'Note', 'Man of the Match', 'Notiz']),
    ...rated(r, players).map((p) => {
      const pr = r!.players[p.id] ?? {}
      return line([p.number, p.name.trim() || playerLabel(p), ...criteria.map((c) => pr.parts?.[c.id] ?? ''), totalText(r, p.id), r?.motm === p.id ? 'ja' : '', pr.note ?? ''])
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
    const pr = r!.players[p.id] ?? {}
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
    doc.text(`${p.number ? `${p.number}  ` : ''}${p.name.trim() || playerLabel(p)}${r?.motm === p.id ? '  (Man of the Match)' : ''}`, margin + 1, y)
    criteria.forEach((c, k) => {
      const v = pr.parts?.[c.id]
      if (v !== undefined) doc.text(String(v), margin + nameW + k * colW + colW / 2, y, { align: 'center' })
    })
    doc.setFont('helvetica', 'bold')
    const total = notPlayed(r, p.id) ? 0 : ratingTotal(r, p.id)
    if (total !== null) {
      doc.setFillColor(...hexRgb(markColor(total)))
      doc.roundedRect(totalX - 6, y - 3.6, 12, 5, 1, 1, 'F')
      const light = markLevel(total).mark === 3 || markLevel(total).mark === 0
      doc.setTextColor(light ? 20 : 255)
      doc.text(totalText(r, p.id), totalX, y, { align: 'center' })
      doc.setTextColor(0)
    }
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
    `${criteria.length ? 'Punkte 1–5 je Eigenschaft; Gesamt = nach Gewichtung gemittelt. ' : ''}Note: 5 sehr gut · 4 gut · 3 Durchschnitt · 2 schwach · 1 Totalversager · 0 nicht eingesetzt (zählt nicht im Schnitt). Nur für das Trainerteam.`,
    margin + 1,
    y + 7,
  )
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(title)}.pdf` }
}
