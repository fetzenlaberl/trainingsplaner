import { useEffect, useRef, useState } from 'react'
import { FIELD_TYPE_LABELS } from '../../field/dimensions'
import {
  BOARD_COLORS,
  boardPageTitle,
  BOARD_FIELD_TYPES,
  MARKER_WIDTHS,
  newNotebook,
  PEN_WIDTHS,
  type BoardBackground,
  type BoardPage,
  type Notebook,
} from '../../board/board'
import { deleteNotebook, listNotebooks, putNotebook } from '../../board/boardDb'
import { exportNotebookPdf, exportPagePng, pageThumbnail } from '../../board/boardExport'
import { useBoardStore, type BoardTool } from '../../board/boardStore'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass, toggleButtonClass } from '../ui'
import { BoardCanvas } from './BoardCanvas'
import { DrillBackgroundDialog } from './DrillBackgroundDialog'
import { BOARD_SYMBOLS, TEXT_SIZES } from '../../board/elements'
import { ITEM_EXTENT, type NewItem } from '../../items/palette'
import { ItemPreview } from '../ItemPreview'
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

/** Overview of all notebooks: open, create, delete. */
function NotebookList() {
  const [list, setList] = useState<Notebook[] | null>(null)
  const open = useBoardStore((s) => s.open)
  const reload = () =>
    void listNotebooks()
      .then(setList)
      .catch(() => setList([]))
  useEffect(reload, [])

  async function create() {
    const now = Date.now()
    const notebook = newNotebook(`Notizen ${dateLabel(now)}`, now)
    await putNotebook(notebook)
    open(notebook)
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
                <button type="button" onClick={() => void remove(nb)} className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-700 hover:text-red-300" title="Heft löschen" aria-label={`Heft ${nb.title} löschen`}>
                  🗑
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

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
      <BoardToolbar onClose={() => void close()} status={status} showPages={showPages} onTogglePages={() => setShowPages(!showPages)} />
      <div className="flex min-h-0 flex-1">
        {showPages && <PageStrip />}
        <div className="min-w-0 flex-1">
          <BoardCanvas key={page.id} page={page} />
        </div>
      </div>
    </div>
  )
}

const TOOLS: { tool: BoardTool; label: string; title: string }[] = [
  { tool: 'pen', label: '✎ Stift', title: 'Stift – dünner bei weniger Druck (Apple Pencil)' },
  { tool: 'marker', label: '🖍 Marker', title: 'Textmarker – durchsichtig' },
  { tool: 'eraser', label: '⌫ Radierer', title: 'Radierer – löscht ganze Striche' },
  { tool: 'text', label: 'T Text', title: 'Text – auf die Seite tippen und schreiben; einen Text antippen, um ihn zu ändern' },
  { tool: 'symbol', label: '⚑ Symbole', title: 'Symbole – Spieler, Ball, Hütchen, Tore … durch Antippen setzen' },
  { tool: 'lasso', label: '◌ Lasso', title: 'Lasso – Striche, Texte und Symbole einkreisen, dann verschieben, kopieren, umfärben oder löschen' },
]

function BoardToolbar({ onClose, status, showPages, onTogglePages }: { onClose: () => void; status: 'saved' | 'saving' | 'error'; showPages: boolean; onTogglePages: () => void }) {
  const s = useBoardStore()
  const notebook = s.notebook!
  const page = notebook.pages[s.pageIndex]
  const marker = s.tool === 'marker'
  const color = marker ? s.markerColor : s.penColor
  const width = marker ? s.markerWidth : s.penWidth
  const [exporting, setExporting] = useState(false)
  const [choosingDrill, setChoosingDrill] = useState(false)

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
          <button type="button" className={buttonClass} disabled={page.strokes.length === 0} onClick={s.clearPage} title="Alle Striche dieser Seite löschen (Rückgängig möglich)">
            Seite leeren
          </button>
        </PopoverSection>
        <PopoverSection title="In eine Einheit einfügen">
          <AddToSession notebook={notebook} pageIndex={s.pageIndex} />
        </PopoverSection>
      </Popover>
      <button type="button" className={buttonClass} onClick={() => s.addPage()} title="Neue Seite nach dieser, mit demselben Hintergrund">
        + Seite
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
        aria-pressed={s.straighten}
        onClick={() => s.setSettings({ straighten: !s.straighten })}
        className={toggleButtonClass(s.straighten)}
        title="An: Stift am Ende des Strichs kurz stillhalten macht daraus eine saubere Form (Linie, Pfeil, Dreieck, Rechteck, Kreis)."
      >
        ◇ Formen
      </button>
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

/** Actions for the strokes chosen with the lasso. */
function SelectionActions() {
  const selection = useBoardStore((st) => st.selection)
  const page = useBoardStore((st) => st.notebook?.pages[st.pageIndex])
  const { duplicateMarks, eraseMarks, recolorMarks, resizeMarks, setSelection } = useBoardStore.getState()
  if (selection.length === 0) return <span className="text-sm text-slate-400">Striche, Texte oder Symbole einkreisen, um sie auszuwählen</span>
  const sizable = page?.elements.some((e) => selection.includes(e.id)) ?? false
  return (
    <div role="group" aria-label="Auswahl" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
      <span className="px-1 text-sm text-slate-300">{selection.length} ausgewählt</span>
      {BOARD_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          title={`Umfärben: ${c.name}`}
          aria-label={`Auswahl ${c.name} färben`}
          onClick={() => recolorMarks(selection, c.value)}
          className="h-6 w-6 rounded-full border-2 border-slate-600"
          style={{ backgroundColor: c.value }}
        />
      ))}
      {sizable && (
        <>
          <button type="button" className={buttonClass} onClick={() => resizeMarks(selection, 1 / 1.25)} title="Texte und Symbole der Auswahl kleiner" aria-label="Kleiner">
            A−
          </button>
          <button type="button" className={buttonClass} onClick={() => resizeMarks(selection, 1.25)} title="Texte und Symbole der Auswahl größer" aria-label="Größer">
            A+
          </button>
        </>
      )}
      <button type="button" className={buttonClass} onClick={() => duplicateMarks(selection)} title="Auswahl kopieren (die Kopie wird ausgewählt)">
        ⧉ Kopieren
      </button>
      <button type="button" className={buttonClass} onClick={() => eraseMarks(selection)} title="Auswahl löschen (Entf)">
        🗑 Löschen
      </button>
      <button type="button" className={buttonClass} onClick={() => setSelection([])}>
        Fertig
      </button>
    </div>
  )
}

