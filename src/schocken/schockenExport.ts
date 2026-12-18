// Schocken: message for the group, CSV for Excel, PDF of the evening/cash and records over all evenings.

import { downloadBlob } from '../export/download'
import { safeCell } from '../teams/tagExport'
import { allEntries, allTime, balance, openCents, type SchockData } from './bank'
import { eveningTable, type Evening } from './evening'
import { euro } from './rules'

const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
const dateText = (d: string) => (d ? d.split('-').reverse().join('.') : '')
const plain = (cents: number) => (cents / 100).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Open amounts per name over all evenings (biggest first). */
export function openByName(d: Pick<SchockData, 'entries' | 'evening'>): { name: string; cents: number }[] {
  const map = new Map<string, { name: string; cents: number }>()
  for (const e of allEntries(d)) {
    if (e.paid) continue
    const key = e.name.toLocaleLowerCase('de')
    const x = map.get(key) ?? { name: e.name, cents: 0 }
    x.cents += e.cents
    map.set(key, x)
  }
  return [...map.values()].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, 'de'))
}

/** Short result of the evening for the group chat, with open amounts. */
export function eveningMessage(d: SchockData, e: Evening): string {
  const rows = eveningTable(e)
  const out = [`🎲 Schocken am ${dateText(e.date)} – ${e.roundCount} Runde${e.roundCount === 1 ? '' : 'n'}`]
  const losers = rows.filter((r) => r.games > 0).sort((a, b) => b.games - a.games)
  if (losers.length) out.push(`🐷 Partien verloren: ${losers.map((r) => `${r.name} ${r.games}×`).join(', ')}`)
  const halves = rows.filter((r) => r.halves > 0).sort((a, b) => b.halves - a.halves)
  if (halves.length) out.push(`● Hälften verloren: ${halves.map((r) => `${r.name} ${r.halves}×`).join(', ')}`)
  const shocks = rows.filter((r) => r.shocks > 0)
  if (shocks.length) out.push(`💥 Schock aus: ${shocks.map((r) => `${r.name}${r.shocks > 1 ? ` ${r.shocks}×` : ''}`).join(', ')}`)
  const top = rows[0]
  if (top && top.rounds) out.push(`🎯 Meiste verlorene Runden: ${top.name} (${top.rounds})`)
  const open = openByName(d)
  if (open.length) out.push('', '💶 Noch offen:', ...open.map((o) => `• ${o.name}: ${euro(o.cents)}`))
  out.push('', `Sau: ${euro(balance(d, 'sau'))}`)
  return out.join('\n')
}

/** Only the open amounts (reminder). */
export function debtsMessage(d: SchockData): string {
  const open = openByName(d)
  if (!open.length) return '💶 Schocken: alles bezahlt – danke!'
  return ['💶 Schocken – noch offen:', ...open.map((o) => `• ${o.name}: ${euro(o.cents)}`), '', `Sau: ${euro(balance(d, 'sau'))}`].join('\n')
}

/** Results (evening and all evenings) and the whole cash book. */
export function schockenCsv(d: SchockData): string {
  const out: string[] = []
  if (d.evening) {
    out.push(line([`Abend ${dateText(d.evening.date)}`]), line(['Name', 'Runden verloren', 'Hälften verloren', 'Partien verloren', 'Schock aus', 'Offen €', 'Bezahlt €']))
    for (const r of eveningTable(d.evening)) out.push(line([r.name, r.rounds, r.halves, r.games, r.shocks, plain(r.open), plain(r.paid)]))
    out.push('')
  }
  out.push(line(['Gesamtwertung']), line(['Name', 'Abende', 'Partien verloren', 'Hälften verloren', 'Runden verloren', 'Schock aus']))
  for (const r of allTime(d)) out.push(line([r.name, r.evenings, r.games, r.halves, r.rounds, r.shocks]))
  out.push('', line(['Kassenbuch']), line(['Datum', 'Name', 'Grund', 'Kasse', 'Betrag €', 'Bezahlt', 'Bezahlt am', 'Getrunken']))
  for (const e of allEntries(d)) out.push(line([dateText(e.date), e.name, e.reason, e.fund === 'drinks' ? 'Getränkekasse' : 'Sau', plain(e.cents), e.paid ? 'ja' : 'nein', dateText(e.paidDate ?? ''), e.consumed ? 'ja' : '']))
  out.push('', line(['Bewegungen']), line(['Datum', 'Art', 'Grund', 'Betrag €', 'Storniert']))
  for (const m of d.movements) out.push(line([dateText(m.date), m.kind === 'deposit' ? 'Einzahlung' : m.kind === 'transfer' ? 'In die Spielerkassa' : 'Entnahme', m.reason, plain(m.cents), m.reversed ? 'ja' : '']))
  out.push('', line(['Bestand']), line(['Sau €', plain(balance(d, 'sau'))]), line(['Spielerkassa €', plain(balance(d, 'players'))]), line(['Getränkekasse €', plain(balance(d, 'drinks'))]))
  return '﻿' + out.join('\r\n') + '\r\n'
}

const fileDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function downloadSchockenCsv(d: SchockData): void {
  downloadBlob(new Blob([schockenCsv(d)], { type: 'text/csv;charset=utf-8' }), `schocken-${fileDate()}.csv`)
}

export interface SchockRecord {
  title: string
  name: string
  value: string
}

