import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBoardStore, type BoardTool } from '../../board/boardStore'
import { BoardCanvas } from './BoardCanvas'
import { ArrowOptions, SelectionActions, SymbolOptions } from './BoardToolOptions'
import { LineupDialog } from './LineupDialog'

// Tactics board: the page fills the whole screen; a small floating bar on the left or right
// edge keeps the tools needed at the side of the pitch (e.g. in the half-time break).

const QUICK_COLORS = [
  { value: '#111827', name: 'Schwarz' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
  { value: '#facc15', name: 'Gelb' },
]

const TOOLS: { tool: BoardTool; icon: string; name: string }[] = [
  { tool: 'pen', icon: '✎', name: 'Stift' },
  { tool: 'marker', icon: '🖍', name: 'Marker' },
  { tool: 'arrow', icon: '➚', name: 'Pfeil' },
  { tool: 'eraser', icon: '⌫', name: 'Radierer' },
  { tool: 'text', icon: 'T', name: 'Text – auf die Seite tippen und schreiben' },
  { tool: 'lasso', icon: '◌', name: 'Lasso' },
  { tool: 'symbol', icon: '⚑', name: 'Symbole' },
  { tool: 'move', icon: '✋', name: 'Bewegen – Spieler und Symbole ziehen' },
]

const barButton = 'flex h-11 w-11 items-center justify-center rounded-lg text-lg text-slate-200 hover:bg-slate-700 disabled:opacity-40'

export function BoardFullscreen({ onExit }: { onExit: () => void }) {
  const notebook = useBoardStore((s) => s.notebook)!
  const pageIndex = useBoardStore((s) => s.pageIndex)
  const tool = useBoardStore((s) => s.tool)
  const penColor = useBoardStore((s) => s.penColor)
  const arrowColor = useBoardStore((s) => s.arrowColor)
  // The quick colors color the arrow while the arrow tool is on, otherwise they pick the pen.
  const arrows = tool === 'arrow'
  const quickColor = arrows ? arrowColor : tool === 'pen' ? penColor : null
  const canUndo = useBoardStore((s) => s.past.length > 0)
  const fingerLock = useBoardStore((s) => s.fingerLock)
  const canRedo = useBoardStore((s) => s.future.length > 0)
  const selection = useBoardStore((s) => s.selection)
  const page = notebook.pages[pageIndex]
  const [side, setSide] = useState<'left' | 'right'>('right')
  const [lineupOpen, setLineupOpen] = useState(false)
  // The page is fixed by default; zooming and moving the page only after switching it on on purpose.
  const freeView = useBoardStore((s) => s.freeView)
  const setFreeView = (v: boolean) => useBoardStore.setState({ freeView: v })
  const store = useBoardStore.getState()

  // Use the browser's fullscreen where it exists; leaving it (e.g. with Esc) also ends the tactics board.
  useEffect(() => {
    const root = document.documentElement
    let entered = false
    if (root.requestFullscreen && !document.fullscreenElement) {
      root.requestFullscreen().then(
        () => {
          entered = true
        },
        () => undefined,
      )
    }
    const onChange = () => {
      if (entered && !document.fullscreenElement) onExit()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement && !(e.target instanceof HTMLInputElement)) onExit()
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
  }, [onExit])

  // Fixed page: no browser scrolling, pull-to-refresh, swipe-back or pinch-zoom behind the board.
  useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const old = [html.style.overscrollBehavior, body.style.overscrollBehavior, body.style.overflow, html.style.touchAction]
    html.style.overscrollBehavior = 'none'
    body.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    html.style.touchAction = 'none'
    const stop = (e: Event) => e.preventDefault()
    // Safari: pinch gestures on the page itself
    document.addEventListener('gesturestart', stop)
    document.addEventListener('gesturechange', stop)
    return () => {
      ;[html.style.overscrollBehavior, body.style.overscrollBehavior, body.style.overflow, html.style.touchAction] = old
      document.removeEventListener('gesturestart', stop)
      document.removeEventListener('gesturechange', stop)
    }
  }, [])

  // Rendered straight into <body>, so no layout of the app can cut it.
  return createPortal(
    <div className="fixed inset-0 z-50 touch-none select-none overscroll-none bg-slate-800" style={{ width: '100vw', height: '100dvh' }}>
      <BoardCanvas key={page.id} page={page} fixed={!freeView} />
      <div
        role="toolbar"
        aria-label="Taktiktafel"
        className={`absolute top-1/2 flex max-h-[96vh] -translate-y-1/2 flex-col items-center gap-1 overflow-y-auto rounded-2xl bg-slate-900/90 p-1.5 shadow-2xl ${side === 'right' ? 'right-2' : 'left-2'}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            type="button"
            title={t.name}
            aria-label={t.name}
            aria-pressed={tool === t.tool}
            onClick={() => store.setSettings({ tool: t.tool })}
            className={`${barButton} ${tool === t.tool ? 'bg-emerald-600 text-white hover:bg-emerald-600' : ''}`}
          >
            {t.icon}
          </button>
        ))}
        <div className="my-1 h-px w-8 bg-slate-700" />
        {QUICK_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            title={c.name}
            aria-label={arrows ? `Pfeilfarbe ${c.name}` : `Stiftfarbe ${c.name}`}
            aria-pressed={quickColor === c.value}
            onClick={() => store.setSettings(arrows ? { arrowColor: c.value } : { tool: 'pen', penColor: c.value })}
            className={`h-8 w-8 shrink-0 rounded-full border-2 ${quickColor === c.value ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
            style={{ backgroundColor: c.value }}
          />
        ))}
        <div className="my-1 h-px w-8 bg-slate-700" />
        <button type="button" className={barButton} disabled={!canUndo} onClick={store.undo} title="Rückgängig" aria-label="Rückgängig">
          ↶
        </button>
        <button type="button" className={barButton} disabled={!canRedo} onClick={store.redo} title="Wiederholen" aria-label="Wiederholen">
          ↷
        </button>
        <div className="my-1 h-px w-8 bg-slate-700" />
        <button type="button" className={barButton} disabled={pageIndex === 0} onClick={() => store.setPageIndex(pageIndex - 1)} title="Vorherige Seite" aria-label="Vorherige Seite">
          ‹
        </button>
        <span className="text-xs tabular-nums text-slate-300" aria-live="polite">
          {pageIndex + 1}/{notebook.pages.length}
        </span>
        <button type="button" className={barButton} disabled={pageIndex >= notebook.pages.length - 1} onClick={() => store.setPageIndex(pageIndex + 1)} title="Nächste Seite" aria-label="Nächste Seite">
          ›
        </button>
        <button type="button" className={barButton} onClick={() => store.addPage()} title="Neue Seite nach dieser, mit demselben Hintergrund" aria-label="Neue Seite">
          +
        </button>
        <div className="my-1 h-px w-8 bg-slate-700" />
        <button type="button" className={`${barButton} text-sm font-semibold`} onClick={() => store.clearPage(true)} title="Zeichnung leeren – Spieler und Symbole bleiben stehen (↶ holt alles zurück)" aria-label="Zeichnung leeren, Symbole behalten">
          ✎✕
        </button>
        <button type="button" className={barButton} onClick={() => store.clearPage()} title="Ganze Seite leeren (↶ holt alles zurück)" aria-label="Ganze Seite leeren">
          🗑
        </button>
        <button type="button" className={`${barButton} text-sm font-semibold`} onClick={() => setLineupOpen(true)} title="Aufstellung aufs Feld" aria-label="Aufstellung">
          4-4-2
        </button>
        <button
          type="button"
          className={`${barButton} ${fingerLock ? 'bg-emerald-600 text-white hover:bg-emerald-600' : ''}`}
          aria-pressed={fingerLock}
          onClick={() => store.setSettings({ fingerLock: !fingerLock })}
          title="Handfläche sperren: Finger verschieben und zoomen nichts, nur der Stift zeichnet"
          aria-label="Handfläche sperren"
        >
          🤚
        </button>
        <button
          type="button"
          className={`${barButton} ${freeView ? 'bg-emerald-600 text-white hover:bg-emerald-600' : ''}`}
          aria-pressed={freeView}
          onClick={() => setFreeView(!freeView)}
          title={freeView ? 'Seite ist frei: Zoomen und Verschieben mit zwei Fingern. Antippen fixiert sie wieder.' : 'Seite ist fixiert. Antippen erlaubt Zoomen und Verschieben.'}
          aria-label="Zoomen und Verschieben erlauben"
        >
          {freeView ? '🔓' : '🔒'}
        </button>
        <button type="button" className={barButton} onClick={() => setSide(side === 'right' ? 'left' : 'right')} title="Leiste auf die andere Seite" aria-label="Leiste auf die andere Seite">
          ⇆
        </button>
        <button type="button" className={barButton} onClick={onExit} title="Vollbild beenden" aria-label="Vollbild beenden">
          ✕
        </button>
      </div>
      {/* Options of the symbol tool and the lasso, at the top edge */}
      {(tool === 'symbol' || arrows || (tool === 'lasso' && selection.length > 0)) && (
        <div className="absolute top-2 left-1/2 flex max-w-[90vw] -translate-x-1/2 flex-wrap gap-1 rounded-xl bg-slate-900/90 p-1 shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
          {tool === 'symbol' ? <SymbolOptions /> : arrows ? <ArrowOptions compact /> : <SelectionActions />}
        </div>
      )}
      {lineupOpen && <LineupDialog page={page} onClose={() => setLineupOpen(false)} />}
    </div>,
    document.body,
  )
}
