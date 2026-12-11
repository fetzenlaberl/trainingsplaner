// Page "Analyse" of the match report PDF: comparison own team / opponent, player table and
// where the actions happened. Readable in black and white; only tagged actions count.

import type { jsPDF } from 'jspdf'
import type { Match } from './match'
import { PITCH_LENGTH, PITCH_WIDTH, type TagSide } from './matchTagData'
import { BOX_DEPTH, BOX_WIDTH, CENTRE_CIRCLE } from './tagPitch'
import { cellText, comparisonRows, HEAT_COLS, HEAT_ROWS, heatGrid, opponentPlayerRows, ownPlayerRows, PLAYER_ACTIONS, type PlayerTagRow } from './tagStats'

const MARGIN = 18
const PAGE_HEIGHT = 297
const LINE = 5
/** Shorter column titles for the narrow PDF table */
const PDF_SHORT: Record<string, string> = { recovery: 'Gewinn', loss: 'Verlust' }

export function addTagPage(doc: jsPDF, match: Match, opponent: string): void {
  const tags = match.tags ?? []
  if (tags.length === 0) return
  doc.addPage()
  const width = 210 - 2 * MARGIN
  let y = MARGIN

  const ensure = (height: number) => {
    if (y + height > PAGE_HEIGHT - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }
  const heading = (value: string) => {
    ensure(LINE * 3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(value, MARGIN, y)
    doc.setDrawColor(180)
    doc.line(MARGIN, y + 1.5, MARGIN + width, y + 1.5)
    y += LINE + 2
  }

  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Analyse', MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(
    `Nur erfasste Aktionen: ${tags.length} (${match.tagMode === 'scouting' ? 'Gegnerbeobachtung' : 'eigenes Spiel'}). Quoten nur aus Aktionen mit Ergebnis.`,
    MARGIN,
    y,
  )
  y += LINE + 2

  heading(`Wir und ${opponent}`)
  const cols = [MARGIN + 120, MARGIN + 150]
  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  doc.text('Wir', cols[0], y, { align: 'right' })
  doc.text('Gegner', cols[1], y, { align: 'right' })
  y += LINE
  for (const r of comparisonRows(tags)) {
    if (r.indent && !(r.own ?? 0) && !(r.opponent ?? 0)) continue
    if (!r.indent && r.key !== 'all' && !r.own && !r.opponent) continue
    ensure(LINE)
    const v = (n: number | null) => (n === null ? '–' : r.kind === 'rate' ? `${n} %` : String(n))
    doc.setFont('helvetica', r.indent ? 'normal' : 'bold')
    doc.setFontSize(r.indent ? 8.5 : 10)
    doc.text(r.label, MARGIN + (r.indent ? 5 : 0), y)
    doc.text(v(r.own), cols[0], y, { align: 'right' })
    doc.text(v(r.opponent), cols[1], y, { align: 'right' })
    y += r.indent ? LINE - 1 : LINE - 0.3
  }

  const table = (title: string, rows: PlayerTagRow[], withMinutes: boolean) => {
    if (rows.length === 0) return
    y += 2
    heading(title)
    const fixed = withMinutes ? ['Min.', 'Akt.', '/90'] : ['Akt.']
    const start = MARGIN + 42
    const step = (width - 42) / (fixed.length + PLAYER_ACTIONS.length)
    const x = (i: number) => start + step * (i + 1) - 1
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text('Spieler', MARGIN, y)
    ;[...fixed, ...PLAYER_ACTIONS.map((a) => PDF_SHORT[a.id] ?? a.short)].forEach((h, i) => doc.text(h, x(i), y, { align: 'right' }))
    y += LINE - 0.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    for (const r of rows) {
      ensure(LINE)
      doc.text(doc.splitTextToSize(r.label, 40)[0] as string, MARGIN, y)
      const cells = [
        ...(withMinutes ? [r.minutes === null ? '?' : String(r.minutes), String(r.total), r.per90 === null ? '–' : r.per90.toLocaleString('de-AT')] : [String(r.total)]),
        ...PLAYER_ACTIONS.map((a) => cellText(r.actions[a.id])),
      ]
      cells.forEach((c, i) => doc.text(c, x(i), y, { align: 'right' }))
      y += LINE - 0.6
    }
    doc.setFontSize(7.5)
    doc.text('Zelle: Anzahl · Quote' + (withMinutes ? '; /90 = Aktionen pro 90 Minuten' : ''), MARGIN, y + 1)
    y += LINE
  }
  table('Unsere Spieler', ownPlayerRows(match, tags, true), true)
  if (match.tagMode === 'scouting') table('Gegnerspieler', opponentPlayerRows(match, tags), false)

  const sides: TagSide[] = ['own', 'opponent']
  const grids = sides.map((side) => ({ side, grid: heatGrid(tags, { side, playerId: null, action: null }) })).filter((g) => g.grid.placed > 0)
  if (grids.length === 0) return
  const pitchW = (width - 8) / 2
  const pitchH = (pitchW * PITCH_WIDTH) / PITCH_LENGTH
  y += 2
  ensure(pitchH + LINE * 4)
  heading('Wo auf dem Feld? (wir spielen nach rechts)')
  grids.forEach(({ side, grid }, i) => {
    const left = MARGIN + i * (pitchW + 8)
    const sx = pitchW / PITCH_LENGTH
    const sy = pitchH / PITCH_WIDTH
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(`${side === 'own' ? 'Wir' : opponent}: ${grid.placed} mit Ort${grid.unplaced ? `, ${grid.unplaced} ohne` : ''}`, left, y)
    const top = y + 2
    for (let r = 0; r < HEAT_ROWS; r++) {
      for (let c = 0; c < HEAT_COLS; c++) {
        const count = grid.cells[r][c]
        if (!count) continue
        const shade = Math.round(225 - 175 * (count / grid.max))
        doc.setFillColor(shade, shade, shade)
        doc.rect(left + (c * pitchW) / HEAT_COLS, top + (r * pitchH) / HEAT_ROWS, pitchW / HEAT_COLS, pitchH / HEAT_ROWS, 'F')
      }
    }
    doc.setDrawColor(90)
    doc.setLineWidth(0.25)
    doc.rect(left, top, pitchW, pitchH)
    doc.line(left + pitchW / 2, top, left + pitchW / 2, top + pitchH)
    doc.circle(left + pitchW / 2, top + pitchH / 2, CENTRE_CIRCLE * sx)
    const boxY = top + ((PITCH_WIDTH - BOX_WIDTH) / 2) * sy
    doc.rect(left, boxY, BOX_DEPTH * sx, BOX_WIDTH * sy)
    doc.rect(left + pitchW - BOX_DEPTH * sx, boxY, BOX_DEPTH * sx, BOX_WIDTH * sy)
  })
  y += pitchH + LINE + 2
}
