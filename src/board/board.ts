// Zeichenbrett (drawing board): notebooks with pages, like a notes app. Each page has a
// background (a pitch, a drill scene, squared or lined paper, or blank), freehand strokes and
// texts/symbols (elements.ts) on top.
// Coordinates are page pixels of an A4 page (PAGE_LONG × PAGE_SHORT), independent of the screen.

import { FIELD_TYPES, type FieldType } from '../field/dimensions'
import { PITCH_COLORS } from '../field/pitchColors'
import { GRID_ORDER } from '../field/pitchGrid'
import type { GridType, PitchColor } from '../field/pitchStyle'
import { elementFromData, type BoardElement } from './elements'

export const PAGE_LONG = 1600
export const PAGE_SHORT = Math.round(PAGE_LONG / Math.SQRT2)

export type PageOrientation = 'landscape' | 'portrait'

/** One pitch of a page: any of the editor's fields and colors, optionally a grid and own line color */
export interface BoardPitch {
  fieldType: BoardFieldType
  color: PitchColor
  grid?: BoardGrid
  /** Color of the markings (#rrggbb; missing = usual color of the pitch) */
  lineColor?: string
}

/** Several pitches on one page: side by side, stacked, four, or a tactics sheet (header, notes, pitch). */
export type PitchLayout = 'sideBySide' | 'stacked' | 'four' | 'notes'
export const PITCH_LAYOUTS: { value: PitchLayout; label: string; fields: number }[] = [
  { value: 'sideBySide', label: '2 nebeneinander', fields: 2 },
  { value: 'stacked', label: '2 untereinander', fields: 2 },
  { value: 'four', label: '4 Felder', fields: 4 },
  { value: 'notes', label: 'Notizen + Feld', fields: 1 },
]
export const layoutFieldCount = (layout: PitchLayout): number => PITCH_LAYOUTS.find((l) => l.value === layout)!.fields

export type BoardBackground =
  /** One pitch filling the page */
  | ({ kind: 'pitch' } & BoardPitch)
  /** Several pitches (or notes and a pitch) on the page */
  | { kind: 'pitches'; layout: PitchLayout; fields: BoardPitch[] }
  /** A copy of one scene of a library drill: `file` is a one-scene drill file (serializeDrill) */
  | { kind: 'drill'; title: string; file: string }
  /** A picture (e.g. a page of a PDF) filling the page: JPEG/PNG data URL, file name for the user */
  | { kind: 'image'; name: string; src: string }
  | { kind: 'grid' }
  | { kind: 'lined' }
  | { kind: 'blank' }

/** Pitches offered as page backgrounds. */
/** Grids offered on board pitches (all of the editor's except the own grid). */
export type BoardGrid = Exclude<GridType, 'custom' | 'none'>
export const BOARD_GRIDS = GRID_ORDER.filter((g): g is BoardGrid => g !== 'custom' && g !== 'none')

/** Pitches offered on pages: all of the editor's field types. */
export type BoardFieldType = FieldType
export const BOARD_FIELD_TYPES: BoardFieldType[] = FIELD_TYPES

