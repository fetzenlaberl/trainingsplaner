import { create } from 'zustand'
import { boardId, MAX_PAGES, newPage, type BoardBackground, type BoardPage, type Notebook, type PageOrientation, type Stroke, type StrokeTool } from './board'

// State of the open notebook of the drawing board, with its own undo history (pages before a
// change). Saving happens outside (BoardView): every content change raises `revision`.

const HISTORY_LIMIT = 100
const SETTINGS_KEY = 'trainingsplaner.board'

export type BoardTool = StrokeTool | 'eraser'

interface Settings {
  tool: BoardTool
  penColor: string
  penWidth: number
  markerColor: string
  markerWidth: number
  /** Fingers draw too (off: only a pen or the mouse draws; fingers move and zoom) */
  fingerDraws: boolean
}

const DEFAULT_SETTINGS: Settings = { tool: 'pen', penColor: '#111827', penWidth: 4, markerColor: '#facc15', markerWidth: 24, fingerDraws: true }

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
  notebook: Notebook | null
  pageIndex: number
  past: BoardPage[][]
  future: BoardPage[][]
  /** Raised by every change of the notebook's content (for saving) */
  revision: number
  setSettings: (change: Partial<Settings>) => void
  open: (notebook: Notebook | null) => void
  setPageIndex: (index: number) => void
  setTitle: (title: string) => void
  addStroke: (stroke: Omit<Stroke, 'id'>) => void
  /** Removes strokes of the current page; `before` = pages before the eraser gesture (one undo step) */
  eraseStrokes: (ids: string[], before?: BoardPage[]) => void
  undo: () => void
  redo: () => void
  addPage: (background?: BoardBackground, orientation?: PageOrientation) => void
  duplicatePage: () => void
  deletePage: (index: number) => void
  movePage: (from: number, to: number) => void
  setBackground: (background: BoardBackground) => void
  setOrientation: (orientation: PageOrientation) => void
  clearPage: () => void
  /** Thumbnail of a page (not a change of the content, no undo step) */
  setThumbnail: (pageId: string, thumbnail: string) => void
}

export const useBoardStore = create<BoardState>((set, get) => {
  /** Applies a change to the pages as one undo step. */
  const change = (pages: (current: BoardPage[], index: number) => { pages: BoardPage[]; pageIndex?: number } | null, before?: BoardPage[]) => {
    const { notebook, pageIndex, past, revision } = get()
    if (!notebook) return
    const result = pages(notebook.pages, pageIndex)
    if (!result) return
    set({
      notebook: { ...notebook, pages: result.pages },
      pageIndex: Math.min(result.pageIndex ?? pageIndex, result.pages.length - 1),
      past: [...past, before ?? notebook.pages].slice(-HISTORY_LIMIT),
      future: [],
      revision: revision + 1,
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
    setSettings: (c) => {
      set(c)
      const { tool, penColor, penWidth, markerColor, markerWidth, fingerDraws } = get()
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ tool, penColor, penWidth, markerColor, markerWidth, fingerDraws }))
      } catch {
        // not saved; the settings still apply now
      }
    },
    open: (notebook) => set({ notebook, pageIndex: 0, past: [], future: [] }),
    setPageIndex: (index) => {
      const { notebook } = get()
      if (notebook) set({ pageIndex: Math.max(0, Math.min(index, notebook.pages.length - 1)) })
    },
    setTitle: (title) => {
      const { notebook, revision } = get()
      if (notebook) set({ notebook: { ...notebook, title }, revision: revision + 1 })
    },
    addStroke: (stroke) => change((pages, index) => editPage(index, (p) => ({ ...p, strokes: [...p.strokes, { ...stroke, id: boardId('stroke') }] }))(pages)),
    eraseStrokes: (ids, before) =>
      change((pages, index) => {
        if (ids.length === 0) return null
        return editPage(index, (p) => ({ ...p, strokes: p.strokes.filter((s) => !ids.includes(s.id)) }))(pages)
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
    duplicatePage: () =>
      change((pages, index) => {
        if (pages.length >= MAX_PAGES) return null
        const copy: BoardPage = { ...pages[index], id: boardId('page'), strokes: pages[index].strokes.map((s) => ({ ...s, id: boardId('stroke') })) }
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
    clearPage: () => change((pages, index) => (pages[index].strokes.length === 0 ? null : editPage(index, (p) => ({ ...p, strokes: [] }))(pages))),
    setThumbnail: (pageId, thumbnail) => {
      const { notebook } = get()
      if (!notebook) return
      const update = (pages: BoardPage[]) => pages.map((p) => (p.id === pageId ? { ...p, thumbnail } : p))
      set({ notebook: { ...notebook, pages: update(notebook.pages) } })
    },
  }
})
