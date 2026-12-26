// "Halbzeitbilanz": the comparison of two date ranges as an A4 PDF for the coaching staff.
import { pdfText } from '../export/pdfText'
import { fileNameFromTitle } from '../model/serialize'
import { dateText } from './match'
import {
  compareHighlights,
  MIN_DATA,
  PLAYER_METRICS,
  rangeProblem,
  signedText,
  valueText,
  type CompareValue,
  type Highlight,
  type RangePair,
  type SeasonComparison,
} from './seasonCompare'
import { rangeText } from './seasonPdf'

const MARGIN = 15
const PAGE_W = 210
const PAGE_H = 297
const RIGHT = PAGE_W - MARGIN
/** Below this the footer starts */
const BOTTOM = PAGE_H - 16
const ROW = 6

export async function seasonComparePdf(teamName: string, title: string, ranges: RangePair, c: SeasonComparison, today: string): Promise<{ blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: pdfText(`${title} ${teamName}`) })
  let y = MARGIN + 4

  const font = (size: number, style: 'normal' | 'bold' = 'normal', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(gray)
  }
  /** Cut to the width with "…" in letters the font knows, so long names never run into the next column. */
  const fit = (raw: string, width: number) => {
    const text = pdfText(raw)
    if (doc.getTextWidth(text) <= width) return text
    let cut = text
    while (cut && doc.getTextWidth(`${cut}…`) > width) cut = cut.slice(0, -1)
    return `${cut.trimEnd()}…`
  }
  const rule = (at: number, gray = 200) => {
    doc.setDrawColor(gray)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, at, RIGHT, at)
  }
  const heading = (text: string) => {
    font(13, 'bold')
    doc.text(text, MARGIN, y)
    y += 6
  }
  /** Green = better, brown = worse; the sign says it too, for black and white prints. */
  const changeColour = (value: CompareValue, lowerIsBetter = false) => {
    if (!value.change) doc.setTextColor(110)
    else if (value.change > 0 !== lowerIsBetter) doc.setTextColor(0, 110, 60)
    else doc.setTextColor(170, 70, 0)
  }

  font(18, 'bold')
  doc.text(fit(`${title} ${teamName}`, RIGHT - MARGIN), MARGIN, y)
  y += 6
  font(10, 'normal', 90)
  doc.text(`Stand ${dateText(today)}`, MARGIN, y)
  y += 6
  const problem = rangeProblem(ranges)
  if (problem) {
    font(9, 'bold', 60)
    for (const line of doc.splitTextToSize(`Achtung: ${problem}`, RIGHT - MARGIN) as string[]) {
      doc.text(line, MARGIN, y)
      y += 4.5
    }
  }
  y += 4

  // Team: both ranges next to each other
  heading('Mannschaft')
  const teamCols = [MARGIN + 105, MARGIN + 150, RIGHT]
  font(9, 'bold')
  doc.text('Vorher', teamCols[0], y, { align: 'right' })
  doc.text('Nachher', teamCols[1], y, { align: 'right' })
  doc.text('Veränderung', teamCols[2], y, { align: 'right' })
  y += 4
  font(8, 'normal', 90)
  doc.text(rangeText(ranges.before), teamCols[0], y, { align: 'right' })
  doc.text(rangeText(ranges.after), teamCols[1], y, { align: 'right' })
  rule(y + 1.8, 150)
  y += ROW
  const teamRow = (name: string, before: string, after: string, value?: CompareValue, lowerIsBetter = false) => {
    font(10)
    doc.text(name, MARGIN, y)
    doc.text(before, teamCols[0], y, { align: 'right' })
    doc.text(after, teamCols[1], y, { align: 'right' })
    if (value) {
      font(10, 'bold')
      changeColour(value, lowerIsBetter)
      doc.text(signedText(value), teamCols[2], y, { align: 'right' })
    }
    rule(y + 1.8, 225)
    y += ROW
  }
  const both = (name: string, pick: (r: SeasonComparison['records']['before']) => string) => teamRow(name, pick(c.records.before), pick(c.records.after))
  both('Spiele', (r) => String(r.games))
  both('Siege / Unentschieden / Niederlagen', (r) => `${r.wins} / ${r.draws} / ${r.losses}`)
  both('Punkte', (r) => String(r.wins * 3 + r.draws))
  both('Tore', (r) => `${r.goalsFor}:${r.goalsAgainst}`)
  teamRow('Trainings mit Anwesenheit', String(c.trainings.before), String(c.trainings.after))
  for (const r of c.team) teamRow(r.name, valueText(r.value.before, r.unit), valueText(r.value.after, r.unit), r.value, r.lowerIsBetter)
  y += 6

  // Short lists, two next to each other
  const lists = compareHighlights(c)
  const gap = 8
  const width = (RIGHT - MARGIN - gap) / 2
  const list = (x: number, name: string, items: Highlight[], empty: string) => {
    let at = y
    font(11, 'bold')
    doc.text(name, x, at)
    doc.setDrawColor(150)
    doc.line(x, at + 1.8, x + width, at + 1.8)
    at += ROW
    if (items.length === 0) {
      font(9, 'normal', 110)
      doc.text(empty, x, at)
      at += 5
    }
    for (const i of items) {
      if (i.change === undefined) {
        font(9.5)
        doc.text(i.text, x + width, at, { align: 'right' })
        doc.text(fit(i.player, width - doc.getTextWidth(i.text) - 3), x, at)
        at += 5
        continue
      }
      // Name and change, below it what changed
      font(9.5, 'bold')
      doc.text(i.change, x + width, at, { align: 'right' })
      const used = doc.getTextWidth(i.change) + 3
      font(9.5)
      doc.text(fit(i.player, width - used), x, at)
      font(8.5, 'normal', 90)
      doc.text(i.text, x, at + 3.9)
      at += 9.2
    }
    return at
  }
  heading('Auffällig')
  y = Math.max(list(MARGIN, 'Meiste Spielzeit', lists.minutes, 'Noch keine Spielminuten'), list(MARGIN + width + gap, 'Beste Trainingsbeteiligung', lists.attendance, `Erst ab ${MIN_DATA} Trainings`)) + 4
  const none = 'Keine größere Veränderung'
  y = Math.max(list(MARGIN, 'Größte Verbesserungen', lists.up, none), list(MARGIN + width + gap, 'Größte Rückgänge', lists.down, none)) + 1
  font(8, 'normal', 110)
  doc.text('Spielzeit und Beteiligung aus beiden Zeiträumen zusammen. Veränderungen ab 10 Prozentpunkten oder einer halben Note.', MARGIN, y)
  y += 10

  // All players: value pair and change per metric
  if (c.players.length > 0) {
    const nameX = MARGIN + 9
    const colW = 30
    const first = RIGHT - 13 - colW * PLAYER_METRICS.length
    const head = () => {
      heading('Alle Spieler')
      font(8.5, 'bold')
      doc.text('Nr.', MARGIN + 6, y, { align: 'right' })
      doc.text('Spieler', nameX, y)
      PLAYER_METRICS.forEach((m, i) => doc.text(m.name, first + colW * (i + 1) - 11, y, { align: 'right' }))
      doc.text('Tore', RIGHT, y, { align: 'right' })
      rule(y + 1.8, 150)
      y += ROW
    }
    // A table that fits on one page is not split
    const height = 12 + ROW * c.players.length + 8
    if (y + Math.min(height, BOTTOM - MARGIN - 4) > BOTTOM) {
      doc.addPage()
      y = MARGIN + 4
    }
    head()
    c.players.forEach((r, n) => {
      if (y > BOTTOM) {
        doc.addPage()
        y = MARGIN + 4
        head()
      }
      if (n % 2 === 1) {
        doc.setFillColor(243, 243, 243)
        doc.rect(MARGIN, y - 4.2, RIGHT - MARGIN, ROW, 'F')
      }
      font(9)
      doc.text(r.number, MARGIN + 6, y, { align: 'right' })
      doc.text(fit(r.name || 'Ohne Namen', first - nameX - 1), nameX, y)
      PLAYER_METRICS.forEach((m, i) => {
        const v = r.values[m.key]
        const x = first + colW * (i + 1) - 11
        font(9)
        if (v.before !== null || v.after !== null) doc.text(`${valueText(v.before, '')} / ${valueText(v.after, m.unit)}`, x, y, { align: 'right' })
        if (v.change !== null) {
          font(8, 'bold')
          changeColour(v)
          doc.text(v.change === 0 ? '=' : signedText(v), x + 1.5, y)
        }
      })
      font(9)
      doc.text(`${r.before.goals} / ${r.after.goals}`, RIGHT, y, { align: 'right' })
      y += ROW
    })
    if (y + 4 > BOTTOM + 4) {
      doc.addPage()
      y = MARGIN + 4
    }
    font(8, 'normal', 110)
    doc.text(`Vorher / Nachher, dahinter die Veränderung (erst ab ${MIN_DATA} Spielen, Trainings oder Noten in beiden Zeiträumen). Noten 0–5.`, MARGIN, y + 1)
  }

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    font(8, 'bold', 90)
    doc.text('Nur fürs Trainerteam', MARGIN, PAGE_H - 8)
    font(8, 'normal', 130)
    if (pages > 1) doc.text(`Seite ${i} von ${pages}`, RIGHT, PAGE_H - 8, { align: 'right' })
  }
  return { blob: doc.output('blob'), fileName: `${fileNameFromTitle(`${title} ${teamName}`)} ${today}.pdf` }
}
