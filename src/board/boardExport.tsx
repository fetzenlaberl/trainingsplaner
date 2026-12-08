import type Konva from 'konva'
import { createRoot } from 'react-dom/client'
import { Layer, Stage } from 'react-konva'
import { BoardPageShapes } from '../components/board/BoardPageShapes'
import { downloadBlob } from '../export/download'
import { preloadImages } from '../import/imageCache'
import { pageSize, type BoardPage, type Notebook } from './board'

/** Draws a page off screen into a canvas `pixelWidth` wide (the height follows the page). */
export async function renderBoardPage(page: BoardPage, pixelWidth: number): Promise<HTMLCanvasElement> {
  const { width, height } = pageSize(page.orientation)
  const ratio = pixelWidth / width
  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-100000px'
  container.style.top = '0'
  document.body.appendChild(container)
  const root = createRoot(container)
  if (page.background.kind === 'image') await preloadImages([page.background.src])
  try {
    const stage = await new Promise<Konva.Stage>((resolve) => {
      root.render(
        <Stage width={width} height={height} listening={false} ref={(node) => {
          if (node) resolve(node)
        }}>
          <Layer>
            <BoardPageShapes page={page} />
          </Layer>
        </Stage>,
      )
    })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return stage.toCanvas({ pixelRatio: ratio })
  } finally {
    root.unmount()
    container.remove()
  }
}

/** Small JPEG of a page for the overview. */
export async function pageThumbnail(page: BoardPage): Promise<string> {
  const canvas = await renderBoardPage(page, 240)
  return canvas.toDataURL('image/jpeg', 0.7)
}

function fileName(title: string): string {
  return (title.trim() || 'zeichenbrett').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)
}

/** The page as a PNG picture (twice the page resolution). */
export async function exportPagePng(page: BoardPage, title: string, number: number): Promise<void> {
  const canvas = await renderBoardPage(page, pageSize(page.orientation).width * 2)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (blob) downloadBlob(blob, `${fileName(title)}-seite-${number}.png`)
}

/** The whole notebook as a PDF file, one A4 page per page (landscape or portrait like the page). */
export async function notebookPdf(notebook: Notebook): Promise<File> {
  const { jsPDF } = await import('jspdf')
  let doc: InstanceType<typeof jsPDF> | null = null
  for (const page of notebook.pages) {
    const orientation = page.orientation
    if (!doc) doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' })
    else doc.addPage('a4', orientation)
    const canvas = await renderBoardPage(page, pageSize(orientation).width * 1.5)
    const [w, h] = orientation === 'landscape' ? [297, 210] : [210, 297]
    doc.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h)
  }
  return new File([doc!.output('blob')], `${fileName(notebook.title)}.pdf`, { type: 'application/pdf' })
}

/** Downloads the notebook as a PDF. */
export async function exportNotebookPdf(notebook: Notebook): Promise<void> {
  const file = await notebookPdf(notebook)
  downloadBlob(file, file.name)
}

/** Whether this device can hand files to other apps (share sheet, e.g. on tablets and phones). */
export function canShareFiles(): boolean {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] })
  } catch {
    return false
  }
}

/**
 * Opens the share sheet with a file. 'done' (shared or cancelled), 'blocked' (the browser wants a
 * fresh tap first, e.g. after a long PDF build) or 'unsupported'.
 */
export async function shareFile(file: File, title: string): Promise<'done' | 'blocked' | 'unsupported'> {
  if (!canShareFiles()) return 'unsupported'
  try {
    await navigator.share({ files: [file], title })
    return 'done'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'done'
    if (err instanceof DOMException && err.name === 'NotAllowedError') return 'blocked'
    throw err
  }
}
