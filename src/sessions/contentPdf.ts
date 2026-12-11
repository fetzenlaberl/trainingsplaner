// "Inhalte" as a one-page A4 PDF: summary, categories with target, phases, weekly columns and tags.
import { fileNameFromTitle } from '../model/serialize'
import type { ContentTargets } from '../teams/team'
import {
  CONTENT_COLORS,
  CONTENT_KEYS,
  contentLabel,
  percent,
  TARGET_FLAG_TEXT,
  targetFlag,
  type ContentKey,
  type ContentSummary,
  type StaleContent,
  type TagMinutes,
} from './content'
import { phaseInfo } from './session'
import { isoWeek } from './week'

const MARGIN = 15
const PAGE_W = 210
const PAGE_H = 297
const NONE_COLOR = '#cbd5e1'

function rgb(hex: string): [number, number, number] {
  const v = Number.parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

export interface ContentPdfData {
  title: string
  rangeLabel: string
  summary: ContentSummary
  targets: ContentTargets | null
  stale: StaleContent[]
  weeks: string[]
  weekly: Record<ContentKey, number>[]
  tags: TagMinutes[]
}

export async function exportContentPdf(data: ContentPdfData): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { summary, targets } = data
  doc.setProperties({ title: data.title })
  const right = PAGE_W - MARGIN
  let y = MARGIN + 4

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(data.title, MARGIN, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90)
  const avg = summary.sessions ? ` · Ø ${Math.round(summary.minutes / summary.sessions)} min je Einheit` : ''
  doc.text(`${data.rangeLabel} · ${summary.sessions} Einheiten · ${summary.minutes} min${avg}`, MARGIN, y)
  doc.setTextColor(0)
  y += 8

  if (data.stale.length > 0) {
    doc.setTextColor(190, 100, 0)
    const text = `Lange nicht trainiert: ${data.stale.map((s) => `${contentLabel(s.category)} (${s.last ? `seit ${s.days} Tagen` : 'noch nie'})`).join(', ')}`
    const lines = doc.splitTextToSize(text, right - MARGIN) as string[]
    doc.text(lines, MARGIN, y)
    y += lines.length * 4.5 + 2
    doc.setTextColor(0)
  }

  // Categories: colour, name, bar with target mark, minutes, share, target, note
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Nach Kategorie', MARGIN, y)
  y += 5
  const rows = CONTENT_KEYS.filter((k) => k !== 'none' || summary.byCategory.none > 0)
  const shares = rows.map((k) => percent(summary.byCategory[k], summary.minutes))
  const scale = Math.max(...shares, ...rows.map((k) => (k === 'none' ? 0 : (targets?.[k] ?? 0))), 1)
  const barX = MARGIN + 36
  const barW = 80
  const cols = { min: barX + barW + 18, share: barX + barW + 32, target: barX + barW + 47, note: barX + barW + 51 }
  doc.setFontSize(8)
  doc.setTextColor(90)
  doc.text('Minuten', cols.min, y, { align: 'right' })
  doc.text('Anteil', cols.share, y, { align: 'right' })
  if (targets) {
    doc.text('Soll', cols.target, y, { align: 'right' })
    doc.text('Hinweis', cols.note, y)
  }
  doc.setTextColor(0)
  doc.setFont('helvetica', 'normal')
  y += 4.5
  rows.forEach((k, i) => {
    const color = k === 'none' ? NONE_COLOR : CONTENT_COLORS[k]
    doc.setFillColor(...rgb(color))
    doc.rect(MARGIN, y - 3, 3, 3, 'F')
    doc.setFontSize(9.5)
    doc.text(contentLabel(k), MARGIN + 5, y)
    doc.setFillColor(235, 238, 242)
    doc.rect(barX, y - 3, barW, 3, 'F')
    const w = (shares[i] / scale) * barW
    if (w > 0) {
      doc.setFillColor(...rgb(color))
      doc.rect(barX, y - 3, w, 3, 'F')
    }
    const target = k === 'none' ? undefined : targets?.[k]
    if (target !== undefined) {
      doc.setDrawColor(20)
      doc.setLineWidth(0.6)
      const tx = barX + (target / scale) * barW
      doc.line(tx, y - 4, tx, y + 1)
      doc.setLineWidth(0.2)
    }
    doc.text(String(summary.byCategory[k]), cols.min, y, { align: 'right' })
    doc.text(`${Math.round(shares[i])} %`, cols.share, y, { align: 'right' })
    if (target !== undefined) doc.text(`${target} %`, cols.target, y, { align: 'right' })
    const flag = targets ? targetFlag(shares[i], target) : null
    if (flag) {
      if (flag === 'low') doc.setTextColor(200, 40, 40)
      else if (flag === 'high') doc.setTextColor(190, 120, 0)
      else doc.setTextColor(16, 130, 90)
      doc.text(TARGET_FLAG_TEXT[flag], cols.note, y)
      doc.setTextColor(0)
    }
    y += 6
  })
  y += 4

  // Phases as one strip
  const phaseTotal = summary.byPhase.reduce((s, p) => s + p.minutes, 0)
  if (phaseTotal > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Nach Phase', MARGIN, y)
    doc.setFont('helvetica', 'normal')
    y += 3
    let x = MARGIN
    const stripW = right - MARGIN
    for (const p of summary.byPhase) {
      const w = (p.minutes / phaseTotal) * stripW
      doc.setFillColor(...rgb(p.key === 'none' ? NONE_COLOR : phaseInfo(p.key).color))
      doc.rect(x, y, w, 4, 'F')
      x += w
    }
    y += 8
    doc.setFontSize(8.5)
    doc.text(
      summary.byPhase
        .map((p) => `${p.key === 'none' ? 'ohne Phase' : phaseInfo(p.key).name} ${p.minutes} min (${Math.round(percent(p.minutes, phaseTotal))} %)`)
        .join('   '),
      MARGIN,
      y,
    )
    y += 9
  }

  // Weekly stacked columns
  const totals = data.weekly.map((v) => CONTENT_KEYS.reduce((s, k) => s + v[k], 0))
  if (totals.some(Boolean)) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Je Woche (Minuten)', MARGIN, y)
    doc.setFont('helvetica', 'normal')
    y += 7
    const chartH = 40
    const colW = (right - MARGIN) / data.weeks.length
    const max = Math.max(...totals, 1)
    data.weeks.forEach((w, i) => {
      const x = MARGIN + i * colW + colW * 0.15
      let top = y + chartH
      for (const k of CONTENT_KEYS) {
        const v = data.weekly[i][k]
        if (!v) continue
        const h = (v / max) * chartH
        doc.setFillColor(...rgb(k === 'none' ? NONE_COLOR : CONTENT_COLORS[k]))
        doc.rect(x, top - h, colW * 0.7, h, 'F')
        top -= h
      }
      doc.setFontSize(7)
      doc.setTextColor(70)
      if (totals[i]) doc.text(String(totals[i]), x + colW * 0.35, top - 1, { align: 'center' })
      if (data.weeks.length <= 13 || i % 2 === 0) doc.text(`KW${isoWeek(w)}`, x + colW * 0.35, y + chartH + 4, { align: 'center' })
      doc.setTextColor(0)
    })
    y += chartH + 11
  }

  // Tags
  if (data.tags.length > 0 && y < PAGE_H - 30) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Schlagwörter', MARGIN, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    y += 5
    const lines = doc.splitTextToSize(data.tags.map((t) => `${t.tag} ${t.minutes} min`).join(' · '), right - MARGIN) as string[]
    doc.text(lines.slice(0, Math.max(1, Math.floor((PAGE_H - MARGIN - y) / 4.5))), MARGIN, y)
  }

  doc.setFontSize(8)
  doc.setTextColor(120)
  doc.text('Minuten der Blöcke in den Einheiten (ohne Spiele, Vorlagen und Pausen); Kategorie aus der Übung.', MARGIN, PAGE_H - 8)
  doc.save(`${fileNameFromTitle(data.title)}.pdf`)
}
