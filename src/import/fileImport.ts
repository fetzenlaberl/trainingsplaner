// Turns imported files into what the drill stores: pictures as (scaled-down) data URLs,
// the first page of a PDF as a picture, and plain text.

import { hasWhiteGround } from '../field/turfInk'
import type { PdfTextItem } from '../teams/matchReport'

/** Longest side of an imported picture in pixels; bigger photos are scaled down. */
export const MAX_IMAGE_SIDE = 1600
/** Longest text taken from a text file */
export const MAX_TEXT_LENGTH = 2000

export interface ImportedImage {
  src: string
  width: number
  height: number
}

export class ImportError extends Error {}

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

export function isText(file: File): boolean {
  return file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)
}

/** Size that fits into MAX_IMAGE_SIDE, keeping the proportions. */
export function fitImageSize(width: number, height: number, max = MAX_IMAGE_SIDE): { width: number; height: number } {
  const factor = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) }
}

function canvasToImage(source: CanvasImageSource, width: number, height: number, keepTransparency: boolean, max = MAX_IMAGE_SIDE): ImportedImage {
  const size = fitImageSize(width, height, max)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ImportError('Das Bild konnte nicht verarbeitet werden.')
  if (!keepTransparency) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size.width, size.height)
  }
  ctx.drawImage(source, 0, 0, size.width, size.height)
  // Photos become JPEG (small); pictures that may be transparent stay PNG.
  const src = keepTransparency ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85)
  return { src, ...size }
}

function loadPicture(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new ImportError('Dieses Bildformat kann der Browser nicht öffnen.'))
    image.src = url
  })
}

/** Reads a picture file (photo, PNG, JPG …), scaled down if it is large. */
export async function importImageFile(file: File): Promise<ImportedImage> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadPicture(url)
    const transparent = /png|gif|webp|svg/i.test(file.type)
    return canvasToImage(img, img.naturalWidth || 800, img.naturalHeight || 600, transparent)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Longest side of a picture on the turf: mown grass shows no finer details anyway. */
const TURF_IMAGE_SIDE = 900

/**
 * Logo or photo for the turf editor, scaled down. Only pictures that really are transparent stay PNG,
 * so photos do not make the drill big. `whiteGround`: a logo on white without transparency.
 */
export async function importTurfPicture(file: File): Promise<ImportedImage & { whiteGround: boolean }> {
  if (isPdf(file) || isText(file)) throw new ImportError('Bitte ein Bild wählen (JPG, PNG, WebP oder SVG).')
  const url = URL.createObjectURL(file)
  try {
    const img = await loadPicture(url)
    const size = fitImageSize(img.naturalWidth || 800, img.naturalHeight || 600, TURF_IMAGE_SIDE)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImportError('Das Bild konnte nicht verarbeitet werden.')
    ctx.drawImage(img, 0, 0, size.width, size.height)
    const { data } = ctx.getImageData(0, 0, size.width, size.height)
    let transparent = false
    for (let o = 3; o < data.length && !transparent; o += 4) transparent = data[o] < 250
    return { ...canvasToImage(canvas, size.width, size.height, transparent, TURF_IMAGE_SIDE), whiteGround: !transparent && hasWhiteGround(data, size.width, size.height) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Renders the first page of a PDF as a picture (the PDF tool is loaded only when needed). */
export async function importPdfFile(file: File): Promise<ImportedImage> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await task.promise
  try {
    const page = await pdf.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const scale = MAX_IMAGE_SIDE / Math.max(base.width, base.height)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImportError('Das PDF konnte nicht verarbeitet werden.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport, canvas }).promise
    return canvasToImage(canvas, canvas.width, canvas.height, false)
  } finally {
    void task.destroy()
  }
}

/** Text pieces with their position on every page of a PDF (for reading match reports). */
export async function readPdfText(file: File): Promise<PdfTextItem[][]> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const pdf = await task.promise
    const pages: PdfTextItem[][] = []
    for (let n = 1; n <= Math.min(pdf.numPages, 10); n++) {
      const content = await (await pdf.getPage(n)).getTextContent()
      const items: PdfTextItem[] = []
      for (const item of content.items) {
        if (!('str' in item)) continue
        items.push({ str: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height })
      }
      pages.push(items)
    }
    return pages
  } catch (err) {
    console.error(err)
    throw new ImportError('Das PDF konnte nicht gelesen werden.')
  } finally {
    void task.destroy()
  }
}

/** Picture or PDF → picture. */
export function importPictureFile(file: File): Promise<ImportedImage> {
  return isPdf(file) ? importPdfFile(file) : importImageFile(file)
}

/** Text of a text file, shortened if very long. */
export async function importTextFile(file: File): Promise<string> {
  const text = (await file.text()).replace(/\r\n/g, '\n').trim()
  return text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH)} …` : text
}

/** Longest side of a picture used as a drawing-board page (sharp enough for A4 exports). */
export const PAGE_IMAGE_SIDE = 2000

/** The pages of a PDF, rendered one by one as pictures (for drawing-board pages). */
export interface PdfPages {
  count: number
  /** Page `n` (from 1) as a JPEG picture whose longer side is `maxSide` */
  render(n: number, maxSide: number): Promise<ImportedImage>
  close(): void
}

export async function openPdfPages(file: File): Promise<PdfPages> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let pdf: Awaited<typeof task.promise>
  try {
    pdf = await task.promise
  } catch (err) {
    console.error(err)
    void task.destroy()
    throw new ImportError('Das PDF konnte nicht geöffnet werden.')
  }
  return {
    count: pdf.numPages,
    async render(n, maxSide) {
      const page = await pdf.getPage(n)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: maxSide / Math.max(base.width, base.height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new ImportError('Das PDF konnte nicht verarbeitet werden.')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, canvas }).promise
      return { src: canvas.toDataURL('image/jpeg', 0.85), width: canvas.width, height: canvas.height }
    },
    close() {
      void task.destroy()
    },
  }
}

/** A picture file as a drawing-board page (on white, JPEG, longer side PAGE_IMAGE_SIDE at most). */
export async function importPageImage(file: File): Promise<ImportedImage> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new ImportError('Dieses Bildformat kann der Browser nicht öffnen.'))
      image.src = url
    })
    return canvasToImage(img, img.naturalWidth || 800, img.naturalHeight || 600, false, PAGE_IMAGE_SIDE)
  } finally {
    URL.revokeObjectURL(url)
  }
}
