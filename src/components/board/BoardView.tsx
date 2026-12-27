import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BOARD_COLORS,
  boardPageTitle,
  copyNotebook,
  MARKER_WIDTHS,
  newNotebook,
  notebookFromBackgrounds,
  PEN_WIDTHS,
  type BoardPage,
  type Notebook,
} from '../../board/board'
import { deleteNotebook, listNotebooks, putNotebook } from '../../board/boardDb'
import { useCloudRevision } from '../../cloud/cloudSync'
import { canShareFiles, exportNotebookPdf, exportPagePng, notebookPdf, pageThumbnail, shareFile } from '../../board/boardExport'
import { useBoardStore, type BoardTool } from '../../board/boardStore'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass, toggleButtonClass } from '../ui'
import { BoardCanvas } from './BoardCanvas'
import { DrillBackgroundDialog } from './DrillBackgroundDialog'
import { BackgroundPicker } from './BackgroundPicker'
import { PageImportDialog, type ImportedPage } from './PageImportDialog'
import { PageTemplatesSection } from './PageTemplatesSection'
import { BoardFullscreen } from './BoardFullscreen'
import { LineupDialog } from './LineupDialog'
import { PresentationMode } from '../PresentationMode'
import { slidesFromNotebook } from '../../presentation/slides'
import { ArrowOptions, SelectionActions, SymbolOptions, TextOptions } from './BoardToolOptions'
import { boardBlock, formatDate, sortSessions, type TrainingSession } from '../../sessions/session'
import { listSessions, putSession } from '../../sessions/sessionDb'

// "Zeichenbrett": notebooks with pages to draw on freely (pitch, squared, lined or blank paper),
// saved automatically in the browser (IndexedDB) and in the backup.

const SAVE_DELAY_MS = 600

export function BoardView() {
  const notebook = useBoardStore((s) => s.notebook)
  return notebook ? <NotebookEditor /> : <NotebookList />
}

function dateLabel(ms: number): string {
  return new Date(ms).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' })
}