/** Line colors offered for board pitches (besides the pitch's usual color). */
export const BOARD_LINE_COLORS: { value: string; name: string }[] = [
  { value: '#111827', name: 'Schwarz' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#6b7280', name: 'Grau' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
]

export type StrokeTool = 'pen' | 'marker' | 'arrow'

/** Kinds of arrows (like the editor's lines): pass solid, run dashed, dribble wavy, line without a head */
export type ArrowStyle = 'pass' | 'run' | 'dribble' | 'line'
export const ARROW_STYLES: { value: ArrowStyle; label: string; title: string }[] = [
  { value: 'pass', label: 'Pass', title: 'Pass – durchgezogen mit Spitze' },
  { value: 'run', label: 'Laufweg', title: 'Laufweg – gestrichelt mit Spitze' },
  { value: 'dribble', label: 'Dribbling', title: 'Dribbling – Wellenlinie mit Spitze' },
  { value: 'line', label: 'Linie', title: 'Linie ohne Spitze' },
]

export interface Stroke {
  id: string
  tool: StrokeTool
  color: string
  /** Base width in page pixels (the pen gets thinner with less pressure) */
  width: number
  /** x, y, pressure (0–1) for every point, flat */
  points: number[]
  /** Only arrows (tool 'arrow'): kind of arrow */
  arrow?: ArrowStyle
}

export interface BoardPage {
  id: string
  orientation: PageOrientation
  background: BoardBackground
  strokes: Stroke[]
  /** Texts and symbols, drawn above the strokes */
  elements: BoardElement[]
  /** Small picture of the page for the overview (JPEG data URL), made when saving */
  thumbnail?: string
}

export interface Notebook {
  id: string
  title: string
  pages: BoardPage[]
  createdAt: number
  updatedAt: number
}

/** A page saved as an own template ("Meine Vorlagen"): background, drawings, texts and symbols. */
export interface PageTemplate {
  id: string
  name: string
  page: BoardPage
  createdAt: number
  updatedAt: number
}

export const MAX_PAGES = 200
/** Upper limit of a copied drill scene (its pictures included) */
const MAX_DRILL_FILE = 8_000_000
/** Upper limit of a picture background (data URL) */
export const MAX_PAGE_IMAGE = 6_000_000
export const PEN_WIDTHS = [2, 4, 7, 12]
export const MARKER_WIDTHS = [14, 24, 36]
export const ARROW_WIDTHS = [3, 5, 8]
export const BOARD_COLORS: { value: string; name: string }[] = [
  { value: '#111827', name: 'Schwarz' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
  { value: '#16a34a', name: 'Grün' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#f97316', name: 'Orange' },
  { value: '#a855f7', name: 'Lila' },
  { value: '#22d3ee', name: 'Cyan' },
  { value: '#ec4899', name: 'Pink' },
]

let counter = 0
export function boardId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${counter}`
}

export const DEFAULT_BACKGROUND: BoardBackground = { kind: 'pitch', fieldType: 'full', color: 'grass' }

export function newPage(background: BoardBackground = DEFAULT_BACKGROUND, orientation: PageOrientation = 'landscape'): BoardPage {
  return { id: boardId('page'), orientation, background, strokes: [], elements: [] }
}

export function newNotebook(title: string, now: number): Notebook {
  return { id: boardId('notebook'), title, pages: [newPage()], createdAt: now, updatedAt: now }
}

/** Width and height of a page in page pixels. */
export function pageSize(orientation: PageOrientation): { width: number; height: number } {
  return orientation === 'landscape' ? { width: PAGE_LONG, height: PAGE_SHORT } : { width: PAGE_SHORT, height: PAGE_LONG }
}

/** Width at a point: the pen follows the pressure (35–100 %), marker and arrow stay even. */
export function widthAt(stroke: Pick<Stroke, 'tool' | 'width'>, pressure: number): number {
  return stroke.tool !== 'pen' ? stroke.width : stroke.width * (0.35 + 0.65 * Math.min(1, Math.max(0, pressure)))
}

/** Adds a point unless it is (almost) on the last one; pressure 0.5 from mice counts as full. */
export function addPoint(points: number[], x: number, y: number, pressure: number, minStep = 0.8): number[] {
  const n = points.length
  if (n >= 3 && Math.hypot(x - points[n - 3], y - points[n - 2]) < minStep) return points
  const round = (v: number) => Math.round(v * 10) / 10
  return [...points, round(x), round(y), Math.round(Math.min(1, Math.max(0.05, pressure)) * 100) / 100]
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/** Whether the eraser (circle at x, y) touches the stroke. */
export function strokeHit(stroke: Stroke, x: number, y: number, radius: number): boolean {
  const p = stroke.points
  const reach = radius + stroke.width / 2
  if (p.length === 3) return Math.hypot(x - p[0], y - p[1]) <= reach
  for (let i = 3; i < p.length; i += 3) {
    if (distanceToSegment(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) <= reach) return true
  }
  return false
}

function insidePolygon(x: number, y: number, polygon: number[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 2; i < polygon.length; j = i, i += 2) {
    const xi = polygon[i]
    const yi = polygon[i + 1]
    const xj = polygon[j]
    const yj = polygon[j + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Strokes caught by a lasso (flat x, y polygon): at least 60 % of their points inside. */
export function strokesInLasso(strokes: Stroke[], lasso: number[]): string[] {
  if (lasso.length < 6) return []
  return strokes
    .filter((s) => {
      let inside = 0
      const count = s.points.length / 3
      for (let i = 0; i < s.points.length; i += 3) if (insidePolygon(s.points[i], s.points[i + 1], lasso)) inside++
      return inside / count >= 0.6
    })
    .map((s) => s.id)
}

/** Elements whose anchor point lies inside the lasso. */
export function elementsInLasso(elements: BoardElement[], lasso: number[]): string[] {
  if (lasso.length < 6) return []
  return elements.filter((e) => insidePolygon(e.x, e.y, lasso)).map((e) => e.id)
}

/** Box around strokes (including their width); null without strokes. */
export function strokesBounds(strokes: Stroke[]): { x: number; y: number; width: number; height: number } | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of strokes) {
    // Arrows reach a little further: their head and the dribble wave.
    const half = s.tool === 'arrow' ? Math.max(16, s.width * 4.5) * 0.5 + s.width : s.width / 2
    for (let i = 0; i < s.points.length; i += 3) {
      minX = Math.min(minX, s.points[i] - half)
      maxX = Math.max(maxX, s.points[i] + half)
      minY = Math.min(minY, s.points[i + 1] - half)
      maxY = Math.max(maxY, s.points[i + 1] + half)
    }
  }
  return minX === Infinity ? null : { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/** Where a pitch lies on the page (page pixels): the field fitted with a margin, centered. */
export function fitInPage(field: { width: number; height: number }, page: { width: number; height: number }, margin = 50): { scale: number; x: number; y: number } {
  const scale = Math.min((page.width - 2 * margin) / field.width, (page.height - 2 * margin) / field.height)
  return { scale, x: (page.width - field.width * scale) / 2, y: (page.height - field.height * scale) / 2 }
}

const COLOR = /^#[0-9a-fA-F]{6}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function pitchFromData(v: unknown): BoardPitch {
  const r = isRecord(v) ? v : {}
  const fieldType = BOARD_FIELD_TYPES.includes(r.fieldType as BoardFieldType) ? (r.fieldType as BoardFieldType) : 'full'
  const color = typeof r.color === 'string' && r.color in PITCH_COLORS ? (r.color as PitchColor) : 'grass'
  const grid = BOARD_GRIDS.includes(r.grid as BoardGrid) ? (r.grid as BoardGrid) : undefined
  const lineColor = typeof r.lineColor === 'string' && COLOR.test(r.lineColor) ? r.lineColor : undefined
  return { fieldType, color, ...(grid ? { grid } : {}), ...(lineColor ? { lineColor } : {}) }
}

/** The pitches of a background (none on paper and drill pages). */
export function backgroundPitches(bg: BoardBackground): BoardPitch[] {
  if (bg.kind === 'pitch') {
    const { kind: _kind, ...pitch } = bg
    void _kind
    return [pitch]
  }
  return bg.kind === 'pitches' ? bg.fields : []
}

/** A background with this layout ('single' = one pitch); keeps the pitches already chosen. */
export function withLayout(bg: BoardBackground, layout: PitchLayout | 'single'): BoardBackground {
  const current = backgroundPitches(bg)
  const first: BoardPitch = current[0] ?? { fieldType: 'full', color: 'grass' }
  if (layout === 'single') return { kind: 'pitch', ...first }
  const fields = Array.from({ length: layoutFieldCount(layout) }, (_, i) => current[i] ?? first)
  return { kind: 'pitches', layout, fields }
}

/** The background with pitch `index` changed. */
export function withPitch(bg: BoardBackground, index: number, pitch: BoardPitch): BoardBackground {
  if (bg.kind === 'pitches') return { ...bg, fields: bg.fields.map((f, i) => (i === index ? pitch : f)) }
  return { kind: 'pitch', ...pitch }
}

function backgroundFromData(v: unknown): BoardBackground {
  if (!isRecord(v)) return DEFAULT_BACKGROUND
  if (v.kind === 'grid' || v.kind === 'lined' || v.kind === 'blank') return { kind: v.kind }
  if (v.kind === 'pitch') return { kind: 'pitch', ...pitchFromData(v) }
  if (v.kind === 'pitches' && PITCH_LAYOUTS.some((l) => l.value === v.layout)) {
    const layout = v.layout as PitchLayout
    const given = Array.isArray(v.fields) ? v.fields.map(pitchFromData) : []
    const fields = Array.from({ length: layoutFieldCount(layout) }, (_, i) => given[i] ?? given[0] ?? pitchFromData({}))
    return { kind: 'pitches', layout, fields }
  }
  if (v.kind === 'drill' && typeof v.file === 'string' && v.file.length < MAX_DRILL_FILE) {
    return { kind: 'drill', title: typeof v.title === 'string' ? v.title.slice(0, 120) : '', file: v.file }
  }
  if (v.kind === 'image' && typeof v.src === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(v.src) && v.src.length < MAX_PAGE_IMAGE) {
    return { kind: 'image', name: typeof v.name === 'string' ? v.name.slice(0, 120) : '', src: v.src }
  }
  return DEFAULT_BACKGROUND
}

function strokeFromData(v: unknown): Stroke | null {
  if (!isRecord(v) || typeof v.id !== 'string' || !Array.isArray(v.points) || v.points.length < 3 || v.points.length % 3 !== 0) return null
  if (!v.points.every((n) => typeof n === 'number' && Number.isFinite(n))) return null
  if (typeof v.color !== 'string' || !COLOR.test(v.color)) return null
  if (typeof v.width !== 'number' || !(v.width > 0 && v.width <= 100)) return null
  const points = v.points as number[]
  if (v.tool === 'arrow') {
    if (points.length < 6) return null
    const arrow = ARROW_STYLES.some((a) => a.value === v.arrow) ? (v.arrow as ArrowStyle) : 'pass'
    return { id: v.id, tool: 'arrow', color: v.color, width: v.width, points, arrow }
  }
  return { id: v.id, tool: v.tool === 'marker' ? 'marker' : 'pen', color: v.color, width: v.width, points }
}

function pageFromData(v: unknown): BoardPage | null {
  if (!isRecord(v) || typeof v.id !== 'string' || !Array.isArray(v.strokes)) return null
  return {
    id: v.id,
    orientation: v.orientation === 'portrait' ? 'portrait' : 'landscape',
    background: backgroundFromData(v.background),
    strokes: v.strokes.map(strokeFromData).filter((s): s is Stroke => s !== null),
    elements: Array.isArray(v.elements) ? v.elements.map(elementFromData).filter((e): e is BoardElement => e !== null) : [],
    ...(typeof v.thumbnail === 'string' && v.thumbnail.startsWith('data:image/') ? { thumbnail: v.thumbnail } : {}),
  }
}

/** A template from a page (with its picture for the list). */
export function templateFromPage(page: BoardPage, name: string, now: number): PageTemplate {
  return { id: boardId('template'), name: name.trim().slice(0, 80) || 'Vorlage', page: { ...page, id: boardId('page') }, createdAt: now, updatedAt: now }
}

/** A new page from a template (new ids, so it can be used again and again). */
export function pageFromTemplate(template: PageTemplate): BoardPage {
  return copyPage(template.page)
}

/** A copy of a page with fresh ids (its thumbnail stays). */
function copyPage(page: BoardPage): BoardPage {
  return {
    ...page,
    id: boardId('page'),
    strokes: page.strokes.map((s) => ({ ...s, id: boardId('stroke') })),
    elements: page.elements.map((e) => ({ ...e, id: boardId('element') })),
  }
}

/** A copy of a whole notebook: new ids everywhere, title with "(Kopie)". */
export function copyNotebook(notebook: Notebook, now: number): Notebook {
  const title = `${notebook.title || 'Ohne Titel'} (Kopie)`.slice(0, 120)
  return { id: boardId('notebook'), title, pages: notebook.pages.map(copyPage), createdAt: now, updatedAt: now }
}

/** A new notebook made of ready backgrounds (e.g. the pages of a PDF); null without pages. */
export function notebookFromBackgrounds(title: string, list: { background: BoardBackground; orientation: PageOrientation }[], now: number): Notebook | null {
  if (list.length === 0) return null
  const pages = list.slice(0, MAX_PAGES).map((p) => newPage(p.background, p.orientation))
  return { id: boardId('notebook'), title: (title.trim() || 'Heft').slice(0, 120), pages, createdAt: now, updatedAt: now }
}

/** Validates a stored template; null if it is broken. */
export function pageTemplateFromData(v: unknown): PageTemplate | null {
  if (!isRecord(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null
  if (typeof v.createdAt !== 'number' || typeof v.updatedAt !== 'number') return null
  const page = pageFromData(v.page)
  if (!page) return null
  return { id: v.id, name: v.name.slice(0, 80), page, createdAt: v.createdAt, updatedAt: v.updatedAt }
}

/** Validates a stored notebook; null if it is broken (broken strokes are left out). */
export function notebookFromData(v: unknown): Notebook | null {
  if (!isRecord(v) || typeof v.id !== 'string' || typeof v.title !== 'string' || !Array.isArray(v.pages)) return null
  if (typeof v.createdAt !== 'number' || typeof v.updatedAt !== 'number') return null
  const pages = v.pages.map(pageFromData).filter((p): p is BoardPage => p !== null).slice(0, MAX_PAGES)
  if (pages.length === 0) return null
  return { id: v.id, title: v.title.slice(0, 120), pages, createdAt: v.createdAt, updatedAt: v.updatedAt }
}

/** A page referred to from elsewhere (e.g. a session block), with its notebook, position and title; null if gone. */
export function findBoardPage(
  notebooks: Notebook[],
  ref: { notebookId: string; pageId: string },
): { notebook: Notebook; index: number; page: BoardPage; title: string } | null {
  const notebook = notebooks.find((n) => n.id === ref.notebookId)
  const index = notebook ? notebook.pages.findIndex((p) => p.id === ref.pageId) : -1
  if (!notebook || index < 0) return null
  return { notebook, index, page: notebook.pages[index], title: boardPageTitle(notebook, index) }
}

export function boardPageTitle(notebook: Notebook, index: number): string {
  return `${notebook.title || 'Zeichenbrett'} · Seite ${index + 1}`
}

/** Newest change first. */
export function sortNotebooks(list: Notebook[]): Notebook[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt)
}
