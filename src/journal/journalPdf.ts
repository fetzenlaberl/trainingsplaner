import { downloadBlob } from '../export/download'
import { fileNameFromTitle } from '../model/serialize'
import { dateTimeText, entryTitle, type JournalEntry } from './journal'
import { parseJournalText, type MarkColor, type Span } from './journalFormat'

const MARK_RGB: Record<MarkColor, [number, number, number]> = { y: [253, 224, 71], g: [134, 239, 172], r: [252, 165, 165], b: [147, 197, 253] }

const MARGIN = 18
const PAGE_HEIGHT = 297

/** Journal entries as an A4 PDF (text only); each entry starts on a new page. */
export async function exportJournalPdf(entries: JournalEntry[], fileTitle: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  doc.setProperties({ title: fileTitle })
  const width = 210 - 2 * MARGIN
  let y = MARGIN

  const text = (value: string, size: number, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    const lineHeight = size * 0.3528 * 1.4
    for (const paragraph of value.split('\n')) {
      const lines: string[] = paragraph === '' ? [''] : doc.splitTextToSize(paragraph, width)
      for (const line of lines) {
        if (y + lineHeight > PAGE_HEIGHT - MARGIN) {
          doc.addPage()
          y = MARGIN
        }
        doc.text(line, MARGIN, y)
        y += lineHeight
      }
    }
  }

  const fontStyle = (s: Pick<Span, 'bold' | 'italic'>) => (s.bold && s.italic ? 'bolditalic' : s.bold ? 'bold' : s.italic ? 'italic' : 'normal')

  /** One line of styled spans, wrapped word by word from x (indent) to the right margin. */
  const spansLine = (spans: Span[], size: number, indent: number, marker?: (top: number) => void) => {
    doc.setFontSize(size)
    const lineHeight = size * 0.3528 * 1.4
    const words = spans.flatMap((s) => s.text.split(/(\s+)/).filter((w) => w !== '').map((w) => ({ ...s, text: w })))
    const lines: (typeof words)[] = [[]]
    let x = 0
    for (const w of words) {
      doc.setFont('helvetica', fontStyle(w))
      const wWidth = doc.getTextWidth(w.text)
      const blank = /^\s+$/.test(w.text)
      if (x + wWidth > width - indent && x > 0 && !blank) {
        lines.push([])
        x = 0
      }
      if (blank && x === 0) continue
      lines[lines.length - 1].push(w)
      x += wWidth
    }
    lines.forEach((line, i) => {
      if (y + lineHeight > PAGE_HEIGHT - MARGIN) {
        doc.addPage()
        y = MARGIN
      }
      if (i === 0) marker?.(y)
      let lx = MARGIN + indent
      for (const w of line) {
        doc.setFont('helvetica', fontStyle(w))
        const ww = doc.getTextWidth(w.text)
        if (w.mark) {
          doc.setFillColor(...MARK_RGB[w.mark])
          doc.rect(lx, y - size * 0.3528 * 0.85, ww, size * 0.3528 * 1.15, 'F')
        }
        doc.text(w.text, lx, y)
        if (w.underline && !/^\s+$/.test(w.text)) {
          doc.setLineWidth(0.25)
          doc.line(lx, y + 0.7, lx + ww, y + 0.7)
        }
        lx += ww
      }
      y += lineHeight
    })
  }

  /** The entry text with headings, lists, checkboxes, bold and italic. */
  const formatted = (value: string) => {
    for (const b of parseJournalText(value)) {
      if (b.kind === 'blank') {
        y += 11 * 0.3528 * 0.8
      } else if (b.kind === 'heading') {
        y += 1.5
        spansLine(b.spans.map((s) => ({ ...s, bold: true })), b.level === 1 ? 15 : 13, 0)
      } else if (b.kind === 'bullet') {
        spansLine(b.spans, 11, 6, (top) => doc.circle(MARGIN + 2, top - 1.3, 0.7, 'F'))
      } else if (b.kind === 'number') {
        spansLine(b.spans, 11, 7, (top) => {
          doc.setFont('helvetica', 'normal')
          doc.text(`${b.number}.`, MARGIN + 5, top, { align: 'right' })
        })
      } else if (b.kind === 'check') {
        spansLine(b.spans, 11, 7, (top) => {
          doc.setLineWidth(0.3)
          doc.rect(MARGIN + 0.5, top - 3.3, 3.5, 3.5)
          if (b.checked) {
            doc.setLineWidth(0.5)
            doc.line(MARGIN + 1.1, top - 1.6, MARGIN + 2, top - 0.6)
            doc.line(MARGIN + 2, top - 0.6, MARGIN + 3.6, top - 2.9)
          }
        })
      } else if (b.kind === 'quote') {
        // Hint box: light background and a bar on the left over all its lines.
        const top = y
        spansLine(b.spans, 11, 5)
        doc.setFillColor(16, 185, 129)
        doc.rect(MARGIN, top - 3.9, 1.2, y - top, 'F')
      } else if (b.kind === 'rule') {
        y += 1
        doc.setDrawColor(160)
        doc.setLineWidth(0.3)
        doc.line(MARGIN, y - 2, MARGIN + width, y - 2)
        doc.setDrawColor(0)
        y += 3
      } else spansLine(b.spans, 11, 0)
    }
  }

  entries.forEach((entry, i) => {
    if (i > 0) {
      doc.addPage()
      y = MARGIN
    }
    text(entryTitle(entry), 16, 'bold')
    y += 1
    doc.setTextColor(100)
    text(`Erstellt ${dateTimeText(entry.createdAt)} · geändert ${dateTimeText(entry.updatedAt)}`, 9)
    if (entry.tags.length > 0) text(`Schlagwörter: ${entry.tags.join(', ')}`, 9)
    doc.setTextColor(0)
    y += 3
    if (entry.text.trim()) formatted(entry.text.trim())
    else text('–', 11)
  })

  downloadBlob(doc.output('blob'), `${fileNameFromTitle(fileTitle)}.pdf`)
}
