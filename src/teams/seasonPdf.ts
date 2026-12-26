import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { dateText } from './match'
import { attendanceText, cardsText, markPairText, type DateRange, type PlayerSeasonRow, type TeamRecord } from './seasonStats'
import { cellText, PLAYER_ACTIONS, type ComparisonRow } from './tagStats'
import type { TagSeasonRow } from './tagSeason'

const MARGIN = 14

export function rangeText(range: DateRange): string {
  if (!range.from && !range.to) return 'alle Daten'
  if (!range.to) return `ab ${dateText(range.from)}`
  if (!range.from) return `bis ${dateText(range.to)}`
  return `${dateText(range.from)} – ${dateText(range.to)}`
}

/** Season evaluation as an A4 landscape PDF: team record and the player table. */
export async function exportSeasonPdf(
  teamName: string,
  range: DateRange,
  record: TeamRecord,
  trainings: number,
  rows: PlayerSeasonRow[],
  /** Tagged actions: number of matches with tags, comparison and players (own page; left out without tags) */
  tags?: { matches: number; comparison: ComparisonRow[]; players: TagSeasonRow[] },
): Promise<void> {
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
    { title: 'Training', x: MARGIN + 104, align: 'right', value: attendanceText },
    { title: 'HP', x: MARGIN + 112, align: 'right', value: (r) => (r.soloPct === null ? '' : `${r.soloPct} %`) },
    { title: 'Heim', x: MARGIN + 120, align: 'right', value: (r) => (r.homePct === null ? '' : `${r.homePct} %`) },
    { title: 'Note S/T', x: MARGIN + 138, align: 'right', value: (r) => (r.matchMark === null && r.trainingMark === null ? '' : markPairText(r)) },
    { title: 'Einsätze', x: MARGIN + 154, align: 'right', value: (r) => String(r.appearances) },
    { title: 'Startelf', x: MARGIN + 168, align: 'right', value: (r) => String(r.starts) },
    { title: 'Minuten', x: MARGIN + 186, align: 'right', value: (r) => String(r.minutes) + (r.unknownMinutes ? '*' : '') },
    { title: 'Spielzeit', x: MARGIN + 204, align: 'right', value: (r) => (r.playPct === null ? '' : `${r.playPct} %`) },
    { title: 'Tore', x: MARGIN + 216, align: 'right', value: (r) => String(r.goals || '') },
    { title: 'Vorl.', x: MARGIN + 228, align: 'right', value: (r) => String(r.assists || '') },
    { title: 'G/GR/R', x: MARGIN + 246, align: 'right', value: cardsText },
    { title: 'Ausfall', x: MARGIN + 266, align: 'right', value: (r) => (r.absenceDays ? `${r.absenceDays} T.` : '') },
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
  if (tags && tags.matches > 0) addTagSeasonPage(doc, tags)
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Auswertung ${teamName}`)}.pdf`)
}

type Doc = InstanceType<typeof import('jspdf').jsPDF>

/** Page "Getaggte Aktionen": own team vs opponents, then the players (only tagged actions). */
function addTagSeasonPage(doc: Doc, tags: { matches: number; comparison: ComparisonRow[]; players: TagSeasonRow[] }) {
  const pageHeight = 210
  const right = 297 - MARGIN
  doc.addPage()
  let y = MARGIN + 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('Getaggte Aktionen', MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`Nur erfasste Aktionen aus ${tags.matches} ${tags.matches === 1 ? 'Spiel' : 'Spielen'} mit Analyse. Minuten und /90 nur aus Spielen, in denen unsere Spieler getaggt wurden.`, MARGIN, y)
  y += 8

  // Comparison in two columns of rows next to the player table would be cramped: left block, players below.
  const main = tags.comparison.filter((r) => !r.indent || r.kind === 'rate')
  const shown = main.filter((r) => r.key === 'all' || r.kind === 'rate' ? r.own !== null || r.opponent !== null : (r.own ?? 0) + (r.opponent ?? 0) > 0)
  doc.setFont('helvetica', 'bold')
  doc.text('Wir', MARGIN + 95, y, { align: 'right' })
  doc.text('Gegner', MARGIN + 120, y, { align: 'right' })
  y += 5
  for (const r of shown) {
    const v = (n: number | null) => (n === null ? '–' : r.kind === 'rate' ? `${n} %` : String(n))
    doc.setFont('helvetica', r.indent ? 'normal' : 'bold')
    doc.text(r.label, MARGIN + (r.indent ? 4 : 0), y)
    doc.text(v(r.own), MARGIN + 95, y, { align: 'right' })
    doc.text(v(r.opponent), MARGIN + 120, y, { align: 'right' })
    y += 4.6
  }
  if (tags.players.length === 0) return
  y += 4
  const titles = ['Spiele', 'Min.', 'Akt.', '/90', ...PLAYER_ACTIONS.map((a) => a.label)]
  const start = MARGIN + 60
  const step = (right - start) / titles.length
  const x = (i: number) => start + step * (i + 1)
  const head = () => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.text('Spieler', MARGIN, y)
    titles.forEach((t, i) => doc.text(t, x(i), y, { align: 'right' }))
    doc.setDrawColor(160)
    doc.line(MARGIN, y + 1.5, right, y + 1.5)
    y += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
  }
  head()
  tags.players.forEach((r, i) => {
    if (y > pageHeight - MARGIN) {
      doc.addPage()
      y = MARGIN + 4
      head()
    }
    if (i % 2 === 1) {
      doc.setFillColor(242, 242, 242)
      doc.rect(MARGIN, y - 3.8, right - MARGIN, 5.2, 'F')
    }
    doc.text(([r.number, r.name].filter(Boolean).join(' ') + (r.inSquad ? '' : ' (ehem.)')).slice(0, 34), MARGIN, y)
    const cells = [String(r.matches), String(r.minutes) + (r.unknownMinutes ? '*' : ''), String(r.total), r.per90 === null ? '–' : r.per90.toLocaleString('de-AT'), ...PLAYER_ACTIONS.map((a) => cellText(r.actions[a.id]))]
    cells.forEach((c, k) => doc.text(c, x(k), y, { align: 'right' }))
    y += 5.2
  })
  doc.setFontSize(8)
  doc.text('Zelle: Anzahl · Quote (gelungen von gelungen + misslungen).', MARGIN, Math.min(y + 3, pageHeight - 6))
}
