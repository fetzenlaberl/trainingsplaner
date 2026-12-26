import { motmPlayerName } from '../export/messages'
import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import {
  dateText,
  eventText,
  halfTimeText,
  matchPlayerLabel,
  matchTitle,
  isPlayed,
  scoreText,
  sortedEvents,
  type Match,
} from './match'
import { matchLength, matchPlayerStats, playedStats } from './matchStats'
import { addTagPage } from './tagPdf'

const MARGIN = 18
const PAGE_HEIGHT = 297
const LINE = 5.6

/** Match report as an A4 PDF (text only, readable when printed in black and white). */
export async function exportMatchPdf(match: Match, teamName: string, today: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const title = matchTitle(match, teamName)
  doc.setProperties({ title: `Spielbericht ${title}` })
  const width = 210 - 2 * MARGIN
  let y = MARGIN

  const ensure = (height: number) => {
    if (y + height > PAGE_HEIGHT - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }
  const text = (value: string, size = 11, style: 'normal' | 'bold' = 'normal', x = MARGIN) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    const lines: string[] = doc.splitTextToSize(value, width - (x - MARGIN))
    for (const line of lines) {
      ensure(LINE)
      doc.text(line, x, y)
      y += size * 0.3528 * 1.4
    }
  }
  const heading = (value: string) => {
    y += 3
    ensure(LINE * 2)
    text(value, 13, 'bold')
    doc.setDrawColor(180)
    doc.line(MARGIN, y - 3.2, MARGIN + width, y - 3.2)
    y += 1
  }

  doc.setTextColor(0)
  text('Spielbericht', 10)
  text([dateText(match.date), match.time, match.competition].filter(Boolean).join(' · '), 10)
  y += 2
  text(title, 18, 'bold')
  const half = halfTimeText(match)
  if (isPlayed(match, today)) text(`${scoreText(match)}${half ? `  (Halbzeit ${half})` : ''}`, 22, 'bold')
  else text('Noch nicht gespielt', 14, 'bold')
  text(match.venue === 'home' ? 'Heimspiel' : 'Auswärtsspiel', 10)
  const motm = motmPlayerName(match)
  if (motm) text(`Man of the Match: ${motm}`, 11, 'bold')

  const starters = match.players.filter((p) => p.role === 'starter')
  const bench = match.players.filter((p) => p.role === 'bench')
  heading(`Startelf (${starters.length})`)
  text(starters.map(matchPlayerLabel).join(', ') || '–')
  heading(`Ersatzbank (${bench.length})`)
  text(bench.map(matchPlayerLabel).join(', ') || '–')

  const played = isPlayed(match, today) ? playedStats(matchPlayerStats(match)) : []
  if (played.length > 0) {
    heading(`Spielminuten (${matchLength(match)} min Spieldauer)`)
    const cols = [MARGIN + 100, MARGIN + 118, MARGIN + 136]
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    ensure(LINE)
    doc.text('Spieler', MARGIN, y)
    doc.text('Min.', cols[0], y, { align: 'right' })
    doc.text('Tore', cols[1], y, { align: 'right' })
    doc.text('Vorl.', cols[2], y, { align: 'right' })
    doc.text('Karten', cols[2] + 6, y)
    y += LINE
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    for (const s of played) {
      ensure(LINE)
      doc.text([s.number, s.name].filter(Boolean).join(' ') + (s.started ? '' : ' (eingewechselt)'), MARGIN, y)
      doc.text(s.minutes === null ? '?' : String(s.minutes), cols[0], y, { align: 'right' })
      if (s.goals) doc.text(String(s.goals), cols[1], y, { align: 'right' })
      if (s.assists) doc.text(String(s.assists), cols[2], y, { align: 'right' })
      const cards = [s.yellow && 'Gelb', s.yellowRed && 'Gelb-Rot', s.red && 'Rot'].filter(Boolean).join(', ')
      if (cards) doc.text(cards, cols[2] + 6, y)
      y += LINE
    }
  }

  heading('Spielverlauf')
  const events = sortedEvents(match.events)
  if (events.length === 0) text('Keine Ereignisse eingetragen.')
  for (const event of events) {
    ensure(LINE)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(event.minute ? `${event.minute}.` : '–', MARGIN, y)
    text(eventText(event, match.players), 11, 'normal', MARGIN + 16)
  }

  if (match.notes.trim()) {
    heading('Notizen')
    text(match.notes.trim())
  }

  addTagPage(doc, match, match.opponent || 'Gegner')

  const name = fileNameFromTitle(`Spielbericht ${match.date} ${match.opponent}`)
  downloadBlob(doc.output('blob'), `${name}.pdf`)
}
