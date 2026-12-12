// Reading a plan of home units from a file: a CSV table (date, title, content), the text of a PDF
// calendar with one column per month ("DEZEMBER 2026" … "Mo 28. A + Kraft · W1") or plain lines
// with a date ("28.12.2026 A + Kraft · W1"). The coach checks the result in a preview.

import { looksLikeHomeUnit } from './homeProgram'

export interface PlanRow {
  date: string
  title: string
  content: string
  /** Suggested for the home programme (title like "A + Kraft", "DP1", "Heimprogramm …") */
  suggested: boolean
}

/** A text piece of a PDF page with its position (PDF units, y grows upwards). */
export interface PdfText {
  x: number
  y: number
  str: string
}

const MONTHS: Record<string, number> = {
  januar: 1,
  jänner: 1,
  jaenner: 1,
  janner: 1,
  februar: 2,
  feber: 2,
  märz: 3,
  maerz: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  dezember: 12,
}
const MONTH_HEAD = /^\s*([A-Za-zÄÖÜäöü]+)\s+(\d{4})\s*$/
const DAY_TOKEN = /^\s*(Mo|Di|Mi|Do|Fr|Sa|So)\.?\s+(\d{1,2})\.?\s*$/i
const EMPTY = /^[\s–—\-·.]*$/

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

