import { create } from 'zustand'
import { boardId, MAX_PAGES, newPage, type ArrowStyle, type BoardBackground, type BoardPage, type Notebook, type PageOrientation, type Stroke, type StrokeTool } from './board'
import { resizeElement, type BoardElement, type BoardSymbolKey } from './elements'
import { isPlayerSymbol } from './lineup'

// State of the open notebook of the drawing board, with its own undo history (pages before a
// change). Saving happens outside (BoardView): every content change raises `revision`.

const HISTORY_LIMIT = 100
const SETTINGS_KEY = 'trainingsplaner.board'

/** 'move' drags symbols and texts directly (like magnets on a tactics board); elsewhere it moves the page */
export type BoardTool = StrokeTool | 'eraser' | 'lasso' | 'text' | 'symbol' | 'move'

interface Settings {
  tool: BoardTool
  penColor: string
  penWidth: number
  markerColor: string
  markerWidth: number
  arrowColor: string
  arrowWidth: number
  /** Kind of new arrows */
  arrowStyle: ArrowStyle
  /** New arrows are straight (otherwise they follow the hand, smoothed) */
  arrowStraight: boolean
  /** Fingers draw too (off: only a pen or the mouse draws; fingers move and zoom) */
  fingerDraws: boolean
  /** Fingers do nothing at all (a resting hand neither moves nor zooms the page); only pen and mouse work */
  fingerLock: boolean
  /** Holding the pen still at the end of a stroke straightens it into a shape */
  straighten: boolean
  /** Symbol placed by the symbol tool */
  symbol: BoardSymbolKey
  textColor: string
  textSize: number
  textBold: boolean
}

const DEFAULT_SETTINGS: Settings = { tool: 'pen', penColor: '#111827', penWidth: 4, markerColor: '#facc15', markerWidth: 24, arrowColor: '#111827', arrowWidth: 5, arrowStyle: 'pass', arrowStraight: false, fingerDraws: true, fingerLock: false, straighten: true, symbol: 'player-red', textColor: '#111827', textSize: 44, textBold: true }

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    const v = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    return { ...DEFAULT_SETTINGS, ...v }
  } catch {
    return DEFAULT_SETTINGS
  }
}

interface BoardState extends Settings {
  /** Page may be zoomed and moved on purpose (otherwise it stays fitted); not saved */
  freeView: boolean
  notebook: Notebook | null
  pageIndex: number
  past: BoardPage[][]
  future: BoardPage[][]
  /** Raised by every change of the notebook's content (for saving) */
  revision: number
  /** Strokes of the current page chosen with the lasso */
  selection: string[]
  setSelection: (ids: string[]) => void
  /** Strokes and elements ("marks") of the current page, by id */
  moveMarks: (ids: string[], dx: number, dy: number) => void
  recolorMarks: (ids: string[], color: string) => void
  /** Copies the marks a little offset and selects the copies */
  duplicateMarks: (ids: string[]) => void
  /** Texts and symbols bigger (factor > 1) or smaller */
  resizeMarks: (ids: string[], factor: number) => void
  addElement: (element: BoardElement) => void
  /** Changes the text of a text element; an empty text removes it */
  setText: (id: string, text: string) => void
  setSettings: (change: Partial<Settings>) => void
  open: (notebook: Notebook | null) => void
  setPageIndex: (index: number) => void
  setTitle: (title: string) => void
  addStroke: (stroke: Omit<Stroke, 'id'>) => void
  /** Removes strokes and elements of the current page; `before` = pages before the eraser gesture (one undo step) */
  eraseMarks: (ids: string[], before?: BoardPage[]) => void
  undo: () => void
  redo: () => void
  addPage: (background?: BoardBackground, orientation?: PageOrientation) => void
  /** A ready page (e.g. from a template) after the current one */
  insertPage: (page: BoardPage) => void
  /** New pages after the current one (one undo step); the first of them is shown */
  addPages: (pages: { background: BoardBackground; orientation: PageOrientation }[]) => void
  duplicatePage: () => void
  deletePage: (index: number) => void
  movePage: (from: number, to: number) => void
  setBackground: (background: BoardBackground) => void
  setOrientation: (orientation: PageOrientation) => void
  /** Removes everything drawn on the page; with keepSymbols the symbols (e.g. a line-up) stay */
  clearPage: (keepSymbols?: boolean) => void
  /** Puts a line-up on the page (one undo step); replacePlayers removes the players already there */
  placeLineup: (elements: BoardElement[], replacePlayers: boolean) => void
  /** Thumbnail of a page (not a change of the content, no undo step) */
  setThumbnail: (pageId: string, thumbnail: string) => void
}

