// Minimal reading and writing of Excel files (.xlsx): only cell texts, numbers and dates,
// no formulas or formatting beyond what the plan import and its template need.
// An .xlsx file is a zip archive with XML files inside.

import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

export class XlsxError extends Error {}

/** One filled cell; row and col start at 0. Dates and times are already turned into text. */
export interface SheetCell {
  row: number
  col: number
  text: string
}

export interface Sheet {
  name: string
  cells: SheetCell[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole
    }
    return ENTITIES[code] ?? whole
  })
}

function encodeXml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[ch]};`)
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)
  return match ? decodeXml(match[1]) : null
}

/** Text of all <t> elements inside a shared string or inline string (rich text has several). */
function textOf(xml: string): string {
  let text = ''
  for (const match of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) text += decodeXml(match[1] ?? '')
  return text
}

/** "B12" → { row: 11, col: 1 } */
function cellPosition(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]+)(\d+)$/.exec(ref)
  if (!match) return null
  let col = 0
  for (const ch of match[1]) col = col * 26 + ch.charCodeAt(0) - 64
  return { row: Number(match[2]) - 1, col: col - 1 }
}

function columnName(col: number): string {
  let name = ''
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name
  return name
}

type NumberKind = 'number' | 'date' | 'time' | 'datetime'

/** Built-in Excel number formats that show dates or times. */
const BUILTIN_FORMATS: Record<number, NumberKind> = {
  14: 'date', 15: 'date', 16: 'date', 17: 'date', 18: 'time', 19: 'time', 20: 'time', 21: 'time', 22: 'datetime',
  45: 'time', 46: 'time', 47: 'time',
}

/** Whether a custom format code shows a date, a time or both. */
function kindOfFormat(code: string): NumberKind {
  // Drop quoted text, [colors]/[locales] and escaped characters before looking at the letters.
  const plain = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '').toLowerCase()
  // "m" next to hours or seconds means minutes, otherwise month.
  const withoutMinutes = plain.replace(/h+\s*:\s*m+|m+\s*:\s*s+/g, '')
  const date = /[dym]/.test(withoutMinutes)
  const time = /[hs]/.test(plain)
  return date && time ? 'datetime' : date ? 'date' : time ? 'time' : 'number'
}

/** Number format kind for every cell style index (the "s" attribute of a cell). */
function styleKinds(stylesXml: string | null): NumberKind[] {
  if (!stylesXml) return []
  const custom = new Map<number, NumberKind>()
  for (const match of stylesXml.matchAll(/<numFmt\s[^>]*>/g)) {
    const id = Number(attr(match[0], 'numFmtId'))
    custom.set(id, kindOfFormat(attr(match[0], 'formatCode') ?? ''))
  }
  const xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)?.[1] ?? ''
  return [...xfs.matchAll(/<xf\s[^>]*?\/?>/g)].map((match) => {
    const id = Number(attr(match[0], 'numFmtId') ?? 0)
    return custom.get(id) ?? BUILTIN_FORMATS[id] ?? 'number'
  })
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Excel serial number (days since 30.12.1899, or since 1.1.1904) → "dd.mm.yyyy", "hh:mm" or both. */
export function serialToText(serial: number, kind: NumberKind, date1904 = false): string {
  const totalMinutes = Math.round(serial * 1440)
  const days = Math.floor(totalMinutes / 1440)
  const minutes = totalMinutes - days * 1440
  const time = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
  if (kind === 'time') return time
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const d = new Date(base + days * 86400000)
  const date = `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`
  return kind === 'datetime' && minutes > 0 ? `${date} ${time}` : date
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 1e6) / 1e6).replace('.', ',')
}

function resolvePath(target: string): string {
  const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`
  return path.replace(/[^/]+\/\.\.\//g, '')
}

/** Reads all sheets of an .xlsx file. Throws XlsxError with a German message. */
export function readXlsx(bytes: Uint8Array): Sheet[] {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes)
  } catch {
    throw new XlsxError('Die Excel-Datei konnte nicht geöffnet werden. Alte .xls-Dateien bitte in Excel als .xlsx speichern.')
  }
  const read = (path: string) => (files[path] ? strFromU8(files[path]) : null)
  const workbook = read('xl/workbook.xml')
  if (!workbook) throw new XlsxError('Das ist keine Excel-Datei (.xlsx).')

  const date1904 = /<workbookPr\s[^>]*date1904="(1|true)"/.test(workbook)
  const shared = [...(read('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]))
  const kinds = styleKinds(read('xl/styles.xml'))

  const rels = new Map<string, string>()
  for (const match of (read('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\s[^>]*>/g)) {
    const id = attr(match[0], 'Id')
    const target = attr(match[0], 'Target')
    if (id && target) rels.set(id, resolvePath(target))
  }

  const sheets: Sheet[] = []
  for (const match of workbook.matchAll(/<sheet\s[^>]*>/g)) {
    const path = rels.get(attr(match[0], 'r:id') ?? '')
    const xml = path ? read(path) : null
    if (!xml) continue
    const cells: SheetCell[] = []
    for (const c of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tag = ` ${c[1]}`
      const pos = cellPosition(attr(tag, 'r') ?? '')
      const body = c[2] ?? ''
      if (!pos) continue
      const type = attr(tag, 't')
      const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1]
      let text = ''
      if (type === 'inlineStr') text = textOf(body)
      else if (value === undefined) continue
      else if (type === 's') text = shared[Number(value)] ?? ''
      else if (type === 'str' || type === 'e') text = decodeXml(value)
      else if (type === 'b') text = value === '1' ? 'WAHR' : 'FALSCH'
      else {
        const number = Number(value)
        if (!Number.isFinite(number)) continue
        const kind = kinds[Number(attr(tag, 's') ?? 0)] ?? 'number'
        text = kind === 'number' ? formatNumber(number) : serialToText(number, kind, date1904)
      }
      text = text.replace(/\r\n?/g, '\n').trim()
      if (text) cells.push({ ...pos, text })
    }
    sheets.push({ name: attr(match[0], 'name') ?? '', cells })
  }
  return sheets
}

export type CellStyle = 'normal' | 'title' | 'header' | 'weekend' | 'hint'

export interface WriteCell {
  text: string
  style?: CellStyle
}

const STYLE_INDEX: Record<CellStyle, number> = { normal: 0, title: 1, header: 2, weekend: 3, hint: 4 }

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF7C1D6F"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7C1D6F"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" applyFont="1"/></cellXfs>
</styleSheet>`

/** Builds an .xlsx file with one sheet. `rows[r][c]` may be null for empty cells. */
export function writeXlsx(sheetName: string, rows: (WriteCell | null)[][], columnWidths: number[]): Uint8Array {
  const rowXml = rows
    .map((cells, r) => {
      const cellXml = cells
        .map((cell, c) =>
          cell
            ? `<c r="${columnName(c)}${r + 1}" s="${STYLE_INDEX[cell.style ?? 'normal']}" t="inlineStr"><is><t xml:space="preserve">${encodeXml(cell.text)}</t></is></c>`
            : '',
        )
        .join('')
      return `<row r="${r + 1}">${cellXml}</row>`
    })
    .join('')
  const cols = columnWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${rowXml}</sheetData></worksheet>`
  const files: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${encodeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/styles.xml': STYLES_XML,
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])))
}
