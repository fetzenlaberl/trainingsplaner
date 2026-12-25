import type { jsPDF } from 'jspdf'
import { FORMATIONS } from '../teams/formations'
import { formationPoints } from './pitchSlots'
import type { FormHeader, PitchMark } from './questionnaire'

export const MARGIN = 18
export const PAGE_W = 210
export const PAGE_H = 297
export const GREEN: [number, number, number] = [0, 120, 60]

/** Simple top-to-bottom text flow on A4 with automatic page breaks. */
export class Flow {
  y = MARGIN
  readonly doc: jsPDF
  constructor(doc: jsPDF) {
    this.doc = doc
  }

  ensure(h: number): void {
    if (this.y + h > PAGE_H - MARGIN) {
      this.doc.addPage()
      this.y = MARGIN
    }
  }

  gap(h: number): void {
    this.y += h
  }

  /** Heading in bold; `size` in points. */
  heading(text: string, size = 12, color: [number, number, number] = [0, 0, 0]): void {
    this.ensure(size * 0.6 + 4)
    this.doc.setFont('helvetica', 'bold')
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
    this.doc.text(text, MARGIN, this.y + size * 0.35)
    this.y += size * 0.45 + 2.5
    this.doc.setTextColor(0)
  }

  /** Wrapped paragraph. */
  para(text: string, o: { size?: number; style?: 'normal' | 'italic' | 'bold'; indent?: number; color?: number } = {}): void {
    const size = o.size ?? 10
    const lh = size * 0.42
    this.doc.setFont('helvetica', o.style ?? 'normal')
    this.doc.setFontSize(size)
    this.doc.setTextColor(o.color ?? 0)
    const width = PAGE_W - 2 * MARGIN - (o.indent ?? 0)
    for (const p of text.split('\n')) {
      const lines = p.trim() === '' ? [''] : (this.doc.splitTextToSize(p, width) as string[])
      for (const line of lines) {
        this.ensure(lh + 1)
        this.doc.text(line, MARGIN + (o.indent ?? 0), this.y + lh * 0.8)
        this.y += lh + 0.6
      }
    }
    this.doc.setTextColor(0)
    this.y += 1
  }

  /** `count` empty writing lines. */
  lines(count: number, gap = 7.5): void {
    this.doc.setDrawColor(150)
    this.doc.setLineWidth(0.2)
    for (let i = 0; i < count; i++) {
      this.ensure(gap)
      this.y += gap
      this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y)
    }
    this.y += 2
  }
}

/** Crest and title block at the top of the first page. */
export function titleBlock(f: Flow, h: FormHeader, subtitle: string): void {
  const { doc } = f
  if (h.crest) {
    try {
      doc.addImage(h.crest, h.crest.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', PAGE_W / 2 - 22, f.y, 44, 44)
      f.gap(48)
    } catch {
      // A crest that cannot be drawn is left out.
    }
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(26)
  doc.setTextColor(0)
  doc.text(h.title.toUpperCase(), MARGIN, f.y + 9)
  f.gap(13)
  doc.setFontSize(11)
  doc.text([h.club, h.team].filter(Boolean).join(' · ') || ' ', MARGIN, f.y + 3)
  f.gap(5.5)
  doc.text(`Saison ${h.season}${h.league ? ` · ${h.league}` : ''}`, MARGIN, f.y + 3)
  f.gap(8)
  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(subtitle, MARGIN, f.y + 3)
    f.gap(8)
  }
}

/** A small pitch (own goal at the bottom) with the player's mark, or empty. Returns the height used. */
export function drawPitch(doc: jsPDF, x: number, y: number, width: number, mark: PitchMark | null, initials: string, possession: 'own' | 'opp'): number {
  const sx = width / 68
  const height = 105 * sx
  doc.setDrawColor(40)
  doc.setLineWidth(0.3)
  doc.rect(x, y, width, height)
  doc.line(x, y + height / 2, x + width, y + height / 2)
  doc.circle(x + width / 2, y + height / 2, 9.15 * sx)
  doc.rect(x + 13.84 * sx, y, 40.32 * sx, 16.5 * sx)
  doc.rect(x + 24.84 * sx, y, 18.32 * sx, 5.5 * sx)
  doc.rect(x + 13.84 * sx, y + height - 16.5 * sx, 40.32 * sx, 16.5 * sx)
  doc.rect(x + 24.84 * sx, y + height - 5.5 * sx, 18.32 * sx, 5.5 * sx)
  if (mark) {
    const pts = mark.formation ? formationPoints(mark.formation, possession) : []
    if (mark.formation) {
      doc.setFillColor(210, 210, 210)
      pts.forEach((p, i) => {
        if (i !== mark.slot) doc.circle(x + p.x * width, y + p.y * height, 2.2 * sx, 'F')
      })
    }
    const px = mark.slot >= 0 && pts[mark.slot] ? pts[mark.slot].x : mark.x
    const py = mark.slot >= 0 && pts[mark.slot] ? pts[mark.slot].y : mark.y
    doc.setFillColor(250, 204, 21)
    doc.setDrawColor(0)
    doc.circle(x + px * width, y + py * height, 3.6 * sx, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(Math.max(6, 8 * sx))
    doc.setTextColor(0)
    doc.text(initials || '?', x + px * width, y + py * height + 1.2 * sx, { align: 'center' })
  }
  return height
}

/** "System 4-3-3" or "frei platziert" for the sheets. */
export function markText(mark: PitchMark | null): string {
  if (!mark) return 'nicht eingetragen'
  const f = FORMATIONS.find((x) => x.key === mark.formation)
  return f ? `System ${f.name}${mark.slot >= 0 ? '' : ' (Position nicht gewählt)'}` : 'frei platziert'
}
