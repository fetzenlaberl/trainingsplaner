// One entry point for everything the drawing board can take as pages: PDF, pictures, Word, Excel,
// CSV/text/Markdown and web links. Each source offers numbered pages as pictures.

import { DocParseError, linkFromShortcut, normalizeLink, parseCsv, parseDocx, parseText, parseXlsx, sheetsToDoc, type ParsedDoc } from './docParse'
import { renderDocPages, renderLinkCard } from './docRender'
import { ImportError, importPageImage, isPdf, openPdfPages, type ImportedImage, type PdfPages } from './fileImport'

export type PageSource = PdfPages

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '')

const ext = (file: File) => /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? ''

export type FileKind = 'pdf' | 'image' | 'docx' | 'xlsx' | 'csv' | 'text' | 'link' | 'old' | 'unknown'

export function fileKind(file: File): FileKind {
  const e = ext(file)
  if (isPdf(file)) return 'pdf'
  if (file.type.startsWith('image/') || /^(jpe?g|png|gif|webp|svg|bmp|avif)$/.test(e)) return 'image'
  if (e === 'docx' || e === 'dotx') return 'docx'
  if (e === 'xlsx' || e === 'xlsm') return 'xlsx'
  if (e === 'csv' || e === 'tsv') return 'csv'
  if (e === 'txt' || e === 'md' || file.type === 'text/plain' || file.type === 'text/markdown') return 'text'
  if (e === 'url' || e === 'webloc') return 'link'
  if (/^(doc|xls|ppt|pptx|odt|ods|odp|rtf|pages|numbers|key)$/.test(e)) return 'old'
  return 'unknown'
}

function fromImages(images: ImportedImage[]): PageSource {
  return { count: images.length, render: async (n) => images[n - 1], close() {} }
}

const fromDoc = (doc: ParsedDoc) => fromImages(renderDocPages(doc))

/** Web link as a one-page source (a card with title, address and QR code). */
export function linkSource(input: string, title?: string): { source: PageSource; name: string } {
  const url = normalizeLink(input)
  if (!url) throw new ImportError('Das ist keine gültige Web-Adresse (z. B. www.vereins-seite.at oder https://…).')
  const name = title?.trim() || new URL(url).hostname.replace(/^www\./, '')
  return { source: fromImages([renderLinkCard(url, name)]), name }
}

/** Opens a PDF, Word, Excel, CSV, text or link file as pages. Pictures are handled by the caller (one page each). */
export async function openPageSource(file: File): Promise<{ source: PageSource; name: string }> {
  const kind = fileKind(file)
  const name = baseName(file.name)
  try {
    switch (kind) {
      case 'pdf':
        return { source: await openPdfPages(file), name }
      case 'image':
        return { source: fromImages([await importPageImage(file)]), name }
      case 'docx':
        return { source: fromDoc(parseDocx(new Uint8Array(await file.arrayBuffer()))), name }
      case 'xlsx':
        return { source: fromDoc(sheetsToDoc(parseXlsx(new Uint8Array(await file.arrayBuffer())))), name }
      case 'csv': {
        const rows = parseCsv(await file.text())
        if (!rows.length) throw new DocParseError('Die Tabelle ist leer.')
        return { source: fromDoc(sheetsToDoc([{ name: '', rows }])), name }
      }
      case 'text':
        return { source: fromDoc(parseText(await file.text())), name }
      case 'link': {
        const url = linkFromShortcut(await file.text())
        if (!url) throw new ImportError('In der Verknüpfung steht keine Web-Adresse.')
        return linkSource(url, name)
      }
      case 'old':
        throw new ImportError('Dieses Format kann der Browser nicht lesen. Bitte in Word/Excel/PowerPoint „Speichern unter“ → PDF wählen (oder .docx/.xlsx) und die Datei dann hier öffnen.')
      default:
        throw new ImportError('Dieses Dateiformat kennt das Zeichenbrett nicht (möglich: PDF, Bilder, Word .docx, Excel .xlsx, CSV, Text, Markdown, Links).')
    }
  } catch (err) {
    if (err instanceof DocParseError) throw new ImportError(err.message)
    throw err
  }
}
