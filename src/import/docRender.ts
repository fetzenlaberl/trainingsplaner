// Draws parsed Word/Excel/text content and link cards as A4 pages (pictures), which then
// become the background of drawing-board pages, just like PDF pages.

import { qrModules } from '../share/QrCode'
import type { DocBlock, ParsedDoc, Run } from './docParse'
import { ImportError, type ImportedImage } from './fileImport'

const PORTRAIT = { width: 1240, height: 1754 }
const LANDSCAPE = { width: 1754, height: 1240 }
const MARGIN = 90
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
const INK = '#111827'
/** Pages made from one file at most (the dialog shows at most 40 anyway) */
const MAX_PAGES = 40

const SIZES = { h1: 46, h2: 36, h3: 30, p: 25, li: 25 } as const

function fontOf(size: number, run: Run, heading: boolean): string {
  return `${run.italic ? 'italic ' : ''}${run.bold || heading ? 'bold ' : ''}${size}px ${FONT}`
}

class Pager {
  pages: HTMLCanvasElement[] = []
  ctx!: CanvasRenderingContext2D
  y = MARGIN
  readonly width: number
  readonly height: number
  constructor(landscape: boolean) {
    const size = landscape ? LANDSCAPE : PORTRAIT
    this.width = size.width
    this.height = size.height
    this.newPage()
  }
  get usable() {
    return this.width - MARGIN * 2
  }
  newPage() {
    if (this.pages.length >= MAX_PAGES) throw new ImportError(`Das Dokument ist sehr lang, es werden nur die ersten ${MAX_PAGES} Seiten übernommen.`)
    const canvas = document.createElement('canvas')
    canvas.width = this.width
    canvas.height = this.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImportError('Die Seite konnte nicht gezeichnet werden.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.textBaseline = 'alphabetic'
    this.pages.push(canvas)
    this.ctx = ctx
    this.y = MARGIN
  }
  /** Starts a new page unless `height` still fits on this one. */
  ensure(height: number) {
    if (this.y + height > this.height - MARGIN && this.y > MARGIN) this.newPage()
  }
}

interface Piece {
  text: string
  font: string
  width: number
}

/** Breaks styled runs into lines no wider than `maxWidth`. */
function wrapRuns(ctx: CanvasRenderingContext2D, runs: Run[], size: number, heading: boolean, maxWidth: number): Piece[][] {
  const lines: Piece[][] = [[]]
  let lineWidth = 0
  for (const run of runs) {
    const font = fontOf(size, run, heading)
    ctx.font = font
    for (const part of run.text.split(/(\n)/)) {
      if (part === '\n') {
        lines.push([])
        lineWidth = 0
        continue
      }
      for (const word of part.match(/\S+\s*|\s+/g) ?? []) {
        const width = ctx.measureText(word).width
        if (lineWidth + ctx.measureText(word.trimEnd()).width > maxWidth && lineWidth > 0) {
          lines.push([])
          lineWidth = 0
        }
        lines[lines.length - 1].push({ text: word, font, width })
        lineWidth += width
      }
    }
  }
  return lines
}

function drawParagraph(pager: Pager, block: Extract<DocBlock, { t: 'p' }>) {
  if (!block.runs.length) {
    pager.y += SIZES.p * 0.6
    return
  }
  const heading = block.style === 'h1' || block.style === 'h2' || block.style === 'h3'
  const size = SIZES[block.style]
  const indent = block.style === 'li' ? 34 : 0
  const lineHeight = Math.round(size * 1.4)
  const lines = wrapRuns(pager.ctx, block.runs, size, heading, pager.usable - indent)
  if (heading) pager.y += size * 0.5
  // Heading stays with at least two following lines; other paragraphs may split between lines.
  pager.ensure(lineHeight * (heading ? 3 : 1))
  lines.forEach((line, index) => {
    pager.ensure(lineHeight)
    pager.y += lineHeight
    let x = MARGIN + indent
    pager.ctx.fillStyle = INK
    if (block.style === 'li' && index === 0) {
      pager.ctx.beginPath()
      pager.ctx.arc(MARGIN + 12, pager.y - size * 0.35, 4.5, 0, Math.PI * 2)
      pager.ctx.fill()
    }
    for (const piece of line) {
      pager.ctx.font = piece.font
      pager.ctx.fillText(piece.text, x, pager.y)
      x += piece.width
    }
  })
  pager.y += heading ? size * 0.2 : size * 0.45
}

function drawTable(pager: Pager, block: Extract<DocBlock, { t: 'table' }>) {
  const size = pager.width > pager.height ? 27 : 22
  const pad = 9
  const lineHeight = Math.round(size * 1.35)
  const columns = Math.max(...block.rows.map((r) => r.length), 1)
  pager.ctx.font = `${size}px ${FONT}`
  const natural = Array.from({ length: columns }, (_, c) =>
    Math.max(48, ...block.rows.map((row) => Math.min(pager.ctx.measureText((row[c] ?? '').split('\n').reduce((a, b) => (b.length > a.length ? b : a), '')).width + pad * 2, 520))),
  )
  const total = natural.reduce((a, b) => a + b, 0)
  // Too wide: shrink every column in proportion (text wraps), but never below a minimum.
  const factor = total > pager.usable ? pager.usable / total : 1
  const widths = natural.map((w) => Math.max(40, w * factor))

  const cellLines = (text: string, width: number, bold: boolean): string[] => {
    pager.ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`
    return wrapRuns(pager.ctx, [{ text, bold }], size, false, width - pad * 2).map((l) => l.map((p) => p.text).join('').trimEnd())
  }
  const drawRow = (row: string[], header: boolean) => {
    const lines = widths.map((w, c) => cellLines(row[c] ?? '', w, header))
    const height = Math.max(...lines.map((l) => l.length)) * lineHeight + pad * 2
    let x = MARGIN
    pager.ctx.strokeStyle = '#cbd5e1'
    pager.ctx.lineWidth = 1.5
    widths.forEach((w, c) => {
      if (header) {
        pager.ctx.fillStyle = '#e2e8f0'
        pager.ctx.fillRect(x, pager.y, w, height)
      }
      pager.ctx.strokeRect(x, pager.y, w, height)
      pager.ctx.fillStyle = INK
      pager.ctx.font = `${header ? 'bold ' : ''}${size}px ${FONT}`
      lines[c].forEach((line, i) => pager.ctx.fillText(line, x + pad, pager.y + pad + (i + 1) * lineHeight - 6))
      x += w
    })
    pager.y += height
    return height
  }
  const measure = (row: string[], header: boolean) => Math.max(...widths.map((w, c) => cellLines(row[c] ?? '', w, header).length)) * lineHeight + pad * 2

  if (block.title) {
    pager.ensure(SIZES.h2 * 2.2 + measure(block.rows[0] ?? [], true))
    pager.y += SIZES.h2 * 1.2
    pager.ctx.fillStyle = INK
    pager.ctx.font = `bold ${SIZES.h2}px ${FONT}`
    pager.ctx.fillText(block.title, MARGIN, pager.y)
    pager.y += SIZES.h2 * 0.5
  }
  const [head, ...rest] = block.rows
  if (!head) return
  pager.ensure(measure(head, block.header) + (rest[0] ? measure(rest[0], false) : 0))
  drawRow(head, block.header)
  for (const row of rest) {
    if (pager.y + measure(row, false) > pager.height - MARGIN) {
      pager.newPage()
      drawRow(head, block.header)
    }
    drawRow(row, false)
  }
  pager.y += 30
}

function toImages(pages: HTMLCanvasElement[]): ImportedImage[] {
  return pages.map((c) => ({ src: c.toDataURL('image/jpeg', 0.9), width: c.width, height: c.height }))
}

/** Pages of a parsed document (paragraphs and tables, flowing from page to page). */
export function renderDocPages(doc: ParsedDoc): ImportedImage[] {
  const pager = new Pager(doc.landscape)
  for (const block of doc.blocks) {
    if (block.t === 'p') drawParagraph(pager, block)
    else {
      // Each sheet starts on its own page; a table inside a text document just flows on.
      if (doc.landscape && pager.y > MARGIN) pager.newPage()
      drawTable(pager, block)
    }
  }
  return toImages(pager.pages)
}

/** Card for a web link: title, address and a QR code (the page itself cannot be loaded without a server). */
export function renderLinkCard(url: string, title: string): ImportedImage {
  const pager = new Pager(false)
  const { ctx } = pager
  const modules = qrModules(url)
  ctx.fillStyle = '#0f766e'
  ctx.fillRect(0, 0, pager.width, 22)
  ctx.fillStyle = '#64748b'
  ctx.font = `600 28px ${FONT}`
  ctx.fillText('🔗  LINK', MARGIN, 190)
  ctx.fillStyle = INK
  const titleLines = wrapRuns(ctx, [{ text: title, bold: true }], 64, false, pager.usable)
  let y = 290
  for (const line of titleLines.slice(0, 3)) {
    let x = MARGIN
    for (const p of line) {
      ctx.font = p.font
      ctx.fillText(p.text, x, y)
      x += p.width
    }
    y += 84
  }
  ctx.fillStyle = '#0369a1'
  const urlLines = wrapRuns(ctx, [{ text: url.replace(/^https?:\/\//, '') }], 30, false, pager.usable)
  y += 10
  for (const line of urlLines.slice(0, 6)) {
    let x = MARGIN
    for (const p of line) {
      ctx.font = p.font
      ctx.fillText(p.text, x, y)
      x += p.width
    }
    y += 44
  }
  if (modules) {
    const quiet = 4
    const count = modules.length + quiet * 2
    const cell = Math.max(3, Math.floor(620 / count))
    const side = cell * count
    const left = Math.round((pager.width - side) / 2)
    const top = Math.max(y + 60, 760)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(left, top, side, side)
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 2
    ctx.strokeRect(left, top, side, side)
    ctx.fillStyle = '#000000'
    modules.forEach((row, r) => row.forEach((dark, c) => dark && ctx.fillRect(left + (c + quiet) * cell, top + (r + quiet) * cell, cell, cell)))
    ctx.fillStyle = '#64748b'
    ctx.font = `26px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('Mit der Handy-Kamera scannen, um den Link zu öffnen', pager.width / 2, top + side + 56)
    ctx.textAlign = 'left'
  }
  return toImages(pager.pages)[0]
}
