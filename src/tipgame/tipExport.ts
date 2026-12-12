// Tip game as PDF (ranking, league table and every match day with all tips) and CSV for Excel.

import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { safeCell } from '../teams/tagExport'
import { bonusHits } from './tipBonus'
import { dayPoints, dayWinners, jokerOf, kickoffText, leagueTable, mainCompetition, matchPoints, maxMatchPoints, ranking, type TipGame } from './tipGame'

const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')

/** Ranking and all tips (one row per fellow player, one column per match). */
export function tipGameCsv(game: TipGame): string {
  const team = (id: string) => game.teams.find((t) => t.id === id)?.name ?? '?'
  const rows = ranking(game)
  const out = [line(['Platz', 'Mitspieler', 'Punkte', 'Tipps', 'Tendenz', 'Volltreffer', 'Quote %', 'Spieltage', 'Spieltagssiege', 'Sondertipps'])]
  for (const r of rows) out.push(line([r.rank, r.name, r.points, r.tipped, r.tendencies, r.exact, r.quote ?? '', r.daysTipped, r.dayWins, r.bonus]))
  const matches = game.days.flatMap((d) => d.matches.map((m) => ({ d, m })))
  out.push('', line(['Mitspieler', ...matches.map(({ d, m }) => `${d.name}: ${team(m.home)} – ${team(m.away)}${m.result ? ` (${m.result.home}:${m.result.away})` : ''}`)]))
  for (const r of rows)
    out.push(
      line([
        r.name,
        ...matches.map(({ d, m }) => {
          const t = game.tips[m.id]?.[r.playerId]
          if (!t) return ''
          const p = m.result ? matchPoints(game, d.id, m.id, r.playerId, t, m.result).points : null
          const joker = jokerOf(game, d.id, r.playerId) === m.id ? ' Joker' : ''
          // Always with a bracket: a bare "2:1" would turn into a time in Excel
          return `${t.home}:${t.away} (${p ?? 'offen'}${joker})`
        }),
      ]),
    )
  return '﻿' + out.join('\r\n') + '\r\n'
}

export function downloadTipCsv(game: TipGame): void {
  downloadBlob(new Blob([tipGameCsv(game)], { type: 'text/csv;charset=utf-8' }), `${fileNameFromTitle(`Tippspiel ${game.name}`)}.csv`)
}

const MARGIN = 14
const PAGE_W = 210
const PAGE_H = 297

