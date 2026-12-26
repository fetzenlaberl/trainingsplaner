// "Gesprächsblatt": one talk on A4 with the agreements and lines to sign, for player and parents.
import { fileNameFromTitle } from '../model/serialize'
import { formatDate } from '../sessions/session'
import { agreementLines, peopleText, type PlayerTalk } from './playerTalks'
import { playerLabel, type Team, type TeamPlayer } from './team'

const MARGIN = 20
const PAGE_W = 210
const PAGE_H = 297
const WIDTH = PAGE_W - 2 * MARGIN
const MM_PER_PT = 0.3528
/** Lines to write on by hand when nothing is agreed yet */
const BLANK_LINES = 6

/** Who signs: everybody who took part, the coach always. */
export function talkSigners(talk: PlayerTalk): string[] {
  return [...(talk.people.includes('player') ? ['Spieler'] : []), ...(talk.people.includes('parents') ? ['Eltern'] : []), 'Trainer']
}

/** `discussed`: also print what was discussed (only when asked, the sheet often goes to parents). Observations are never printed. */
export async function talkPdf(team: Team, player: TeamPlayer, talk: PlayerTalk, discussed = false): Promise<{ blob: Blob; fileName: string }> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const name = player.name || playerLabel(player) || 'Spieler'
  doc.setProperties({ title: `Gesprächsblatt ${name}` })
  let y = MARGIN + 3

  const ensure = (height: number) => {
    if (y + height > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN + 3
    }
  }
  const font = (size: number, style: 'normal' | 'bold' = 'normal', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(gray)
  }
  const paragraph = (text: string, x = MARGIN) => {
    font(11)
    const h = 11 * MM_PER_PT * 1.35
    for (const line of doc.splitTextToSize(text, PAGE_W - MARGIN - x) as string[]) {
      ensure(h)
      doc.text(line, x, y)
      y += h
    }
  }
  const heading = (text: string) => {
    ensure(18)
    y += 5
    font(13, 'bold')
    doc.text(text, MARGIN, y)
    doc.setDrawColor(200)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, y + 1.8, PAGE_W - MARGIN, y + 1.8)
    y += 8
  }

  font(20, 'bold')
  doc.text('Gesprächsblatt', MARGIN, y)
  y += 9
  font(13, 'bold')
  for (const line of doc.splitTextToSize(`${name}${player.number ? ` (Nr. ${player.number})` : ''}`, WIDTH) as string[]) {
    doc.text(line, MARGIN, y)
    y += 6
  }
  paragraph([team.name, `Gespräch am ${formatDate(talk.date)}`].filter(Boolean).join(' · '))
  if (talk.people.length > 0) paragraph(`Dabei: ${peopleText(talk.people)}`)

  if (discussed && talk.discussed.trim()) {
    heading('Besprochen')
    paragraph(talk.discussed.trim())
  }

  heading('Vereinbart')
  const agreed = agreementLines(talk.agreed)
  agreed.forEach((line, i) => {
    ensure(6)
    font(11, 'bold')
    doc.text(`${i + 1}.`, MARGIN, y)
    paragraph(line, MARGIN + 9)
    y += 2
  })
  if (agreed.length === 0) {
    doc.setDrawColor(150)
    for (let i = 0; i < BLANK_LINES; i++) {
      y += 6
      doc.line(MARGIN, y, PAGE_W - MARGIN, y)
      y += 4
    }
  }

  // Signatures side by side, never split over two pages
  const signers = talkSigners(talk)
  ensure(45)
  y += 34
  const gap = 8
  const w = (WIDTH - 2 * gap) / 3
  signers.forEach((who, i) => {
    const x = MARGIN + i * (w + gap)
    doc.setDrawColor(90)
    doc.line(x, y, x + w, y)
    font(9, 'normal', 90)
    doc.text(`Datum, Unterschrift ${who}`, x, y + 4.5)
  })

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    font(8, 'normal', 130)
    doc.text('Vertraulich – nur für Spieler, Eltern und Trainerteam.', MARGIN, PAGE_H - 9)
    if (pages > 1) doc.text(`Seite ${i} von ${pages}`, PAGE_W - MARGIN, PAGE_H - 9, { align: 'right' })
  }
  return { blob: doc.output('blob'), fileName: `Gesprächsblatt ${fileNameFromTitle(name)} ${talk.date}.pdf` }
}