export const useBoardStore = create<BoardState>((set, get) => {
  /** Applies a change to the pages as one undo step. */
  const change = (pages: (current: BoardPage[], index: number) => { pages: BoardPage[]; pageIndex?: number; selection?: string[] } | null, before?: BoardPage[]) => {
    const { notebook, pageIndex, past, revision } = get()
    if (!notebook) return
    const result = pages(notebook.pages, pageIndex)
    if (!result) return
    const pageChanged = result.pageIndex !== undefined && result.pageIndex !== pageIndex
    set({
      notebook: { ...notebook, pages: result.pages },
      pageIndex: Math.min(result.pageIndex ?? pageIndex, result.pages.length - 1),
      past: [...past, before ?? notebook.pages].slice(-HISTORY_LIMIT),
      future: [],
      revision: revision + 1,
      ...(result.selection ? { selection: result.selection } : pageChanged ? { selection: [] } : {}),
    })
  }
  const editPage = (index: number, edit: (page: BoardPage) => BoardPage) => (pages: BoardPage[]) =>
    ({ pages: pages.map((p, i) => (i === index ? edit(p) : p)) })

  return {
    ...loadSettings(),
    notebook: null,
    pageIndex: 0,
    past: [],
    future: [],
    revision: 0,
    freeView: false,
    selection: [],
    setSettings: (c) => {
      set(c.tool && c.tool !== 'lasso' ? { ...c, selection: [] } : c)
      const { tool, penColor, penWidth, markerColor, markerWidth, arrowColor, arrowWidth, arrowStyle, arrowStraight, fingerDraws, fingerLock, straighten, symbol, textColor, textSize, textBold } = get()
      try {
        localStorage.setItem(
          SETTINGS_KEY,
          JSON.stringify({ tool, penColor, penWidth, markerColor, markerWidth, arrowColor, arrowWidth, arrowStyle, arrowStraight, fingerDraws, fingerLock, straighten, symbol, textColor, textSize, textBold }),
        )
      } catch {
        // not saved; the settings still apply now
      }
    },
    open: (notebook) => set({ notebook, pageIndex: 0, past: [], future: [], selection: [] }),
    setSelection: (selection) => set({ selection }),
    moveMarks: (ids, dx, dy) =>
      change((pages, index) => {
        if (ids.length === 0 || (dx === 0 && dy === 0)) return null
        const r = (v: number) => Math.round(v * 10) / 10
        return editPage(index, (p) => ({
          ...p,
          strokes: p.strokes.map((s) => (ids.includes(s.id) ? { ...s, points: s.points.map((v, i) => (i % 3 === 0 ? r(v + dx) : i % 3 === 1 ? r(v + dy) : v)) } : s)),
          elements: p.elements.map((e) => (ids.includes(e.id) ? { ...e, x: r(e.x + dx), y: r(e.y + dy) } : e)),
        }))(pages)
      }),
    recolorMarks: (ids, color) =>
      change((pages, index) =>
        ids.length === 0
          ? null
          : editPage(index, (p) => ({
              ...p,
              strokes: p.strokes.map((s) => (ids.includes(s.id) ? { ...s, color } : s)),
              elements: p.elements.map((e) => (ids.includes(e.id) ? { ...e, color } : e)),
            }))(pages),
      ),
    duplicateMarks: (ids) =>
      change((pages, index) => {
        const page = pages[index]
        const strokes = page.strokes
          .filter((s) => ids.includes(s.id))
          .map((s) => ({ ...s, id: boardId('stroke'), points: s.points.map((v, i) => (i % 3 === 2 ? v : v + 30)) }))
        const elements = page.elements.filter((e) => ids.includes(e.id)).map((e) => ({ ...e, id: boardId('element'), x: e.x + 30, y: e.y + 30 }))
        if (strokes.length + elements.length === 0) return null
        return {
          ...editPage(index, (p) => ({ ...p, strokes: [...p.strokes, ...strokes], elements: [...p.elements, ...elements] }))(pages),
          selection: [...strokes, ...elements].map((c) => c.id),
        }
      }),
    resizeMarks: (ids, factor) =>
      change((pages, index) =>
        pages[index].elements.some((e) => ids.includes(e.id))
          ? editPage(index, (p) => ({ ...p, elements: p.elements.map((e) => (ids.includes(e.id) ? resizeElement(e, factor) : e)) }))(pages)
          : null,
      ),
    addElement: (element) => change((pages, index) => editPage(index, (p) => ({ ...p, elements: [...p.elements, element] }))(pages)),
    setText: (id, text) =>
      change((pages, index) => {
        const current = pages[index].elements.find((e) => e.id === id)
        if (!current || current.kind !== 'text' || current.text === text) return null
        const trimmed = text.trim()
        return editPage(index, (p) => ({
          ...p,
          elements: trimmed === '' ? p.elements.filter((e) => e.id !== id) : p.elements.map((e) => (e.id === id ? { ...e, text } : e)),
        }))(pages)
      }),
    setPageIndex: (index) => {
      const { notebook } = get()
      if (notebook) set({ pageIndex: Math.max(0, Math.min(index, notebook.pages.length - 1)), selection: [] })
    },
    setTitle: (title) => {
      const { notebook, revision } = get()
      if (notebook) set({ notebook: { ...notebook, title }, revision: revision + 1 })
    },
    addStroke: (stroke) => change((pages, index) => editPage(index, (p) => ({ ...p, strokes: [...p.strokes, { ...stroke, id: boardId('stroke') }] }))(pages)),
    eraseMarks: (ids, before) =>
      change((pages, index) => {
        if (ids.length === 0) return null
        const selection = get().selection.filter((id) => !ids.includes(id))
        return { ...editPage(index, (p) => ({ ...p, strokes: p.strokes.filter((s) => !ids.includes(s.id)), elements: p.elements.filter((e) => !ids.includes(e.id)) }))(pages), selection }
      }, before),
    undo: () => {
      const { notebook, past, future, revision, pageIndex } = get()
      if (!notebook || past.length === 0) return
      const pages = past[past.length - 1]
      set({
        notebook: { ...notebook, pages },
        past: past.slice(0, -1),
        future: [notebook.pages, ...future],
        pageIndex: Math.min(pageIndex, pages.length - 1),
        revision: revision + 1,
        selection: [],
      })
    },
    redo: () => {
      const { notebook, past, future, revision, pageIndex } = get()
      if (!notebook || future.length === 0) return
      const pages = future[0]
      set({
        notebook: { ...notebook, pages },
        past: [...past, notebook.pages],
        future: future.slice(1),
        pageIndex: Math.min(pageIndex, pages.length - 1),
        revision: revision + 1,
        selection: [],
      })
    },
    addPage: (background, orientation) =>
      change((pages, index) => {
        if (pages.length >= MAX_PAGES) return null
        const current = pages[index]
        // A new page looks like the current one unless told otherwise.
        const page = newPage(background ?? current.background, orientation ?? current.orientation)
        return { pages: [...pages.slice(0, index + 1), page, ...pages.slice(index + 1)], pageIndex: index + 1 }
      }),
    insertPage: (page) =>
      change((pages, index) => {
        if (pages.length >= MAX_PAGES) return null
        return { pages: [...pages.slice(0, index + 1), page, ...pages.slice(index + 1)], pageIndex: index + 1 }
      }),
    addPages: (list) =>
      change((pages, index) => {
        const room = Math.max(0, MAX_PAGES - pages.length)
        if (list.length === 0 || room === 0) return null
        const added = list.slice(0, room).map((p) => newPage(p.background, p.orientation))
        return { pages: [...pages.slice(0, index + 1), ...added, ...pages.slice(index + 1)], pageIndex: index + 1 }
      }),
    duplicatePage: () =>
      change((pages, index) => {
        if (pages.length >= MAX_PAGES) return null
        const copy: BoardPage = {
          ...pages[index],
          id: boardId('page'),
          strokes: pages[index].strokes.map((s) => ({ ...s, id: boardId('stroke') })),
          elements: pages[index].elements.map((e) => ({ ...e, id: boardId('element') })),
        }
        return { pages: [...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)], pageIndex: index + 1 }
      }),
    deletePage: (target) =>
      change((pages, index) => {
        if (pages.length <= 1) return null
        return { pages: pages.filter((_, i) => i !== target), pageIndex: target < index || index === pages.length - 1 ? index - 1 : index }
      }),
    movePage: (from, to) =>
      change((pages) => {
        if (to < 0 || to >= pages.length || from === to) return null
        const next = [...pages]
        const [page] = next.splice(from, 1)
        next.splice(to, 0, page)
        return { pages: next, pageIndex: to }
      }),
    setBackground: (background) => change((pages, index) => editPage(index, (p) => ({ ...p, background }))(pages)),
    setOrientation: (orientation) =>
      change((pages, index) => (pages[index].orientation === orientation ? null : editPage(index, (p) => ({ ...p, orientation }))(pages))),
    clearPage: (keepSymbols = false) =>
      change((pages, index) => {
        const page = pages[index]
        const elements = keepSymbols ? page.elements.filter((e) => e.kind === 'symbol') : []
        if (page.strokes.length === 0 && elements.length === page.elements.length) return null
        return { ...editPage(index, (p) => ({ ...p, strokes: [], elements }))(pages), selection: [] }
      }),
    placeLineup: (elements, replacePlayers) =>
      change((pages, index) =>
        elements.length === 0
          ? null
          : editPage(index, (p) => ({ ...p, elements: [...(replacePlayers ? p.elements.filter((e) => !isPlayerSymbol(e)) : p.elements), ...elements] }))(pages),
      ),
    setThumbnail: (pageId, thumbnail) => {
      const { notebook } = get()
      if (!notebook) return
      const update = (pages: BoardPage[]) => pages.map((p) => (p.id === pageId ? { ...p, thumbnail } : p))
      set({ notebook: { ...notebook, pages: update(notebook.pages) } })
    },
  }
})
