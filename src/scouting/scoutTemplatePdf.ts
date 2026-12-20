// PDF form for "Im Fokus": one sheet per player with fillable fields (fill in on the tablet/PC, or
// print and write by hand). A filled-in PDF can be read in again; a printed or scanned one cannot.

import { fileNameFromTitle } from '../model/serialize'
import { downloadBlob } from '../export/download'
import { rowsFromRecords, TEMPLATE_COLUMNS, type ImportRead, type TemplateKey } from './scoutTemplate'
import type { ScoutPlayer } from './scout'

export const FORM_SHEETS = 4
const M = 14
const W = 210
const FIELD_SEP = '__'
const KEYS = new Set<string>(TEMPLATE_COLUMNS.map((c) => c.key))

/** Name of a form field: column key and sheet number. */
export const formFieldName = (key: TemplateKey, sheet: number) => `${key}${FIELD_SEP}${sheet}`

export interface FormValues {
  [key: string]: string | undefined
}

/**
 * Builds the form. `sheets` holds optional values for the fields (used by the tests and to
 * prefill from own players); the default is empty sheets.
 */
export async function buildFormPdf(sheets: FormValues[] = Array.from({ length: FORM_SHEETS }, () => ({}))): Promise<Blob> {
  const { jsPDF, AcroFormTextField } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({ title: 'Spieler im Fokus – Erfassungsblatt' })
  const short = TEMPLATE_COLUMNS.filter((c) => !c.long && c.key !== 'links')
  const wide = TEMPLATE_COLUMNS.filter((c) => c.long || c.key === 'links')
  const COLS = 4
  const ROW = 11.5
  const colW = (W - 2 * M - 6 * (COLS - 1)) / COLS

  sheets.forEach((values, sheet) => {
    if (sheet > 0) doc.addPage()
    let y = M + 4
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(0)
    doc.text('Spieler im Fokus – Erfassungsblatt', M, y)
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(90)
    doc.text(`Blatt ${sheet + 1} von ${sheets.length} · ein Spieler je Blatt · nur der Name ist Pflicht · mehrere Einträge mit | trennen`, M, y + 5)
    y += 11

    const field = (c: (typeof TEMPLATE_COLUMNS)[number], x: number, yy: number, w: number, h: number) => {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(0)
      doc.text(c.key === 'name' ? `${c.header} *` : c.header, x, yy)
      const labelW = doc.getTextWidth(c.key === 'name' ? `${c.header} *` : c.header)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(110)
      // the hint only where there is room beside the label
      if (w - labelW - 3 > 14) doc.text((doc.splitTextToSize(c.hint, w - labelW - 3) as string[])[0] ?? '', x + labelW + 2, yy)
      doc.setDrawColor(150)
      doc.rect(x, yy + 1.2, w, h)
      const f = new AcroFormTextField()
      f.fieldName = formFieldName(c.key, sheet)
      f.x = x + 0.4
      f.y = yy + 1.6
      f.width = w - 0.8
      f.height = h - 0.8
      f.fontSize = 10
      f.multiline = !!c.long
      f.maxLength = c.key === 'notes' ? 4000 : 1000
      const v = values[c.key]
      if (v) f.value = v
      doc.addField(f)
    }

    short.forEach((c, i) => {
      const x = M + (i % COLS) * (colW + 6)
      field(c, x, y + Math.floor(i / COLS) * ROW, colW, 7.5)
    })
    y += Math.ceil(short.length / COLS) * ROW + 2
    for (const c of wide) {
      const h = c.long ? 12 : 7.5
      field(c, M, y, W - 2 * M, h)
      y += h + 6
    }
  })
  doc.setTextColor(0)
  return doc.output('blob')
}

export async function downloadFormPdf(): Promise<void> {
  downloadBlob(await buildFormPdf(), `${fileNameFromTitle('Spieler im Fokus Vorlage')}.pdf`)
}

/** One name/value pair of a form field. */
export interface Widget {
  name: string
  value: string
}

/** Sheets (one list of widgets per page) → rows for the preview. */
export function readFormSheets(pages: Widget[][], existing: ScoutPlayer[]): ImportRead {
  const records = pages.map((widgets, i) => {
    const cells: Partial<Record<TemplateKey, string>> = {}
    for (const w of widgets) {
      const key = w.name.split(FIELD_SEP)[0]
      if (KEYS.has(key)) cells[key as TemplateKey] = w.value
    }
    return { line: i + 1, cells }
  })
  if (!records.some((r) => Object.keys(r.cells).length)) return { rows: [], ignored: [], empty: 0, error: 'Das ist nicht das Erfassungsblatt von „Im Fokus“ (keine passenden Felder). Bitte die PDF-Vorlage verwenden und am Gerät ausfüllen – ein ausgedrucktes oder eingescanntes Blatt kann nicht gelesen werden.' }
  return { ...rowsFromRecords(records, existing), ignored: [] }
}

/** Reads the filled-in fields of a PDF (pdf.js loaded on demand). */
export async function parseFormPdf(file: File, existing: ScoutPlayer[]): Promise<ImportRead> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  let doc
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  } catch {
    return { rows: [], ignored: [], empty: 0, error: 'Die PDF-Datei konnte nicht gelesen werden.' }
  }
  const pages: Widget[][] = []
  for (let n = 1; n <= Math.min(doc.numPages, 100); n++) {
    const annots = await (await doc.getPage(n)).getAnnotations()
    pages.push(
      annots.flatMap((a: { subtype?: string; fieldType?: string; fieldName?: string; fieldValue?: unknown }) =>
        a.subtype === 'Widget' && a.fieldType === 'Tx' && typeof a.fieldName === 'string'
          ? [{ name: a.fieldName, value: Array.isArray(a.fieldValue) ? a.fieldValue.join(' ') : typeof a.fieldValue === 'string' ? a.fieldValue : '' }]
          : [],
      ),
    )
  }
  return readFormSheets(pages, existing)
}