/** Overview of all notebooks: open, create (empty or from a PDF), rename, copy, delete. */
function NotebookList() {
  const [list, setList] = useState<Notebook[] | null>(null)
  const [importing, setImporting] = useState(false)
  const open = useBoardStore((s) => s.open)
  const cloudRevision = useCloudRevision()
  const reload = () =>
    void listNotebooks()
      .then(setList)
      .catch(() => setList([]))
  // Again after Google Drive brought changes.
  useEffect(reload, [cloudRevision])

  async function create() {
    const now = Date.now()
    const notebook = newNotebook(`Notizen ${dateLabel(now)}`, now)
    await putNotebook(notebook)
    open(notebook)
  }

  async function createFrom(pages: ImportedPage[], name: string) {
    const notebook = notebookFromBackgrounds(name, pages, Date.now())
    if (!notebook) return
    try {
      await putNotebook(notebook)
      open(notebook)
    } catch (err) {
      console.error(err)
      window.alert('Das Heft konnte nicht gespeichert werden (zu wenig Speicherplatz?).')
    }
  }

  async function rename(nb: Notebook) {
    const title = window.prompt('Neuer Name des Hefts:', nb.title)
    if (title === null || title.trim() === '' || title.trim() === nb.title) return
    await putNotebook({ ...nb, title: title.trim().slice(0, 120), updatedAt: Date.now() })
    reload()
  }

  async function copy(nb: Notebook) {
    try {
      await putNotebook(copyNotebook(nb, Date.now()))
      reload()
    } catch (err) {
      console.error(err)
      window.alert('Das Heft konnte nicht kopiert werden (zu wenig Speicherplatz?).')
    }
  }

  async function remove(nb: Notebook) {
    if (!window.confirm(`Heft „${nb.title}“ mit ${nb.pages.length} Seite(n) löschen?`)) return
    await deleteNotebook(nb.id)
    reload()
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold text-white">Zeichenbrett</h1>
        <button type="button" onClick={() => void create()} className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500">
          + Neues Heft
        </button>
        <button type="button" onClick={() => setImporting(true)} className={buttonClass} title="Aus PDF, Bildern, Word, Excel, Text oder einem Link ein neues Heft machen">
          Neues Heft aus Datei oder Link …
        </button>
        <span className="text-sm text-slate-400">Freihand auf Spielfeldern und Papier – mit Stift, Finger oder Maus.</span>
      </div>
      {list === null ? (
        <p className="text-slate-400">Lädt …</p>
      ) : list.length === 0 ? (
        <p className="text-slate-400">Noch keine Hefte. Lege mit „+ Neues Heft“ das erste an.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {list.map((nb) => (
            <li key={nb.id} className="flex flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
              <button type="button" onClick={() => open(nb)} className="block bg-slate-700 text-left" title="Heft öffnen">
                {nb.pages[0].thumbnail ? (
                  <img src={nb.pages[0].thumbnail} alt="" className="aspect-[1.414] w-full object-contain" />
                ) : (
                  <div className="flex aspect-[1.414] w-full items-center justify-center text-3xl text-slate-500">✎</div>
                )}
              </button>
              <div className="flex items-center gap-2 p-2">
                <button type="button" onClick={() => open(nb)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-sm font-semibold text-white">{nb.title || 'Ohne Titel'}</div>
                  <div className="text-xs text-slate-400">
                    {nb.pages.length} Seite{nb.pages.length === 1 ? '' : 'n'} · {dateLabel(nb.updatedAt)}
                  </div>
                </button>
                <button type="button" onClick={() => void rename(nb)} className={listIconClass} title="Heft umbenennen" aria-label={`Heft ${nb.title} umbenennen`}>
                  ✎
                </button>
                <button type="button" onClick={() => void copy(nb)} className={listIconClass} title="Heft kopieren" aria-label={`Heft ${nb.title} kopieren`}>
                  ⧉
                </button>
                <button type="button" onClick={() => void remove(nb)} className={`${listIconClass} hover:text-red-300`} title="Heft löschen" aria-label={`Heft ${nb.title} löschen`}>
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {importing && <PageImportDialog newNotebook onAdd={(pages, name) => void createFrom(pages, name)} onClose={() => setImporting(false)} />}
    </div>
  )
}

const listIconClass = 'rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-700 hover:text-white'

type PageLook = Pick<BoardPage, 'strokes' | 'background' | 'orientation'>

/** Makes fresh thumbnails for pages whose content changed since their last picture, then stores the notebook. */
async function saveOpenNotebook(drawn: Map<string, PageLook>): Promise<void> {
  const nb = useBoardStore.getState().notebook
  if (!nb) return
  for (const page of nb.pages) {
    const last = drawn.get(page.id)
    const same = last && last.strokes === page.strokes && last.background === page.background && last.orientation === page.orientation
    if (same && page.thumbnail) continue
    if (!last && page.thumbnail) {
      // First time seen: its stored picture is up to date.
      drawn.set(page.id, page)
      continue
    }
    useBoardStore.getState().setThumbnail(page.id, await pageThumbnail(page))
    drawn.set(page.id, page)
  }
  const latest = useBoardStore.getState().notebook
  if (latest) await putNotebook({ ...latest, updatedAt: Date.now() })
}

/** Saves the open notebook shortly after each change (and at once when the board is left). */
function useAutosave(): { status: 'saved' | 'saving' | 'error'; flush: () => Promise<void> } {
  const revision = useBoardStore((s) => s.revision)
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved')
  const first = useRef(revision)
  const pending = useRef(false)
  const drawn = useRef(new Map<string, PageLook>())
  useEffect(() => {
    // Remember the pictures the notebook came with.
    const pictures = drawn.current
    for (const page of useBoardStore.getState().notebook?.pages ?? []) if (page.thumbnail) pictures.set(page.id, page)
    return () => {
      if (pending.current) void saveOpenNotebook(pictures).catch((err) => console.error(err))
    }
  }, [])
  useEffect(() => {
    if (revision === first.current) return
    setStatus('saving')
    pending.current = true
    const timer = window.setTimeout(async () => {
      pending.current = false
      try {
        await saveOpenNotebook(drawn.current)
        setStatus('saved')
      } catch (err) {
        console.error(err)
        setStatus('error')
      }
    }, SAVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [revision])
  const flush = async () => {
    pending.current = false
    await saveOpenNotebook(drawn.current)
    setStatus('saved')
  }
  return { status, flush }
}

function NotebookEditor() {
  const notebook = useBoardStore((s) => s.notebook)!
  const pageIndex = useBoardStore((s) => s.pageIndex)
  const page = notebook.pages[pageIndex]
  const [showPages, setShowPages] = useState(true)
  const freeView = useBoardStore((s) => s.freeView)
  const [fullscreen, setFullscreen] = useState(false)
  const exitFullscreen = useCallback(() => setFullscreen(false), [])
  const { status, flush } = useAutosave()

  // Ctrl+Z / Ctrl+Y (also Cmd on the Mac) undo and redo on the board.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const mod = e.ctrlKey || e.metaKey
      if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) {
        const st = useBoardStore.getState()
        if (st.selection.length > 0) {
          e.preventDefault()
          st.eraseMarks(st.selection)
        }
        return
      }
      if (e.key === 'Escape') useBoardStore.getState().setSelection([])
      if (!mod) return
      const key = e.key.toLowerCase()
      if (key === 'z') {
        e.preventDefault()
        if (e.shiftKey) useBoardStore.getState().redo()
        else useBoardStore.getState().undo()
      } else if (key === 'y') {
        e.preventDefault()
        useBoardStore.getState().redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function close() {
    // Save right away (with fresh page pictures), then back to the overview.
    try {
      await flush()
    } catch (err) {
      console.error(err)
    }
    useBoardStore.getState().open(null)
  }

  return (
    <div className="flex h-full flex-col">
      {fullscreen ? (
        <BoardFullscreen onExit={exitFullscreen} />
      ) : (
        <>
          <BoardToolbar onClose={() => void close()} status={status} showPages={showPages} onTogglePages={() => setShowPages(!showPages)} onFullscreen={() => setFullscreen(true)} />
          <div className="flex min-h-0 flex-1">
            {showPages && <PageStrip />}
            <div className="min-w-0 flex-1">
              <BoardCanvas key={page.id} page={page} fixed={!freeView} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

const TOOLS: { tool: BoardTool; label: string; title: string }[] = [
  { tool: 'pen', label: '✎ Stift', title: 'Stift – dünner bei weniger Druck (Apple Pencil)' },
  { tool: 'marker', label: '🖍 Marker', title: 'Textmarker – durchsichtig' },
  { tool: 'arrow', label: '➚ Pfeil', title: 'Pfeil – Linie ziehen, die Spitze kommt von selbst (Pass, Laufweg, Dribbling, Linie)' },
  { tool: 'eraser', label: '⌫ Radierer', title: 'Radierer – löscht ganze Striche' },
  { tool: 'text', label: 'T Text', title: 'Text – auf die Seite tippen und schreiben; einen Text antippen, um ihn zu ändern' },
  { tool: 'symbol', label: '⚑ Symbole', title: 'Symbole – Spieler, Ball, Hütchen, Tore … durch Antippen setzen; ein vorhandenes Symbol anfassen und ziehen verschiebt es' },
  { tool: 'move', label: '✋ Bewegen', title: 'Bewegen – Spieler, Symbole und Texte direkt anfassen und ziehen; daneben verschiebt es die Seite' },
  { tool: 'lasso', label: '◌ Lasso', title: 'Lasso – Striche, Texte und Symbole einkreisen oder Punkt für Punkt antippen (erster Punkt oder Doppeltipp schließt), dann verschieben, kopieren, umfärben oder löschen' },
]

interface BoardToolbarProps {
  onClose: () => void
  status: 'saved' | 'saving' | 'error'
  showPages: boolean
  onTogglePages: () => void
  onFullscreen: () => void
}

function BoardToolbar({ onClose, status, showPages, onTogglePages, onFullscreen }: BoardToolbarProps) {
  const s = useBoardStore()
  const notebook = s.notebook!
  const page = notebook.pages[s.pageIndex]
  const marker = s.tool === 'marker'
  const color = marker ? s.markerColor : s.penColor
  const width = marker ? s.markerWidth : s.penWidth
  const [exporting, setExporting] = useState(false)
  const [choosingDrill, setChoosingDrill] = useState(false)
  const [importingPages, setImportingPages] = useState(false)
  const [lineupOpen, setLineupOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  /** PDF built, but the browser wants a fresh tap before sharing it */
  const [readyToShare, setReadyToShare] = useState<File | null>(null)

  async function share() {
    const nb = useBoardStore.getState().notebook!
    const file = await notebookPdf(nb)
    const result = await shareFile(file, nb.title)
    if (result === 'blocked') setReadyToShare(file)
    else if (result === 'unsupported') await exportNotebookPdf(nb)
  }

  async function run(task: () => Promise<void>) {
    setExporting(true)
    try {
      await task()
    } catch (err) {
      console.error(err)
      window.alert('Der Export ist fehlgeschlagen.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-700 bg-slate-900 px-3 py-2">
      <button type="button" onClick={onClose} className={buttonClass} title="Zurück zur Übersicht der Hefte">
        ← Hefte
      </button>
      <input
        aria-label="Titel des Hefts"
        value={notebook.title}
        maxLength={120}
        onChange={(e) => s.setTitle(e.target.value)}
        className="min-h-10 w-48 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-white"
      />
      <div role="group" aria-label="Werkzeug" className="flex gap-1 rounded-lg bg-slate-800 p-1">
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            type="button"
            aria-pressed={s.tool === t.tool}
            title={t.title}
            onClick={() => s.setSettings({ tool: t.tool })}
            className={`min-h-9 rounded-md px-2.5 text-sm font-medium ${s.tool === t.tool ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {s.tool === 'lasso' && <SelectionActions />}
      {s.tool === 'text' && <TextOptions />}
      {s.tool === 'symbol' && <SymbolOptions />}
      {s.tool === 'arrow' && <ArrowOptions />}
      {(s.tool === 'pen' || s.tool === 'marker') && (
        <>
          <div role="group" aria-label="Farbe" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
            {BOARD_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                aria-label={`Farbe ${c.name}`}
                aria-pressed={c.value === color}
                onClick={() => s.setSettings(marker ? { markerColor: c.value } : { penColor: c.value })}
                className={`h-7 w-7 rounded-full border-2 ${c.value === color ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
          <div role="group" aria-label="Stärke" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
            {(marker ? MARKER_WIDTHS : PEN_WIDTHS).map((w) => (
              <button
                key={w}
                type="button"
                aria-label={`Stärke ${w}`}
                aria-pressed={w === width}
                onClick={() => s.setSettings(marker ? { markerWidth: w } : { penWidth: w })}
                className={`flex h-8 w-8 items-center justify-center rounded-md ${w === width ? 'bg-emerald-600' : 'hover:bg-slate-700'}`}
              >
                <span className="block rounded-full bg-slate-100" style={{ width: Math.min(22, 3 + w * (marker ? 0.5 : 1.4)), height: Math.min(22, 3 + w * (marker ? 0.5 : 1.4)), opacity: marker ? 0.6 : 1 }} />
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" className={buttonClass} onClick={s.undo} disabled={s.past.length === 0} title="Rückgängig (Strg+Z)" aria-label="Rückgängig">
        ↶
      </button>
      <button type="button" className={buttonClass} onClick={s.redo} disabled={s.future.length === 0} title="Wiederholen (Strg+Y)" aria-label="Wiederholen">
        ↷
      </button>
      <Popover label="Seite" title="Hintergrund, Format und Leeren der Seite" width="w-96">
        <BackgroundPicker current={page.background} onPick={s.setBackground} />
        <PopoverSection title="Übung als Hintergrund">
          <button type="button" className={buttonClass} onClick={() => setChoosingDrill(true)} title="Eine Szene einer Übung aus der Bibliothek als Hintergrund (Kopie)">
            Übung aus der Bibliothek …
          </button>
          {page.background.kind === 'drill' && <span className="text-sm text-slate-400">Jetzt: {page.background.title || 'Übung'}</span>}
        </PopoverSection>
        <PopoverSection title="Meine Vorlagen">
          <PageTemplatesSection page={page} onInsert={s.insertPage} />
        </PopoverSection>
        <PopoverSection title="Datei oder Link als Seite">
          <button type="button" className={buttonClass} onClick={() => setImportingPages(true)} title="PDF, Bild, Word, Excel, Text oder Link als neue Seiten einfügen">
            Seite aus Datei oder Link …
          </button>
          {page.background.kind === 'image' && <span className="text-sm text-slate-400">Jetzt: {page.background.name || 'Bild'}</span>}
        </PopoverSection>
        <PopoverSection title="Format">
          <div className="flex gap-1">
            <button type="button" aria-pressed={page.orientation === 'landscape'} onClick={() => s.setOrientation('landscape')} className={toggleButtonClass(page.orientation === 'landscape')}>
              Querformat
            </button>
            <button type="button" aria-pressed={page.orientation === 'portrait'} onClick={() => s.setOrientation('portrait')} className={toggleButtonClass(page.orientation === 'portrait')}>
              Hochformat
            </button>
          </div>
        </PopoverSection>
        <PopoverSection title="Seite">
          <button type="button" className={buttonClass} onClick={s.duplicatePage}>
            ⧉ Seite duplizieren
          </button>
          <button type="button" className={buttonClass} disabled={page.strokes.length + page.elements.length === 0} onClick={() => s.clearPage()} title="Alle Striche, Texte und Symbole dieser Seite löschen (Rückgängig möglich)">
            Seite leeren
          </button>
          <button type="button" className={buttonClass} disabled={page.strokes.length === 0 && page.elements.every((e) => e.kind === 'symbol')} onClick={() => s.clearPage(true)} title="Striche und Texte löschen, Spieler und Symbole bleiben stehen (Rückgängig möglich)">
            Zeichnung leeren, Symbole bleiben
          </button>
          <button type="button" className={buttonClass} onClick={() => setLineupOpen(true)} title="Spieler in einer Grundordnung aufs Feld setzen">
            Aufstellung …
          </button>
        </PopoverSection>
        <PopoverSection title="In eine Einheit einfügen">
          <AddToSession notebook={notebook} pageIndex={s.pageIndex} />
        </PopoverSection>
      </Popover>
      <button type="button" className={buttonClass} onClick={() => s.addPage()} title="Neue Seite nach dieser, mit demselben Hintergrund">
        + Seite
      </button>
      <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => setImportingPages(true)} title="Datei oder Link als neue Seite(n) einfügen: PDF, Bild, Word, Excel, CSV, Text, Web-Link">
        📥 Import
      </button>
      <div className="flex items-center gap-1 text-sm text-slate-300">
        <button type="button" className={buttonClass} disabled={s.pageIndex === 0} onClick={() => s.setPageIndex(s.pageIndex - 1)} aria-label="Vorherige Seite">
          ‹
        </button>
        <span className="w-14 text-center tabular-nums">
          {s.pageIndex + 1} / {notebook.pages.length}
        </span>
        <button type="button" className={buttonClass} disabled={s.pageIndex >= notebook.pages.length - 1} onClick={() => s.setPageIndex(s.pageIndex + 1)} aria-label="Nächste Seite">
          ›
        </button>
      </div>
      <button type="button" className={buttonClass} onClick={onFullscreen} title="Taktiktafel: Seite im Vollbild mit kleiner Werkzeugleiste">
        ⛶ Vollbild
      </button>
      <button type="button" className={buttonClass} onClick={() => setPresenting(true)} title="Das Heft auf Beamer, Fernseher oder Tablet zeigen: Seite für Seite, ab dieser Seite">
        📺 Präsentieren
      </button>
      <button type="button" aria-pressed={showPages} onClick={onTogglePages} className={toggleButtonClass(showPages)} title="Seitenübersicht links ein- oder ausblenden">
        ▤ Seiten
      </button>
      <Popover label={exporting ? 'Export …' : 'Export'} title="Seite als Bild oder Heft als PDF" align="right" closeOnPick>
        <PopoverSection title="Export">
          <button type="button" className={buttonClass} disabled={exporting} onClick={() => void run(() => exportPagePng(page, notebook.title, s.pageIndex + 1))}>
            Diese Seite als PNG
          </button>
          <button type="button" className={buttonClass} disabled={exporting} onClick={() => void run(() => exportNotebookPdf(useBoardStore.getState().notebook!))}>
            Ganzes Heft als PDF
          </button>
          {canShareFiles() && (
            <button type="button" className={buttonClass} disabled={exporting} onClick={() => void run(share)} title="Das Heft als PDF an eine andere App geben, z. B. Mail oder Messenger">
              Heft teilen …
            </button>
          )}
        </PopoverSection>
      </Popover>
      <button
        type="button"
        aria-pressed={s.fingerDraws}
        onClick={() => s.setSettings({ fingerDraws: !s.fingerDraws })}
        className={toggleButtonClass(s.fingerDraws)}
        title="An: auch der Finger zeichnet. Aus: nur Stift und Maus zeichnen, der Finger verschiebt (zwei Finger zoomen). Mit dem ersten Stiftstrich schaltet es sich aus."
      >
        ☝ Finger zeichnet
      </button>
      <button
        type="button"
        aria-pressed={s.fingerLock}
        onClick={() => s.setSettings({ fingerLock: !s.fingerLock })}
        className={toggleButtonClass(s.fingerLock)}
        title="An: Finger verschieben und zoomen nichts, nur Stift und Maus arbeiten – eine aufgelegte Hand stört nicht."
      >
        🤚 Handfläche sperren
      </button>
      <button
        type="button"
        aria-pressed={s.freeView}
        onClick={() => useBoardStore.setState({ freeView: !s.freeView })}
        className={toggleButtonClass(s.freeView)}
        title="Aus (🔒): die Seite ist fest eingepasst, nichts verschiebt oder zoomt sie. An (🔓): Zoomen und Verschieben mit zwei Fingern oder dem Mausrad."
      >
        {s.freeView ? '🔓 Seite frei' : '🔒 Seite fixiert'}
      </button>
      <button
        type="button"
        aria-pressed={s.straighten}
        onClick={() => s.setSettings({ straighten: !s.straighten })}
        className={toggleButtonClass(s.straighten)}
        title="An: Stift am Ende des Strichs kurz stillhalten macht daraus eine saubere Form (Linie, Pfeil, Dreieck, Rechteck, Kreis)."
      >
        ◇ Formen
      </button>
      {readyToShare && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-600 bg-slate-900 p-2 pl-4 text-sm text-slate-200 shadow-2xl">
          PDF ist fertig.
          <button
            type="button"
            className="min-h-10 rounded-md bg-emerald-600 px-4 font-semibold text-white hover:bg-emerald-500"
            onClick={() => {
              const file = readyToShare
              setReadyToShare(null)
              void shareFile(file, notebook.title).catch((err) => {
                console.error(err)
                window.alert('Teilen ist fehlgeschlagen.')
              })
            }}
          >
            Jetzt teilen
          </button>
          <button type="button" className={buttonClass} onClick={() => setReadyToShare(null)} aria-label="Schließen">
            ✕
          </button>
        </div>
      )}
      {presenting && <PresentationMode slides={slidesFromNotebook(notebook)} start={s.pageIndex} onClose={() => setPresenting(false)} />}
      {lineupOpen && <LineupDialog page={page} onClose={() => setLineupOpen(false)} />}
      {importingPages && <PageImportDialog onAdd={s.addPages} onClose={() => setImportingPages(false)} />}
      {choosingDrill && (
        <DrillBackgroundDialog
          onClose={() => setChoosingDrill(false)}
          onPick={(bg) => {
            s.setBackground(bg)
            setChoosingDrill(false)
          }}
        />
      )}
      <span className={`ml-auto text-sm ${status === 'error' ? 'text-red-300' : 'text-slate-400'}`}>
        {status === 'saving' ? 'Speichert …' : status === 'error' ? 'Nicht gespeichert' : '✓ Gespeichert'}
      </span>
    </div>
  )
}

/** Adds the current page as a block to one of the latest training sessions. */
function AddToSession({ notebook, pageIndex }: { notebook: Notebook; pageIndex: number }) {
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null)
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => {
    void listSessions()
      .then((list) => setSessions(sortSessions(list.filter((x) => !x.template)).slice(0, 8)))
      .catch(() => setSessions([]))
  }, [])
  async function add(session: TrainingSession) {
    const page = notebook.pages[pageIndex]
    const block = boardBlock(notebook.id, page.id, boardPageTitle(notebook, pageIndex))
    try {
      await putSession({ ...session, blocks: [...session.blocks, block], updatedAt: Date.now() })
      setDone(session.title || 'Ohne Titel')
    } catch (err) {
      console.error(err)
      window.alert('Die Einheit konnte nicht gespeichert werden.')
    }
  }
  if (sessions === null) return <span className="text-sm text-slate-400">Lädt …</span>
  if (sessions.length === 0) return <span className="text-sm text-slate-400">Noch keine Einheiten. Lege unter „Einheiten“ eine an.</span>
  return (
    <div className="flex w-full flex-col gap-1">
      {done && <span className="text-sm text-emerald-300">✓ Als Block in „{done}“ eingefügt</span>}
      {sessions.map((se) => (
        <button key={se.id} type="button" className={`${buttonClass} justify-start text-left`} onClick={() => void add(se)} title="Diese Seite als letzten Block anhängen">
          {se.title || 'Ohne Titel'}
          {se.date && <span className="ml-auto pl-2 text-xs text-slate-400">{formatDate(se.date)}</span>}
        </button>
      ))}
    </div>
  )
}

/** Index of the page whose thumbnail lies under a screen height (the nearest one above or below). */
function pageIndexAt(list: HTMLOListElement, clientY: number): number {
  const items = [...list.querySelectorAll<HTMLElement>('[data-page-item]')]
  for (const [i, el] of items.entries()) {
    const r = el.getBoundingClientRect()
    if (clientY < r.top + r.height / 2) return i
    if (clientY <= r.bottom) return i
  }
  return items.length - 1
}

/** Page overview on the left: thumbnails; move (also by dragging ⠿), duplicate and delete the current page. */
function PageStrip() {
  const notebook = useBoardStore((s) => s.notebook)!
  const pageIndex = useBoardStore((s) => s.pageIndex)
  const { setPageIndex, movePage, deletePage } = useBoardStore.getState()
  const listRef = useRef<HTMLOListElement>(null)
  /** Page being dragged by its handle and where it would land */
  const [dragging, setDragging] = useState<{ from: number; to: number; pointerId: number } | null>(null)
  const dragTo = (e: React.PointerEvent) => {
    if (!dragging || e.pointerId !== dragging.pointerId || !listRef.current) return
    const list = listRef.current
    const to = pageIndexAt(list, e.clientY)
    if (to !== dragging.to) setDragging({ ...dragging, to })
    // Near the edges the list scrolls along.
    const r = list.getBoundingClientRect()
    if (e.clientY < r.top + 30) list.scrollTop -= 12
    else if (e.clientY > r.bottom - 30) list.scrollTop += 12
  }
  const drop = (e: React.PointerEvent, cancelled: boolean) => {
    if (!dragging || e.pointerId !== dragging.pointerId) return
    setDragging(null)
    if (!cancelled && dragging.to !== dragging.from) movePage(dragging.from, dragging.to)
  }
  // Pages without a picture yet (e.g. from older states) get one, one after the other.
  const missing = notebook.pages.find((p) => !p.thumbnail)
  useEffect(() => {
    if (!missing) return
    let alive = true
    void pageThumbnail(missing)
      .then((thumb) => {
        if (alive) useBoardStore.getState().setThumbnail(missing.id, thumb)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [missing])
  return (
    <aside className="flex w-36 shrink-0 flex-col border-r border-slate-700 bg-slate-900">
      <ol ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-2">
        {notebook.pages.map((p, i) => (
          <li
            key={p.id}
            data-page-item
            className={`rounded-md ${dragging?.from === i ? 'opacity-40' : ''} ${
              dragging && dragging.to === i && dragging.to !== dragging.from ? (dragging.to > dragging.from ? 'shadow-[0_3px_0_0_#10b981]' : 'shadow-[0_-3px_0_0_#10b981]') : ''
            }`}
          >
            <button
              type="button"
              onClick={() => setPageIndex(i)}
              aria-current={i === pageIndex ? 'page' : undefined}
              className={`block w-full overflow-hidden rounded-md border-2 bg-slate-700 ${i === pageIndex ? 'border-emerald-500' : 'border-transparent hover:border-slate-500'}`}
              title={`Seite ${i + 1}`}
            >
              {p.thumbnail ? (
                <img src={p.thumbnail} alt={`Seite ${i + 1}`} className={`w-full object-contain ${p.orientation === 'portrait' ? 'aspect-[0.707]' : 'aspect-[1.414]'}`} />
              ) : (
                <div className={`flex w-full items-center justify-center text-slate-400 ${p.orientation === 'portrait' ? 'aspect-[0.707]' : 'aspect-[1.414]'}`}>{i + 1}</div>
              )}
            </button>
            <div
              role="button"
              tabIndex={-1}
              aria-label={`Seite ${i + 1} ziehen, um sie zu verschieben`}
              title="Ziehen, um die Seite zu verschieben"
              className="mt-0.5 flex cursor-grab touch-none items-center justify-center gap-1 rounded py-0.5 text-xs text-slate-400 select-none hover:bg-slate-800 active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setDragging({ from: i, to: i, pointerId: e.pointerId })
              }}
              onPointerMove={dragTo}
              onPointerUp={(e) => drop(e, false)}
              onPointerCancel={(e) => drop(e, true)}
            >
              <span aria-hidden="true">⠿</span> {i + 1}
            </div>
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-3 gap-1 border-t border-slate-700 p-2">
        <button type="button" className="rounded bg-slate-800 py-1.5 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-40" disabled={pageIndex === 0} onClick={() => movePage(pageIndex, pageIndex - 1)} title="Seite nach vorne" aria-label="Seite nach vorne">
          ↑
        </button>
        <button type="button" className="rounded bg-slate-800 py-1.5 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-40" disabled={pageIndex >= notebook.pages.length - 1} onClick={() => movePage(pageIndex, pageIndex + 1)} title="Seite nach hinten" aria-label="Seite nach hinten">
          ↓
        </button>
        <button
          type="button"
          className="rounded bg-slate-800 py-1.5 text-sm text-slate-200 hover:bg-slate-700 hover:text-red-300 disabled:opacity-40"
          disabled={notebook.pages.length <= 1}
          onClick={() => {
            if (notebook.pages[pageIndex].strokes.length === 0 || window.confirm(`Seite ${pageIndex + 1} löschen?`)) deletePage(pageIndex)
          }}
          title="Seite löschen"
          aria-label="Seite löschen"
        >
          🗑
        </button>
      </div>
    </aside>
  )
}
