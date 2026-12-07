import { useEffect, useRef, useState } from 'react'
import type { Notebook } from '../../board/board'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { buttonClass } from '../ui'

interface BoardPagePickerProps {
  notebooks: Notebook[]
  onPick: (notebook: Notebook, pageIndex: number) => void
  onClose: () => void
}

/** Dialog to choose a page of the drawing board: first the notebook, then the page. */
export function BoardPagePicker({ notebooks, onPick, onClose }: BoardPagePickerProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const [notebookId, setNotebookId] = useState<string | null>(notebooks.length === 1 ? notebooks[0].id : null)
  const notebook = notebooks.find((n) => n.id === notebookId) ?? null
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    dialogRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="board-picker-title"
        className="flex max-h-[85vh] w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="board-picker-title" className="text-base font-semibold text-white">
          {notebook ? `Seite aus „${notebook.title || 'Ohne Titel'}“ wählen` : 'Seite aus dem Zeichenbrett einfügen'}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {notebooks.length === 0 ? (
            <p className="text-sm text-slate-400">Das Zeichenbrett hat noch keine Hefte. Lege zuerst unter „Zeichenbrett“ ein Heft an.</p>
          ) : notebook ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
              {notebook.pages.map((p, i) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onPick(notebook, i)} className="block w-full overflow-hidden rounded-lg border-2 border-transparent bg-slate-700 hover:border-emerald-500" title={`Seite ${i + 1} einfügen`}>
                    {p.thumbnail ? (
                      <img src={p.thumbnail} alt="" className="aspect-[1.414] w-full object-contain" />
                    ) : (
                      <div className="flex aspect-[1.414] w-full items-center justify-center text-slate-400">✎</div>
                    )}
                  </button>
                  <div className="mt-1 text-center text-xs text-slate-400">Seite {i + 1}</div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex flex-col gap-1">
              {notebooks.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => setNotebookId(n.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-800">
                    <span className="flex h-12 w-18 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-700 text-slate-400">
                      {n.pages[0].thumbnail ? <img src={n.pages[0].thumbnail} alt="" className="h-full w-full object-contain" /> : '✎'}
                    </span>
                    <span className="flex flex-col">
                      <span className="font-medium text-white">{n.title || 'Ohne Titel'}</span>
                      <span className="text-xs text-slate-400">
                        {n.pages.length} Seite{n.pages.length === 1 ? '' : 'n'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex justify-between">
          {notebook && notebooks.length > 1 ? (
            <button type="button" className={buttonClass} onClick={() => setNotebookId(null)}>
              ← Andere Hefte
            </button>
          ) : (
            <span />
          )}
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}
