// Printable sheets for "Im Fokus": the trial training protocol (and, in a later phase, the observation sheet).
// Filled-in values are printed when given, otherwise the field stays empty for writing by hand.

import { fileNameFromTitle } from '../model/serialize'
import { downloadBlob } from '../export/download'
import { ageText, dateText, positionList, type ScoutPlayer } from './scout'
import { TRIAL_CRITERIA, TRIAL_DECISIONS, trialAverage, type ScoutTrial } from './scoutTrial'

type Doc = InstanceType<Awaited<typeof import('jspdf')>['jsPDF']>

export const SHEET_M = 14
export const SHEET_W = 210

export function sheetHeader(doc: Doc, title: string, player: ScoutPlayer | null, today: string): number {
  let y = SHEET_M + 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(0)
  doc.text(title, SHEET_M, y)
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(90)
  y += 6
  const who = player ? [player.name || 'Ohne Namen', ageText(player.born, today), [player.club, player.squad].filter(Boolean).join(' '), player.positions.length ? positionList(player.positions) : ''].filter(Boolean).join(' · ') : 'Spieler: ______________________________   Verein: ______________________'
  doc.text(who, SHEET_M, y)
  doc.setDrawColor(150)
  doc.line(SHEET_M, y + 2, SHEET_W - SHEET_M, y + 2)
  doc.setTextColor(0)
  return y + 8
}

/** Label with a line to write on (value printed when given). */
export function writeLine(doc: Doc, label: string, value: string, x: number, y: number, w: number) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(label, x, y)
  const lw = doc.getTextWidth(label) + 2
  doc.setDrawColor(150)
  doc.line(x + lw, y + 0.8, x + w, y + 0.8)
  if (value) {
    doc.setFont('helvetica', 'normal')
    doc.text(value, x + lw + 1, y - 0.2, { maxWidth: w - lw - 1 })
  }
}

/** Row "label … 1 2 3 4 5" with boxes; the chosen mark is filled. */
export function markRow(doc: Doc, label: string, mark: number, x: number, y: number, w: number) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(label, x, y)
  const box = 5.5
  for (let m = 1; m <= 5; m++) {
    const bx = x + w - (6 - m) * (box + 1.5)
    doc.setDrawColor(120)
    if (mark === m) {
      doc.setFillColor(5, 150, 105)
      doc.rect(bx, y - 4, box, box, 'FD')
      doc.setTextColor(255)
    } else doc.rect(bx, y - 4, box, box)
    doc.setFontSize(8)
    doc.text(String(m), bx + box / 2, y - 0.2, { align: 'center' })
    doc.setTextColor(0)
  }
}

/** Framed area for free text (value printed when given, with ruled lines to write on otherwise). */
export function textBox(doc: Doc, label: string, value: string, x: number, y: number, w: number, h: number) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(label, x, y)
  doc.setDrawColor(150)
  doc.rect(x, y + 1.5, w, h)
  if (value) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    const lines = (doc.splitTextToSize(value, w - 3) as string[]).slice(0, Math.floor((h - 2) / 4.2))
    doc.text(lines, x + 1.5, y + 6)
  } else {
    doc.setDrawColor(210)
    for (let ly = y + 8; ly < y + h; ly += 6.5) doc.line(x + 1.5, ly, x + w - 1.5, ly)
  }
}

export function footer(doc: Doc, text: string) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(120)
  doc.text(text, SHEET_M, 290)
  doc.setTextColor(0)
}

/** One A4 page: trial training protocol of `trial` (empty sheet when null). */
export async function buildTrialPdf(player: ScoutPlayer | null, trial: ScoutTrial | null, today: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: 'Probetraining – Protokoll' })
  const inner = SHEET_W - 2 * SHEET_M
  let y = sheetHeader(doc, 'Probetraining – Protokoll', player, today)
  writeLine(doc, 'Datum', trial ? dateText(trial.date) : '', SHEET_M, y, 45)
  writeLine(doc, 'Ort / Platz', trial?.place ?? '', SHEET_M + 50, y, 75)
  writeLine(doc, 'Minuten', trial?.minutes != null ? String(trial.minutes) : '', SHEET_M + 130, y, inner - 130)
  y += 9
  writeLine(doc, 'Beobachtet von', trial?.watcher ?? '', SHEET_M, y, inner)
  y += 11
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Bewertung (1 = schwach … 5 = sehr gut)', SHEET_M, y)
  y += 7
  for (const c of TRIAL_CRITERIA) {
    markRow(doc, c.name, trial?.marks[c.key] ?? 0, SHEET_M, y, inner)
    y += 8
  }
  const avg = trial ? trialAverage(trial) : null
  if (avg !== null) {
    doc.setFont('helvetica', 'bold')
    doc.text(`Durchschnitt: ${String(avg).replace('.', ',')}`, SHEET_M, y)
  }
  y += 7
  textBox(doc, 'Eindruck / Auffälligkeiten', trial?.notes ?? '', SHEET_M, y, inner, 52)
  y += 58
  textBox(doc, 'Rückmeldung von Mitspielern und Trainern', trial?.feedback ?? '', SHEET_M, y, inner, 34)
  y += 42
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Entscheidung', SHEET_M, y)
  let x = SHEET_M + 28
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  for (const d of TRIAL_DECISIONS.filter((o) => o.key !== 'open')) {
    doc.setDrawColor(120)
    if (trial?.decision === d.key) {
      doc.setFillColor(5, 150, 105)
      doc.rect(x, y - 4, 5, 5, 'FD')
    } else doc.rect(x, y - 4, 5, 5)
    doc.text(d.name, x + 7, y)
    x += 7 + doc.getTextWidth(d.name) + 8
  }
  footer(doc, 'Spieler im Fokus – Probetraining. Vertrauliche Angaben über eine dritte Person, nur für den internen Gebrauch.')
  return doc.output('blob')
}

export async function downloadTrialPdf(player: ScoutPlayer | null, trial: ScoutTrial | null, today: string): Promise<void> {
  const name = player?.name ? ` ${player.name}` : ''
  downloadBlob(await buildTrialPdf(player, trial, today), `${fileNameFromTitle(`Probetraining Protokoll${name}`)}.pdf`)
}
