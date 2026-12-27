// Reads Word (.docx), Excel (.xlsx), CSV/text and link files without any server:
// the Office files are zip archives of XML, which fflate and a few patterns are enough to read.
// Everything here is plain logic (no browser objects), so it can be tested directly.

import { unzipSync, strFromU8 } from 'fflate'

export interface Run {
  text: string
  bold?: boolean
  italic?: boolean
}

export type DocBlock =
  | { t: 'p'; style: 'h1' | 'h2' | 'h3' | 'p' | 'li'; runs: Run[] }
  | { t: 'table'; rows: string[][]; header: boolean; title?: string }

export interface ParsedDoc {
  blocks: DocBlock[]
  /** Wide content (spreadsheets) is laid out on landscape pages */
  landscape: boolean
}

export class DocParseError extends Error {}

/** Most rows / columns taken from one sheet or table, so a huge workbook does not freeze the page. */
export const MAX_ROWS = 500
export const MAX_COLS = 20

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

export function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole
    }
    return ENTITIES[name.toLowerCase()] ?? whole
  })
}

function unzip(bytes: Uint8Array, what: string): Record<string, Uint8Array> {
  try {
    return unzipSync(bytes, { filter: (f) => /\.(xml|rels)$/i.test(f.name) })
  } catch {
    throw new DocParseError(`Die ${what}-Datei ist beschädigt oder kein ${what}-Dokument (alte .doc/.xls bitte als .docx/.xlsx oder PDF speichern).`)
  }
}

const textOf = (files: Record<string, Uint8Array>, name: string): string | null => (files[name] ? strFromU8(files[name]) : null)

/* ------------------------------ Word ------------------------------ */

function docxRuns(xml: string): Run[] {
  const runs: Run[] = []
  for (const m of xml.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
    const run = m[0]
    let text = ''
    for (const part of run.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/?>|<w:cr\s*\/>/g)) {
      if (part[1] !== undefined) text += decodeXml(part[1])
      else text += part[0].startsWith('<w:tab') ? '    ' : '\n'
    }
    if (!text) continue
    const on = (tag: string) => {
      const t = new RegExp(`<w:${tag}(?:\\s[^>]*)?/?>`).exec(run)
      return !!t && !/w:val="(0|false|none)"/.test(t[0])
    }
    runs.push({ text, bold: on('b') || undefined, italic: on('i') || undefined })
  }
  return runs
}

function paragraphStyle(xml: string): 'h1' | 'h2' | 'h3' | 'p' | 'li' {
  const style = /<w:pStyle w:val="([^"]*)"/.exec(xml)?.[1] ?? ''
  const heading = /^(heading|berschrift|title|titel)\s*(\d)?/i.exec(style)
  if (heading) {
    const level = heading[2] ? Number(heading[2]) : 1
    return level <= 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
  }
  if (/<w:numPr>/.test(xml) || /^(list|aufz)/i.test(style)) return 'li'
  return 'p'
}