/** Color, size and weight of new texts. */
function TextOptions() {
  const { textColor, textSize, textBold, setSettings } = useBoardStore()
  return (
    <>
      <div role="group" aria-label="Textfarbe" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {BOARD_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            title={c.name}
            aria-label={`Textfarbe ${c.name}`}
            aria-pressed={c.value === textColor}
            onClick={() => setSettings({ textColor: c.value })}
            className={`h-7 w-7 rounded-full border-2 ${c.value === textColor ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
            style={{ backgroundColor: c.value }}
          />
        ))}
      </div>
      <div role="group" aria-label="Textgröße" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {TEXT_SIZES.map((t) => (
          <button key={t.value} type="button" aria-pressed={t.value === textSize} onClick={() => setSettings({ textSize: t.value })} className={toggleButtonClass(t.value === textSize)}>
            {t.name}
          </button>
        ))}
        <button type="button" aria-pressed={textBold} onClick={() => setSettings({ textBold: !textBold })} className={toggleButtonClass(textBold)} title="Fett">
          <span className="font-bold">F</span>
        </button>
      </div>
    </>
  )
}

/** The symbol the next tap places. */
function SymbolOptions() {
  const symbol = useBoardStore((st) => st.symbol)
  const setSettings = useBoardStore((st) => st.setSettings)
  return (
    <div role="group" aria-label="Symbol" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
      {BOARD_SYMBOLS.map((sym) => (
        <button
          key={sym.key}
          type="button"
          title={sym.name}
          aria-label={sym.name}
          aria-pressed={sym.key === symbol}
          onClick={() => setSettings({ symbol: sym.key })}
          className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-md ${sym.key === symbol ? 'bg-emerald-600' : 'bg-emerald-900/60 hover:bg-emerald-800'}`}
        >
          <ItemPreview item={{ ...sym.item, size: symbolPreviewSize(sym.item) }} scale={1} />
        </button>
      ))}
    </div>
  )
}

/** Size factor that makes a symbol fit its 36 px button. */
function symbolPreviewSize(item: NewItem): number {
  return 26 / ITEM_EXTENT[item.type]
}

/** Adds the current page as a block to one of the latest training sessions. */
function AddToSession({ notebook, pageIndex }: { notebook: Notebook; pageIndex: number }) {
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null)
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => {
    void listSessions()
      .then((list) => setSessions(sortSessions(list).slice(0, 8)))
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

function BackgroundPicker({ current, onPick }: { current: BoardBackground; onPick: (bg: BoardBackground) => void }) {
  const isPitch = (fieldType: string, c: 'grass' | 'white') => current.kind === 'pitch' && current.fieldType === fieldType && current.color === c
  return (
    <>
      <PopoverSection title="Spielfeld auf Rasen">
        <div className="flex flex-wrap gap-1">
          {BOARD_FIELD_TYPES.map((f) => (
            <button key={f} type="button" aria-pressed={isPitch(f, 'grass')} onClick={() => onPick({ kind: 'pitch', fieldType: f, color: 'grass' })} className={toggleButtonClass(isPitch(f, 'grass'))}>
              {FIELD_TYPE_LABELS[f]}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Spielfeld weiß (zum Ausdrucken)">
        <div className="flex flex-wrap gap-1">
          {BOARD_FIELD_TYPES.map((f) => (
            <button key={f} type="button" aria-pressed={isPitch(f, 'white')} onClick={() => onPick({ kind: 'pitch', fieldType: f, color: 'white' })} className={toggleButtonClass(isPitch(f, 'white'))}>
              {FIELD_TYPE_LABELS[f]}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Papier">
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['grid', 'Kariert'],
              ['lined', 'Liniert'],
              ['blank', 'Leer'],
            ] as const
          ).map(([kind, label]) => (
            <button key={kind} type="button" aria-pressed={current.kind === kind} onClick={() => onPick({ kind })} className={toggleButtonClass(current.kind === kind)}>
              {label}
            </button>
          ))}
        </div>
      </PopoverSection>
    </>
  )
}

/** Page overview on the left: thumbnails; move, duplicate and delete the current page. */
function PageStrip() {
  const notebook = useBoardStore((s) => s.notebook)!
  const pageIndex = useBoardStore((s) => s.pageIndex)
  const { setPageIndex, movePage, deletePage } = useBoardStore.getState()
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
      <ol className="flex-1 space-y-2 overflow-y-auto p-2">
        {notebook.pages.map((p, i) => (
          <li key={p.id}>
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
            <div className="mt-0.5 text-center text-xs text-slate-400">{i + 1}</div>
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
