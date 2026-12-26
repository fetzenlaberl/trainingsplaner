// "Entwicklungsbogen": one player's development on A4 for talks with players and parents.
import type { jsPDF as JsPdf } from 'jspdf'
import { fileNameFromTitle } from '../model/serialize'
import { listAttendanceMarked } from './attendanceDb'
import { dateText, isPlayed } from './match'
import { listMatches } from './matchDb'
import { RATING_AREAS, ratingTrend, sortedGoals, sortedObservations, sortedRatings } from './playerProfile'
import { attendanceText, homeText, inRange, playerSeasonRows, presetRange } from './seasonStats'
import { markText } from './performance'
import { listHomePrograms } from './homeProgramDb'
import { homeEntries } from './homeProgram'
import { playerTagHistory, tagHistoryText } from './tagSeason'
import { playerLabel, type Team, type TeamPlayer } from './team'

const MARGIN = 15
const PAGE_W = 210
const PAGE_H = 297
const WIDTH = PAGE_W - 2 * MARGIN
const MM_PER_PT = 0.3528

/** `observations`: also print the dated notes (only when asked, the sheet often goes to parents). */
export async function developmentPdf(team: Team, player: TeamPlayer, today: string, observations = false): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, matches, attendance, programs] = await Promise.all([
    import('jspdf'),
    listMatches().catch(() => []),
    listAttendanceMarked().catch(() => []),
    listHomePrograms().catch(() => []),
  ])
  const range = presetRange('season', today)
  const row = playerSeasonRows(
    team,
    matches.filter((m) => m.teamId === team.id && isPlayed(m, today) && inRange(m.date, range)),
    attendance.filter((a) => a.teamId === team.id && inRange(a.date, range)),
    homeEntries(programs.filter((p) => p.teamId === team.id)).filter((e) => inRange(e.date, range)),
  ).find((r) => r.playerId === player.id)

  const doc: JsPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const name = player.name || playerLabel(player) || 'Spieler'
  doc.setProperties({ title: `Entwicklungsbogen ${name}` })
  const profile = player.profile
  let y = MARGIN + 5

  const ensure = (height: number) => {
    if (y + height > PAGE_H - MARGIN - 6) {
      doc.addPage()
      y = MARGIN + 3
    }
  }
  const font = (size: number, style: 'normal' | 'bold' = 'normal', gray = 0) => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(gray)
  }
  const lineH = (size: number) => size * MM_PER_PT * 1.3
  const paragraph = (text: string, size = 10, x = MARGIN, width = WIDTH, gray = 0) => {
    font(size, 'normal', gray)
    for (const line of doc.splitTextToSize(text, width) as string[]) {
      ensure(lineH(size))
      doc.text(line, x, y)
      y += lineH(size)
    }
  }
  const heading = (text: string) => {
    ensure(14)
    y += 3
    font(12, 'bold')
    doc.text(text, MARGIN, y)
    doc.setDrawColor(200)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, y + 1.5, PAGE_W - MARGIN, y + 1.5)
    y += 7
  }

  // Head
  font(18, 'bold')
  doc.text('Entwicklungsbogen', MARGIN, y)
  y += 8
  font(12, 'bold')
  doc.text(`${name}${player.number ? ` (Nr. ${player.number})` : ''}`, MARGIN, y)
  font(10, 'normal', 90)
  doc.text(`${team.name} · Stand ${dateText(today)}`, PAGE_W - MARGIN, y, { align: 'right' })
  y += 6
  if (row) {
    const season = `${range.from.slice(0, 4)}/${range.to.slice(2, 4)}`
    paragraph(
      `Saison ${season}: Training ${attendanceText(row)}${row.homeRecorded ? ` · Heimprogramm ${homeText(row)}` : ''} · ${row.appearances} Spiele (${row.starts} in der Startelf) · ${row.minutes} Minuten · ${row.goals} Tore · ${row.assists} Vorlagen${row.matchMarks ? ` · Note Spiele Ø ${markText(row.matchMark)} (0–5)` : ''}${row.trainingMarks ? ` · Note Training Ø ${markText(row.trainingMark)}` : ''}${row.motmMatches + row.motmTrainings ? ` · Man of the Match ${row.motmMatches + row.motmTrainings}x` : ''}`,
      10,
      MARGIN,
      WIDTH,
      60,
    )
  }

  const history = playerTagHistory(
    player.id,
    matches.filter((m) => m.teamId === team.id && isPlayed(m, today) && inRange(m.date, range)),
  )
  if (history.length > 0) {
    paragraph(`Analyse: ${tagHistoryText(history)} (nur erfasste Aktionen)`, 10, MARGIN, WIDTH, 60)
    font(8.5, 'bold', 90)
    ensure(lineH(8.5) * (history.length + 1))
    const cx = [MARGIN, MARGIN + 92, MARGIN + 112, MARGIN + 134, MARGIN + 156]
    ;['Spiel', 'Min.', 'Aktionen', 'Pass', 'Zweikampf'].forEach((t, i) => doc.text(t, cx[i], y))
    y += lineH(8.5)
    font(8.5, 'normal', 60)
    for (const h of history) {
      ensure(lineH(8.5))
      doc.text(`${dateText(h.date)} ${h.opponent}`.slice(0, 48), cx[0], y)
      doc.text(h.minutes === null ? '?' : String(h.minutes), cx[1], y)
      doc.text(String(h.total), cx[2], y)
      doc.text(h.pass === null ? '–' : `${h.pass} %`, cx[3], y)
      doc.text(h.duel === null ? '–' : `${h.duel} %`, cx[4], y)
      y += lineH(8.5)
    }
  }

  // Strengths and areas to work on side by side
  heading('Stärken und Baustellen')
  const colW = (WIDTH - 8) / 2
  const startY = y
  const column = (title: string, text: string, x: number) => {
    y = startY
    font(10, 'bold')
    doc.text(title, x, y)
    y += lineH(10) + 0.5
    paragraph(text.trim() || '–', 10, x, colW)
    return y
  }
  const endLeft = column('Stärken', profile?.strengths ?? '', MARGIN)
  const endRight = column('Baustellen', profile?.weaknesses ?? '', MARGIN + colW + 8)
  y = Math.max(endLeft, endRight)

  // Goals
  heading('Ziele')
  const goals = sortedGoals(profile?.goals ?? [])
  if (goals.length === 0) paragraph('Noch keine Ziele.', 10, MARGIN, WIDTH, 110)
  for (const g of goals) {
    const status = g.doneAt ? `erreicht am ${dateText(g.doneAt)}` : g.due ? `bis ${dateText(g.due)}${g.due < today ? ' (überfällig)' : ''}` : 'offen'
    const lines = doc.splitTextToSize(g.text.trim() || '–', WIDTH - 50) as string[]
    ensure(lines.length * lineH(10) + 1)
    // Box: empty = open, ticked = reached
    doc.setDrawColor(90)
    doc.setLineWidth(0.3)
    doc.rect(MARGIN, y - 3, 3.2, 3.2)
    if (g.doneAt) {
      doc.setLineWidth(0.5)
      doc.line(MARGIN + 0.6, y - 1.5, MARGIN + 1.4, y - 0.4)
      doc.line(MARGIN + 1.4, y - 0.4, MARGIN + 2.8, y - 2.6)
    }
    font(10, 'normal', g.doneAt ? 110 : 0)
    lines.forEach((line, i) => doc.text(line, MARGIN + 6, y + i * lineH(10)))
    font(9, 'normal', g.doneAt ? 110 : 80)
    if (!g.doneAt && g.due && g.due < today) doc.setTextColor(200, 100, 0)
    doc.text(status, PAGE_W - MARGIN, y, { align: 'right' })
    y += lines.length * lineH(10) + 1.2
  }

  // Assessments: trend bars per area, then the table
  const ratings = sortedRatings(profile?.ratings ?? [])
  heading('Einschätzungen (1 = Anfang, 5 = sehr gut)')
  if (ratings.length === 0) paragraph('Noch keine Einschätzung.', 10, MARGIN, WIDTH, 110)
  else {
    ensure(RATING_AREAS.length * 9 + 4)
    const barW = 6
    const barMaxH = 6.5
    for (const { key, name: areaName } of RATING_AREAS) {
      const trend = ratingTrend(ratings, key)
      font(10, 'normal')
      doc.text(areaName, MARGIN, y + 1)
      trend.forEach((t, i) => {
        const h = (t.score / 5) * barMaxH
        const x = MARGIN + 28 + i * (barW + 2)
        doc.setFillColor(...((i === trend.length - 1 ? [16, 150, 100] : [170, 178, 190]) as [number, number, number]))
        doc.rect(x, y + 2 - h, barW, h, 'F')
        font(7, 'normal', 80)
        doc.text(String(t.score), x + barW / 2, y + 4.6, { align: 'center' })
      })
      if (trend.length === 0) {
        font(10, 'normal', 150)
        doc.text('–', MARGIN + 28, y + 1)
      }
      y += 9.5
    }
    y += 2

    const cols = [
      { title: 'Datum', x: MARGIN, w: 22 },
      ...RATING_AREAS.map((a, i) => ({ title: a.name, x: MARGIN + 22 + i * 19, w: 19 })),
      { title: 'Kommentar', x: MARGIN + 22 + 4 * 19, w: WIDTH - 22 - 4 * 19 },
    ]
    const head = () => {
      font(9, 'bold')
      for (const c of cols) doc.text(c.title, c.x, y)
      doc.setDrawColor(160)
      doc.setLineWidth(0.2)
      doc.line(MARGIN, y + 1.5, PAGE_W - MARGIN, y + 1.5)
      y += 5.5
    }
    ensure(12)
    head()
    for (const r of ratings) {
      font(9, 'normal')
      const comment = doc.splitTextToSize(r.comment.trim() || '', cols[5].w) as string[]
      const h = Math.max(1, comment.length) * lineH(9) + 1.2
      if (y + h > PAGE_H - MARGIN - 6) {
        doc.addPage()
        y = MARGIN + 3
        head()
        font(9, 'normal')
      }
      doc.text(dateText(r.date), cols[0].x, y)
      RATING_AREAS.forEach(({ key }, i) => doc.text(r.scores[key] !== undefined ? String(r.scores[key]) : '–', cols[1 + i].x + 3, y))
      comment.forEach((line, i) => doc.text(line, cols[5].x, y + i * lineH(9)))
      y += h
    }
  }

  const notes = observations ? sortedObservations(profile?.observations).filter((o) => o.text.trim()) : []
  if (notes.length > 0) {
    heading('Beobachtungen')
    for (const o of notes) {
      ensure(lineH(10))
      font(10, 'bold', 80)
      doc.text(dateText(o.date), MARGIN, y)
      paragraph(o.text.trim(), 10, MARGIN + 24, WIDTH - 24)
      y += 1.2
    }
  }

  // Footer on every page
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    font(8, 'normal', 130)
    doc.text('Vertraulich – nur für das Gespräch mit Spieler und Eltern.', MARGIN, PAGE_H - 9)
    if (pages > 1) doc.text(`Seite ${i} von ${pages}`, PAGE_W - MARGIN, PAGE_H - 9, { align: 'right' })
  }

  return { blob: doc.output('blob'), fileName: `Entwicklungsbogen ${fileNameFromTitle(name)}.pdf` }
}