/** A4 upright: ranking, table, then every match day with results, tips and points. */
export async function exportTipPdf(game: TipGame): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: /tipp/i.test(game.name) ? game.name : `Tippspiel ${game.name}` })
  const team = (id: string) => game.teams.find((t) => t.id === id)
  let y = MARGIN + 4
  const need = (h: number) => {
    if (y + h > PAGE_H - MARGIN) {
      doc.addPage()
      y = MARGIN + 4
    }
  }
  const heading = (text: string) => {
    need(14)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(text, MARGIN, y)
    y += 6
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
  }
  const title = /tipp/i.test(game.name) ? game.name : `Tippspiel ${game.name}`

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`${title}${game.season && !game.name.includes(game.season) ? ` ${game.season}` : ''}`, MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const r = game.rules
  doc.text(
    `Punkte je Spiel: Tendenz ${r.tendency}${r.homeGoals ? `, Heimtore +${r.homeGoals}` : ''}${r.awayGoals ? `, Gasttore +${r.awayGoals}` : ''}${r.difference ? `, Tordifferenz +${r.difference}` : ''} (höchstens ${maxMatchPoints(r)})${game.closed ? ' · Saison abgeschlossen' : ''}`,
    MARGIN,
    y,
  )
  y += 8

  heading('Rangliste')
  const cols: [string, number, 'left' | 'right'][] = [
    ['Platz', MARGIN + 10, 'right'],
    ['Mitspieler', MARGIN + 14, 'left'],
    ['Punkte', MARGIN + 92, 'right'],
    ['Tipps', MARGIN + 108, 'right'],
    ['Tendenz', MARGIN + 126, 'right'],
    ['Volltreffer', MARGIN + 146, 'right'],
    ['Quote', MARGIN + 162, 'right'],
    ['Siege', MARGIN + 178, 'right'],
  ]
  doc.setFont('helvetica', 'bold')
  for (const [t, x, a] of cols) doc.text(t, x, y, { align: a })
  y += 5
  doc.setFont('helvetica', 'normal')
  ranking(game).forEach((row, i, all) => {
    need(5)
    const values = [all[i - 1]?.rank === row.rank ? '' : `${row.rank}.`, row.name, String(row.points), String(row.tipped), String(row.tendencies), String(row.exact), row.quote === null ? '–' : `${row.quote} %`, String(row.dayWins || '')]
    values.forEach((v, k) => doc.text(v, cols[k][1], y, { align: cols[k][2] }))
    y += 5
  })
  if (game.prizes) {
    y += 2
    need(10)
    doc.setFont('helvetica', 'bold')
    doc.text('Preise:', MARGIN, y)
    doc.setFont('helvetica', 'normal')
    const lines = doc.splitTextToSize(game.prizes, PAGE_W - 2 * MARGIN - 16) as string[]
    for (const l of lines) {
      need(5)
      doc.text(l, MARGIN + 16, y)
      y += 4.5
    }
  }

  const table = leagueTable(game, 'all', mainCompetition(game))
  if (table.length) {
    y += 4
    heading(mainCompetition(game) ? `Tabelle ${mainCompetition(game)}` : 'Tabelle')
    const tc: [string, number, 'left' | 'right'][] = [
      ['#', MARGIN + 6, 'right'],
      ['Mannschaft', MARGIN + 10, 'left'],
      ['Sp.', MARGIN + 100, 'right'],
      ['S', MARGIN + 112, 'right'],
      ['U', MARGIN + 122, 'right'],
      ['N', MARGIN + 132, 'right'],
      ['Tore', MARGIN + 152, 'right'],
      ['Punkte', MARGIN + 172, 'right'],
    ]
    doc.setFont('helvetica', 'bold')
    for (const [t, x, a] of tc) doc.text(t, x, y, { align: a })
    y += 5
    doc.setFont('helvetica', 'normal')
    table.forEach((row, i) => {
      need(5)
      const values = [table[i - 1]?.rank === row.rank ? '' : `${row.rank}.`, team(row.teamId)?.name ?? '?', String(row.played), String(row.won), String(row.drawn), String(row.lost), `${row.goalsFor}:${row.goalsAgainst}`, String(row.points)]
      values.forEach((v, k) => doc.text(v, tc[k][1], y, { align: tc[k][2] }))
      y += 5
    })
  }

  // Special tips: question, answer and every tip (right ones bold)
  if (game.bonus?.length) {
    y += 4
    heading('Sondertipps')
    for (const q of game.bonus) {
      need(10)
      doc.setFont('helvetica', 'bold')
      doc.text(`${q.question} (${q.points} P.)${q.answer ? ` – richtig: ${q.answer}` : ' – noch offen'}`.slice(0, 110), MARGIN, y)
      y += 4.5
      doc.setFont('helvetica', 'normal')
      for (const p of game.players) {
        const tip = q.tips[p.id]
        if (!tip) continue
        need(4.5)
        const hits = bonusHits(q, tip)
        if (hits) doc.setFont('helvetica', 'bold')
        doc.text(`${p.name}: ${tip}${hits ? ` (+${hits * q.points})` : ''}`.slice(0, 110), MARGIN + 4, y)
        doc.setFont('helvetica', 'normal')
        y += 4.2
      }
      y += 1.5
    }
  }
  if (game.jokerOn) {
    need(6)
    doc.setFontSize(8)
    doc.text('J = Joker: dieses Spiel zählt doppelt.', MARGIN, y + 2)
    doc.setFontSize(9)
    y += 4
  }

  // Every match day: matches with result, then each player's tips and points
  for (const day of game.days) {
    if (!day.matches.length) continue
    y += 4
    heading(day.name)
    for (const m of day.matches) {
      need(5)
      doc.text(`${kickoffText(m)}`, MARGIN, y)
      doc.text(`${team(m.home)?.name ?? '?'} – ${team(m.away)?.name ?? '?'}`, MARGIN + 28, y)
      doc.setFont('helvetica', 'bold')
      doc.text(m.result ? `${m.result.home}:${m.result.away}` : '–', MARGIN + 130, y, { align: 'right' })
      doc.setFont('helvetica', 'normal')
      y += 4.6
    }
    if (!game.players.length) continue
    const points = dayPoints(game, day)
    const winners = dayWinners(game, day)
    y += 1.5
    const colW = Math.min(18, (PAGE_W - 2 * MARGIN - 44 - 14) / Math.max(1, day.matches.length))
    need(10)
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    day.matches.forEach((m, k) => doc.text(`${team(m.home)?.short ?? '?'}-${team(m.away)?.short ?? '?'}`, MARGIN + 44 + k * colW + colW / 2, y, { align: 'center' }))
    doc.text('Pkt.', PAGE_W - MARGIN, y, { align: 'right' })
    y += 4
    doc.setFont('helvetica', 'normal')
    for (const p of [...game.players].sort((a, b) => points[b.id] - points[a.id] || a.name.localeCompare(b.name, 'de'))) {
      need(4.5)
      doc.text(`${winners.includes(p.id) ? '* ' : ''}${p.name}`.slice(0, 28), MARGIN, y)
      day.matches.forEach((m, k) => {
        const t = game.tips[m.id]?.[p.id]
        if (!t) return
        const pts = m.result ? matchPoints(game, day.id, m.id, p.id, t, m.result) : null
        const joker = jokerOf(game, day.id, p.id) === m.id ? 'J ' : ''
        if (pts?.exact) doc.setFont('helvetica', 'bold')
        doc.text(`${joker}${t.home}:${t.away}${pts ? ` (${pts.points})` : ''}`, MARGIN + 44 + k * colW + colW / 2, y, { align: 'center' })
        doc.setFont('helvetica', 'normal')
      })
      doc.text(String(points[p.id]), PAGE_W - MARGIN, y, { align: 'right' })
      y += 4.2
    }
    doc.setFontSize(9)
  }
  y += 4
  need(6)
  doc.setFontSize(7.5)
  doc.text('In Klammern die Punkte des Tipps; fett = genau richtig; * = Spieltagssieg.', MARGIN, y)
  downloadBlob(doc.output('blob'), `${fileNameFromTitle(`Tippspiel ${game.name}`)}.pdf`)
}