/** Records over all evenings: unluckiest player, most Schock aus, most evenings, worst single evening. */
export function records(d: Pick<SchockData, 'past' | 'evening'>): SchockRecord[] {
  const all = allTime(d)
  const out: SchockRecord[] = []
  const best = <T>(list: T[], score: (x: T) => number) => list.reduce<T | null>((a, x) => (score(x) > 0 && (!a || score(x) > score(a)) ? x : a), null)
  // Everybody with the same top score, e.g. "Anna, Ben"
  const tied = <T extends { name: string }>(list: T[], top: T, score: (x: T) => number) => [...new Set(list.filter((x) => score(x) === score(top)).map((x) => x.name))].join(', ')
  const games = best(all, (r) => r.games)
  if (games) out.push({ title: 'Meiste Partien verloren', name: tied(all, games, (r) => r.games), value: `${games.games}` })
  const rate = best(
    all.filter((r) => r.evenings >= 3),
    (r) => r.games / r.evenings,
  )
  if (rate) out.push({ title: 'Pechvogel (Partien je Abend, ab 3 Abenden)', name: rate.name, value: (rate.games / rate.evenings).toLocaleString('de-AT', { maximumFractionDigits: 2 }) })
  const shocks = best(all, (r) => r.shocks)
  if (shocks) out.push({ title: 'Meiste Schock aus', name: tied(all, shocks, (r) => r.shocks), value: `${shocks.shocks}` })
  const evenings = best(all, (r) => r.evenings)
  if (evenings && evenings.evenings > 1) out.push({ title: 'Meiste Abende', name: tied(all, evenings, (r) => r.evenings), value: `${evenings.evenings}` })
  const nights = [...d.past.map((p) => ({ date: p.date, rows: p.rows })), ...(d.evening && d.evening.roundCount ? [{ date: d.evening.date, rows: eveningTable(d.evening) }] : [])]
  const worst = best(
    nights.flatMap((n) => n.rows.map((r) => ({ ...r, date: n.date }))),
    (r) => r.halves * 100 + r.rounds,
  )
  if (worst && worst.halves) out.push({ title: 'Schwärzester Abend', name: worst.name, value: `${worst.halves} Hälfte${worst.halves === 1 ? '' : 'n'} am ${dateText(worst.date)}` })
  return out
}

const MARGIN = 14
const PAGE_H = 297

/** A4: this evening, all evenings, records, open amounts and the cash. */
export async function exportSchockenPdf(d: SchockData): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: 'Schocken' })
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
  }
  const table = (cols: [string, number, 'left' | 'right'][], rows: (string | number)[][]) => {
    need(10)
    doc.setFont('helvetica', 'bold')
    for (const [t, x, a] of cols) doc.text(t, x, y, { align: a })
    y += 5
    doc.setFont('helvetica', 'normal')
    for (const r of rows) {
      need(5)
      r.forEach((v, k) => doc.text(String(v).slice(0, 60), cols[k][1], y, { align: cols[k][2] }))
      y += 4.6
    }
    y += 3
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Schocken', MARGIN, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`Stand ${dateText(fileDate())} · Sau ${euro(balance(d, 'sau'))} · Spielerkassa ${euro(balance(d, 'players'))} · Getränkekasse ${euro(balance(d, 'drinks'))}`, MARGIN, y + 6)
  y += 14
  if (d.evening) {
    heading(`Abend ${dateText(d.evening.date)} · ${d.evening.roundCount} Runden`)
    table(
      [['Name', MARGIN, 'left'], ['Runden', 90, 'right'], ['Hälften', 110, 'right'], ['Partien', 130, 'right'], ['Schock aus', 152, 'right'], ['Offen', 174, 'right'], ['Bezahlt', 196, 'right']],
      eveningTable(d.evening).map((r) => [r.name, r.rounds, r.halves, r.games, r.shocks, r.open ? euro(r.open) : '–', r.paid ? euro(r.paid) : '–']),
    )
  }
  const all = allTime(d)
  if (all.length) {
    heading('Gesamtwertung')
    table(
      [['Name', MARGIN, 'left'], ['Abende', 100, 'right'], ['Partien', 124, 'right'], ['Hälften', 148, 'right'], ['Runden', 172, 'right'], ['Schock aus', 196, 'right']],
      all.map((r) => [r.name, r.evenings, r.games, r.halves, r.rounds, r.shocks]),
    )
  }
  const rec = records(d)
  if (rec.length) {
    heading('Rekorde')
    table(
      [['', MARGIN, 'left'], ['Name', 110, 'left'], ['', 196, 'right']],
      rec.map((r) => [r.title, r.name, r.value]),
    )
  }
  const open = openByName(d)
  heading(`Offen (${euro(openCents(d, 'sau') + openCents(d, 'drinks'))})`)
  if (open.length) table([['Name', MARGIN, 'left'], ['Betrag', 196, 'right']], open.map((o) => [o.name, euro(o.cents)]))
  else {
    doc.text('Alles bezahlt.', MARGIN, y)
    y += 8
  }
  const entries = allEntries(d).slice(-120).reverse()
  if (entries.length) {
    heading('Kassenbuch (neueste zuerst)')
    table(
      [['Datum', MARGIN, 'left'], ['Name', 36, 'left'], ['Grund', 70, 'left'], ['Kasse', 150, 'left'], ['Betrag', 182, 'right'], ['', 196, 'right']],
      entries.map((e) => [dateText(e.date), e.name.slice(0, 18), e.reason.slice(0, 42), e.fund === 'drinks' ? 'Getränke' : 'Sau', euro(e.cents), e.paid ? 'bezahlt' : 'offen']),
    )
  }
  downloadBlob(doc.output('blob'), `schocken-${fileDate()}.pdf`)
}
