import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import type { BoardBackground, PageOrientation } from '../../board/board'
import { useCloseOnEscape } from '../../hooks/useCloseOnEscape'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { ImportError, importPageImage, isPdf, openPdfPages, PAGE_IMAGE_SIDE, type PdfPages } from '../../import/fileImport'
import { buttonClass } from '../ui'

/** At most this many PDF pages are offered (and previewed) at once. */
export const MAX_IMPORT_PAGES = 40

export interface ImportedPage {
  background: BoardBackground
  orientation: PageOrientation
}

const orientationOf = (w: number, h: number): PageOrientation => (h > w ? 'portrait' : 'landscape')
const baseName = (name: string) => name.replace(/\.[^.]+$/, '')

interface Props {
  /** The chosen pages and the file name (without extension) */
  onAdd: (pages: ImportedPage[], name: string) => void
  onClose: () => void
  /** Makes a new notebook of the pages (other texts), instead of inserting them */
  newNotebook?: boolean
}

/** Pick a PDF or picture; chosen PDF pages (or the picture) become new pages of the notebook, or a new notebook. */
export function PageImportDialog({ onAdd, onClose, newNotebook = false }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useFocusTrap(dialogRef)
  useCloseOnEscape(true, onClose)
  const [pdf, setPdf] = useState<{ doc: PdfPages; name: string } | null>(null)
  const [thumbs, setThumbs] = useState<string[]>([])
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const title = newNotebook ? 'Neues Heft aus PDF oder Bild' : 'Seite aus PDF oder Bild'

  // Closes the PDF when the window closes or another file is picked.
  useEffect(() => () => pdf?.doc.close(), [pdf])

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setPdf(null)
    setThumbs([])
    try {
      if (!isPdf(file)) {
        setBusy('Bild wird eingelesen …')
        const img = await importPageImage(file)
        onAdd([{ background: { kind: 'image', name: baseName(file.name), src: img.src }, orientation: orientationOf(img.width, img.height) }], baseName(file.name))
        onClose()
        return
      }
      setBusy('PDF wird geöffnet …')
      const doc = await openPdfPages(file)
      const count = Math.min(doc.count, MAX_IMPORT_PAGES)
      setPdf({ doc, name: baseName(file.name) })
      setChosen(new Set(Array.from({ length: count }, (_, i) => i + 1)))
      const list: string[] = []
      for (let n = 1; n <= count; n++) {
        setBusy(`Vorschau ${n} von ${count} …`)
        list.push((await doc.render(n, 220)).src)
        setThumbs([...list])
      }
      setBusy(null)
    } catch (err) {
      console.error(err)
      setBusy(null)
      setError(err instanceof ImportError ? err.message : 'Die Datei konnte nicht gelesen werden.')
    }
  }

  async function add() {
    if (!pdf) return
    const numbers = [...chosen].sort((a, b) => a - b)
    const pages: ImportedPage[] = []
    try {
      for (const [i, n] of numbers.entries()) {
        setBusy(`Seite ${i + 1} von ${numbers.length} wird eingefügt …`)
        const img = await pdf.doc.render(n, PAGE_IMAGE_SIDE)
        const name = pdf.doc.count > 1 ? `${pdf.name} · Seite ${n}` : pdf.name
        pages.push({ background: { kind: 'image', name, src: img.src }, orientation: orientationOf(img.width, img.height) })
      }
    } catch (err) {
      console.error(err)
      setBusy(null)
      setError('Eine Seite des PDFs konnte nicht gelesen werden.')
      return
    }
    onAdd(pages, pdf.name)
    onClose()
  }

  const toggle = (n: number) =>
    setChosen((set) => {
      const next = new Set(set)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        data-blocks-editing
        aria-label={title}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-600 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="text-sm text-slate-400">
          {newNotebook
            ? 'Jede gewählte Seite wird eine Seite des neuen Hefts und ist dort der Hintergrund, auf dem du zeichnest und schreibst.'
            : 'Jede gewählte Seite wird nach der aktuellen Seite eingefügt und ist dann der Hintergrund, auf dem du zeichnest und schreibst.'}{' '}
          Das PDF bleibt auf diesem Gerät (und in deinem Abgleich), es wird nirgends hochgeladen.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={buttonClass} disabled={busy !== null} onClick={() => inputRef.current?.click()}>
            {pdf ? 'Andere Datei wählen …' : 'PDF oder Bild wählen …'}
          </button>
          <input ref={inputRef} type="file" accept="application/pdf,.pdf,image/*" className="hidden" onChange={(e) => void pick(e)} />
          {pdf && pdf.doc.count > MAX_IMPORT_PAGES && (
            <span className="text-xs text-amber-300">Nur die ersten {MAX_IMPORT_PAGES} von {pdf.doc.count} Seiten.</span>
          )}
        </div>
        {pdf && thumbs.length > 1 && (
          <div className="flex gap-2 text-sm">
            <button type="button" className={buttonClass} onClick={() => setChosen(new Set(thumbs.map((_, i) => i + 1)))}>
              Alle
            </button>
            <button type="button" className={buttonClass} onClick={() => setChosen(new Set())}>
              Keine
            </button>
          </div>
        )}
        {thumbs.length > 0 && (
          <div className="grid min-h-0 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
            {thumbs.map((src, i) => {
              const n = i + 1
              const on = chosen.has(n)
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(n)}
                  className={`flex flex-col items-center gap-1 rounded-lg border-2 p-1 ${on ? 'border-emerald-500 bg-emerald-900/30' : 'border-slate-700 opacity-60'}`}
                >
                  <img src={src} alt={`Seite ${n}`} className="max-h-40 w-full bg-white object-contain" />
                  <span className="text-xs text-slate-300">
                    {on ? '✓ ' : ''}Seite {n}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {busy && <p className="text-sm text-slate-300">{busy}</p>}
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          {pdf && (
            <button
              type="button"
              className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              disabled={chosen.size === 0 || busy !== null}
              onClick={() => void add()}
            >
              {newNotebook
                ? `Heft mit ${chosen.size === 1 ? '1 Seite' : `${chosen.size} Seiten`} anlegen`
                : chosen.size === 1
                  ? '1 Seite einfügen'
                  : `${chosen.size} Seiten einfügen`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