function validDay(y: number, m: number, d: number): boolean {
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/**
 * A date from "28.12.2026", "28.12.26", "28.12." (year from the hint: the next such day on or
 * after `from`) or "2026-12-28"; null when it is none.
 */
export function parseDay(text: string, from: string): string | null {
  const t = text.trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (m) return validDay(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null
  m = /^(?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?,?\s*)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?$/i.exec(t)
  if (!m) return null
  const d = +m[1]
  const mo = +m[2]
  let y: number
  if (m[3]) y = m[3].length === 2 ? 2000 + +m[3] : +m[3]
  else {
    y = +from.slice(0, 4)
    if (iso(y, mo, d) < from) y++
  }
  return validDay(y, mo, d) ? iso(y, mo, d) : null
}

const row = (date: string, title: string, content = ''): PlanRow => {
  const t = title.replace(/\s+/g, ' ').trim().slice(0, 120)
  return { date, title: t, content: content.trim(), suggested: looksLikeHomeUnit({ title: t }) }
}

const finish = (rows: PlanRow[]) => {
  const seen = new Set<string>()
  return rows
    .filter((r) => r.title && !EMPTY.test(r.title))
    .filter((r) => {
      const key = `${r.date}|${r.title.toLocaleLowerCase('de')}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Splits one CSV line (quotes with "" inside allowed). */
function csvCells(line: string, sep: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      cells.push(cell)
      cell = ''
    } else cell += c
  }
  cells.push(cell)
  return cells.map((x) => x.trim())
}

/**
 * A CSV table: columns found by their heading (Datum/Tag, Titel/Einheit, Inhalt/Beschreibung/
 * Notiz), else date, title, content in this order. Separator ; , or tab.
 */
export function planFromCsv(text: string, from: string): PlanRow[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return []
  const sep = ['\t', ';', ','].map((s) => [s, lines[0].split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const head = csvCells(lines[0], sep).map((h) => h.toLocaleLowerCase('de'))
  const find = (re: RegExp) => head.findIndex((h) => re.test(h))
  let dateCol = find(/datum|^tag$|date/)
  let titleCol = find(/titel|einheit|title|programm|inhalt kurz/)
  let contentCol = find(/inhalt|beschreib|notiz|ablauf|content|details/)
  const hasHead = dateCol >= 0
  if (!hasHead) {
    dateCol = 0
    titleCol = 1
    contentCol = 2
  } else {
    if (titleCol < 0) titleCol = head.findIndex((_, i) => i !== dateCol && i !== contentCol)
    if (contentCol === titleCol) contentCol = -1
  }
  const rows: PlanRow[] = []
  for (const line of lines.slice(hasHead ? 1 : 0)) {
    const cells = csvCells(line, sep)
    const date = parseDay(cells[dateCol] ?? '', from)
    if (!date) continue
    rows.push(row(date, cells[titleCol] ?? '', contentCol >= 0 ? (cells[contentCol] ?? '') : ''))
  }
  return finish(rows)
}

/** Plain lines with a date at the start: "28.12.2026 A + Kraft · W1", "Mo 28.12. – DP1". */
export function planFromLines(lines: string[], from: string): PlanRow[] {
  const rows: PlanRow[] = []
  for (const line of lines) {
    const m = /^\s*((?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?,?\s*)?\d{1,2}\.\d{1,2}\.(?:\d{2,4})?|\d{4}-\d{2}-\d{2})\s*[:\-–|]?\s*(.+)$/i.exec(line)
    if (!m) continue
    const date = parseDay(m[1], from)
    if (date) rows.push(row(date, m[2]))
  }
  return finish(rows)
}

/**
 * The text of a PDF calendar: month headings ("DEZEMBER 2026") start the columns, day marks
 * ("Mo 28.") start an entry, the text next to and just below a day mark belongs to it.
 * Falls back to plain lines with a date when there are no month columns.
 */
export function planFromPdf(pages: PdfText[][], from: string): PlanRow[] {
  const rows: PlanRow[] = []
  const allLines: string[] = []
  for (const items of pages) {
    const texts = items.filter((i) => i.str.trim())
    allLines.push(...linesOf(texts))
    const heads = texts
      .map((t) => ({ t, m: MONTH_HEAD.exec(t.str) }))
      .filter((h) => h.m && MONTHS[h.m[1].toLocaleLowerCase('de')] !== undefined)
      .map(({ t, m }) => ({ x: t.x, y: t.y, month: MONTHS[m![1].toLocaleLowerCase('de')], year: +m![2] }))
      .sort((a, b) => a.x - b.x)
    if (!heads.length) continue
    const columnOf = (x: number) => [...heads].reverse().find((h) => h.x <= x + 4)
    const days = texts.filter((t) => DAY_TOKEN.test(t.str))
    const others = texts.filter((t) => !DAY_TOKEN.test(t.str) && !heads.some((h) => h.x === t.x && h.y === t.y))
    for (const head of heads) {
      const right = heads.find((h) => h.x > head.x)?.x ?? Infinity
      const inColumn = (t: PdfText) => columnOf(t.x) === head && t.x < right && t.y < head.y
      const marks = days.filter(inColumn).sort((a, b) => b.y - a.y)
      if (!marks.length) continue
      const lineGap = marks.length > 1 ? Math.min(...marks.slice(1).map((m, i) => marks[i].y - m.y).filter((g) => g > 0)) : 20
      const parts = new Map<PdfText, PdfText[]>(marks.map((m) => [m, []]))
      for (const t of others.filter(inColumn)) {
        // The day mark on the same line or the closest one above (within one line gap).
        const owner = marks.filter((m) => m.y >= t.y - lineGap * 0.45 && m.y - t.y < lineGap * 0.9).sort((a, b) => Math.abs(a.y - t.y) - Math.abs(b.y - t.y))[0]
        if (owner) parts.get(owner)!.push(t)
      }
      for (const mark of marks) {
        const day = +DAY_TOKEN.exec(mark.str)![2]
        if (!validDay(head.year, head.month, day)) continue
        const text = parts
          .get(mark)!
          .sort((a, b) => b.y - a.y || a.x - b.x)
          .map((t) => t.str.trim())
          .join(' ')
        rows.push(row(iso(head.year, head.month, day), text))
      }
    }
  }
  if (rows.length) return finish(rows)
  return planFromLines(allLines, from)
}

/** Text pieces joined to lines (same height), top to bottom. */
export function linesOf(items: PdfText[]): string[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: { y: number; parts: PdfText[] }[] = []
  for (const t of sorted) {
    const line = lines.find((l) => Math.abs(l.y - t.y) < 2.5)
    if (line) line.parts.push(t)
    else lines.push({ y: t.y, parts: [t] })
  }
  return lines.map((l) =>
    l.parts
      .sort((a, b) => a.x - b.x)
      .map((p) => p.str.trim())
      .join(' '),
  )
}

/** The text pieces of every page of a PDF file (pdf.js loaded on demand). */
export async function pdfTexts(file: File): Promise<PdfText[][]> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages: PdfText[][] = []
  for (let n = 1; n <= Math.min(doc.numPages, 40); n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    pages.push(
      content.items.flatMap((i) => ('str' in i && 'transform' in i ? [{ x: i.transform[4] as number, y: i.transform[5] as number, str: i.str }] : [])),
    )
  }
  return pages
}