/** Paragraphs (headings, lists, bold/italic) and tables of a .docx. Pictures and page layout are not taken over. */
export function parseDocx(bytes: Uint8Array): ParsedDoc {
  const files = unzip(bytes, 'Word')
  const xml = textOf(files, 'word/document.xml')
  if (!xml) throw new DocParseError('Das ist kein Word-Dokument (.docx).')
  const body = xml.slice(xml.indexOf('<w:body'))
  const blocks: DocBlock[] = []
  for (const m of body.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>|<w:p\s*\/>/g)) {
    const part = m[0]
    if (part.startsWith('<w:tbl>')) {
      const rows = [...part.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((r) =>
        [...r[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((c) =>
          [...c[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
            .map((p) => docxRuns(p[0]).map((r) => r.text).join(''))
            .filter(Boolean)
            .join('\n'),
        ),
      )
      if (rows.length) blocks.push({ t: 'table', rows: rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS)), header: true })
      continue
    }
    const runs = docxRuns(part)
    const style = paragraphStyle(part)
    // Empty paragraphs become a small gap, but never two in a row.
    if (!runs.length) {
      const last = blocks[blocks.length - 1]
      if (last && !(last.t === 'p' && last.runs.length === 0)) blocks.push({ t: 'p', style: 'p', runs: [] })
      continue
    }
    blocks.push({ t: 'p', style, runs })
  }
  while (blocks.length && blocks[blocks.length - 1].t === 'p' && (blocks[blocks.length - 1] as { runs: Run[] }).runs.length === 0) blocks.pop()
  if (!blocks.length) throw new DocParseError('Das Word-Dokument enthält keinen Text.')
  return { blocks, landscape: false }
}

/* ------------------------------ Excel ------------------------------ */

const DAY = 86400000
const EXCEL_EPOCH = Date.UTC(1899, 11, 30)

/** Excel date serial (days since 1899-12-30, with time as fraction) as „TT.MM.JJJJ“ (plus time if there is one). */
export function excelDate(serial: number): string {
  const d = new Date(EXCEL_EPOCH + Math.round(serial * DAY))
  const p = (n: number) => String(n).padStart(2, '0')
  const date = `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`
  const time = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
  return serial % 1 === 0 ? date : time === '00:00' ? date : `${date} ${time}`
}

function formatNumber(raw: string): string {
  const n = Number(raw)
  if (!Number.isFinite(n)) return raw
  // 15 significant digits get rid of float noise like 0.30000000000000004.
  return String(Number(n.toPrecision(15))).replace('.', ',')
}

const columnIndex = (ref: string): number => {
  let n = 0
  for (const ch of /^[A-Z]+/i.exec(ref)?.[0] ?? '') n = n * 26 + ch.toUpperCase().charCodeAt(0) - 64
  return n - 1
}

function dateStyles(styles: string | null): Set<number> {
  const result = new Set<number>()
  if (!styles) return result
  const custom = new Map<number, string>()
  for (const m of styles.matchAll(/<numFmt\s[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom.set(Number(m[1]), m[2])
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? ''
  ;[...xfs.matchAll(/<xf\s[^>]*?numFmtId="(\d+)"/g)].forEach((m, index) => {
    const id = Number(m[1])
    const code = custom.get(id)
    const isDate = code ? /[dmyh]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^0|#/.test(code) : (id >= 14 && id <= 22) || (id >= 45 && id <= 47)
    if (isDate) result.add(index)
  })
  return result
}

export interface Sheet {
  name: string
  rows: string[][]
}

/** All sheets of an .xlsx as text tables (dates and numbers formatted the German way; formulas show their last result). */
export function parseXlsx(bytes: Uint8Array): Sheet[] {
  const files = unzip(bytes, 'Excel')
  const workbook = textOf(files, 'xl/workbook.xml')
  if (!workbook) throw new DocParseError('Das ist keine Excel-Datei (.xlsx).')
  const rels = new Map<string, string>()
  for (const m of (textOf(files, 'xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\s[^>]*>/g)) {
    const id = /\bId="([^"]*)"/.exec(m[0])?.[1]
    const target = /\bTarget="([^"]*)"/.exec(m[0])?.[1]
    if (id && target) rels.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target}`)
  }
  const shared = [...(textOf(files, 'xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((si) =>
    [...si[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join(''),
  )
  const dates = dateStyles(textOf(files, 'xl/styles.xml'))
  const sheets: Sheet[] = []
  for (const m of workbook.matchAll(/<sheet\s[^>]*>/g)) {
    const name = decodeXml(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? 'Tabelle')
    const path = rels.get(/\br:id="([^"]*)"/.exec(m[0])?.[1] ?? '')
    const xml = path ? textOf(files, path) : null
    if (!xml || /\bstate="(hidden|veryHidden)"/.test(m[0])) continue
    const rows: string[][] = []
    for (const r of xml.matchAll(/<row\s[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
      const rowIndex = Number(/\br="(\d+)"/.exec(r[0])?.[1] ?? rows.length + 1) - 1
      if (rowIndex >= MAX_ROWS) break
      const cells: string[] = []
      for (const c of r[0].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1]
        const col = columnIndex(/\br="([A-Z]+\d+)"/i.exec(attrs)?.[1] ?? '')
        if (col < 0 || col >= MAX_COLS) continue
        const type = /\bt="(\w+)"/.exec(attrs)?.[1]
        const inner = c[2] ?? ''
        const value = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? ''
        let text = ''
        if (type === 's') text = shared[Number(value)] ?? ''
        else if (type === 'inlineStr') text = [...inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join('')
        else if (type === 'b') text = value === '1' ? 'ja' : 'nein'
        else if (type === 'str' || type === 'e') text = decodeXml(value)
        else if (value !== '') {
          const style = Number(/\bs="(\d+)"/.exec(attrs)?.[1] ?? 0)
          text = dates.has(style) && Number.isFinite(Number(value)) ? excelDate(Number(value)) : formatNumber(value)
        }
        cells[col] = text
      }
      while (rows.length < rowIndex) rows.push([])
      rows[rowIndex] = Array.from(cells, (v) => v ?? '')
    }
    // Trailing empty rows/columns would only waste space.
    while (rows.length && rows[rows.length - 1].every((v) => !v)) rows.pop()
    if (rows.length) sheets.push({ name, rows: rows.map((row) => Array.from(row, (v) => v ?? '')) })
  }
  if (!sheets.length) throw new DocParseError('Die Excel-Datei enthält keine Daten.')
  return sheets
}

/* ------------------------------ CSV ------------------------------ */

/** CSV/TSV text as rows; separator (; , or tab) is guessed from the first line, quotes are respected. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = clean.split('\n', 1)[0]
  const count = (ch: string) => first.split(ch).length - 1
  const sep = [';', '\t', ','].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ';')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  while (rows.length && rows[rows.length - 1].every((v) => !v.trim())) rows.pop()
  return rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS))
}

/* ------------------------------ Text ------------------------------ */

/** Plain text or Markdown: `#` headings, `-`/`*` lists, **bold** and *italic*. */
export function parseText(text: string): ParsedDoc {
  const blocks: DocBlock[] = []
  for (const line of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')) {
    const trimmed = line.trimEnd()
    if (!trimmed.trim()) {
      const last = blocks[blocks.length - 1]
      if (last && !(last.t === 'p' && last.runs.length === 0)) blocks.push({ t: 'p', style: 'p', runs: [] })
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed)
    const item = /^\s*[-*•]\s+(.*)$/.exec(trimmed)
    const style = heading ? (heading[1].length === 1 ? 'h1' : heading[1].length === 2 ? 'h2' : 'h3') : item ? 'li' : 'p'
    blocks.push({ t: 'p', style, runs: markdownRuns(heading ? heading[2] : item ? item[1] : trimmed) })
  }
  while (blocks.length && blocks[blocks.length - 1].t === 'p' && (blocks[blocks.length - 1] as { runs: Run[] }).runs.length === 0) blocks.pop()
  if (!blocks.length) throw new DocParseError('Die Datei ist leer.')
  return { blocks, landscape: false }
}

function markdownRuns(line: string): Run[] {
  const runs: Run[] = []
  let last = 0
  for (const m of line.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*/g)) {
    if (m.index > last) runs.push({ text: line.slice(last, m.index) })
    runs.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], italic: true })
    last = m.index + m[0].length
  }
  if (last < line.length) runs.push({ text: line.slice(last) })
  return runs
}

/** Table(s) of rows as a document: one sheet after the other, each with its name. */
export function sheetsToDoc(sheets: Sheet[]): ParsedDoc {
  return { blocks: sheets.map((s) => ({ t: 'table' as const, rows: s.rows, header: true, title: s.name })), landscape: true }
}

/* ------------------------------ Links ------------------------------ */

/** Adds https:// if missing; returns null if it is not a web address. */
export function normalizeLink(input: string): string | null {
  const text = input.trim()
  if (!text || /\s/.test(text)) return null
  const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : /^mailto:/i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(full)
    if (!/^(https?:|mailto:)$/.test(url.protocol)) return null
    if (url.protocol !== 'mailto:' && !url.hostname.includes('.') && url.hostname !== 'localhost') return null
    return url.href
  } catch {
    return null
  }
}

/** Address from a Windows `.url` shortcut or a macOS `.webloc` file. */
export function linkFromShortcut(text: string): string | null {
  const m = /^URL\s*=\s*(.+)$/im.exec(text) ?? /<string>([^<]+)<\/string>/.exec(text)
  return m ? normalizeLink(decodeXml(m[1].trim())) : null
}
