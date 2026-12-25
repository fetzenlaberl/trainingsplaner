import { downloadBlob } from '../export/download'
import type { Manifest } from './manifest'

const MARGIN = 20
const GREEN: [number, number, number] = [0, 150, 70]

/** Letter-spaced text ("M A N I F E S T") centered on the page. */
function spaced(text: string): string {
  return text.split('').join(' ')
}

/** Manifest as A4 PDF in the style of the original: green title, crest, numbered paragraphs, declaration, slogan, signature page. */
export async function exportManifestPdf(manifest: Manifest, crest: string, clubName: string, signers: string[]): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const H = 297
  const text = (t: string, x: number, y: number, o?: { align?: 'center' | 'left' }) => doc.text(t, x, y, o)
  let y = MARGIN

  const crestFormat = crest.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
  const drawCrest = (cy: number, size: number) => {
    if (!crest) return
    try {
      doc.addImage(crest, crestFormat, W / 2 - size / 2, cy, size, size)
    } catch {
      // A crest that cannot be drawn is left out.
    }
  }

  doc.setProperties({ title: `Manifest ${clubName}`.trim() })
  doc.setFont('times', 'bold')
  doc.setFontSize(26)
  doc.setTextColor(...GREEN)
  text(spaced('MANIFEST'), W / 2, y + 8, { align: 'center' })
  y += 16
  drawCrest(y, 70)
  y += crest ? 78 : 4
  doc.setTextColor(0)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  text(manifest.credit, W / 2, y, { align: 'center' })
  y += 12
  doc.setFontSize(9.5)
  text(manifest.subtitle, MARGIN, y)
  y += 8

  const ensure = (needed: number) => {
    if (y + needed > H - MARGIN) {
      doc.addPage()
      y = MARGIN
    }
  }

  manifest.sections.forEach((s, i) => {
    ensure(24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(120)
    text(`Absatz ${i + 1}:`, MARGIN, y)
    y += 5
    doc.setFont('helvetica', 'bolditalic')
    doc.setFontSize(13)
    doc.setTextColor(...GREEN)
    text(s.heading, MARGIN, y)
    y += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(0)
    for (const para of s.body.split('\n')) {
      const lines = doc.splitTextToSize(para, W - 2 * MARGIN) as string[]
      for (const line of lines) {
        ensure(5)
        text(line, MARGIN, y)
        y += 4.7
      }
    }
    y += 5
  })

  ensure(60)
  doc.setFont('helvetica', 'bolditalic')
  doc.setFontSize(10)
  for (const line of doc.splitTextToSize(manifest.declaration, W - 2 * MARGIN) as string[]) {
    ensure(5)
    text(line, MARGIN, y)
    y += 4.8
  }
  y += 8
  if (crest) {
    ensure(52)
    drawCrest(y, 45)
    y += 50
  }
  if (manifest.slogan) {
    ensure(20)
    doc.setFont('times', 'bolditalic')
    doc.setFontSize(28)
    doc.setTextColor(...GREEN)
    text(`„${manifest.slogan.replace(/^["„“]|["“”]$/g, '')}“`, W / 2, y + 10, { align: 'center' })
  }

  if (signers.length) {
    doc.addPage()
    y = MARGIN
    doc.setTextColor(0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    text(`Unterschriften${clubName ? ` · ${clubName}` : ''}`, MARGIN, y)
    y += 6
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    for (const line of doc.splitTextToSize(manifest.declaration, W - 2 * MARGIN) as string[]) {
      text(line, MARGIN, y)
      y += 4
    }
    y += 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    const rowH = Math.min(11, (H - MARGIN - y) / signers.length)
    for (const n of signers) {
      if (y + rowH > H - MARGIN) {
        doc.addPage()
        y = MARGIN
      }
      text(n, MARGIN, y)
      doc.setDrawColor(140)
      doc.line(MARGIN + 70, y + 0.5, W - MARGIN, y + 0.5)
      y += rowH
    }
  }
  downloadBlob(doc.output('blob'), `Manifest${clubName ? `-${clubName.replace(/[^\p{L}\p{N}]+/gu, '-')}` : ''}.pdf`)
}
