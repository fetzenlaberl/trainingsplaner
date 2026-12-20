import { getViewport, type FieldType, type Rect } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { PitchStyle } from '../field/pitchStyle'
import type { Drill, Scene } from '../model/types'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import { backgroundPitches, fitInPage, pageSize, type BoardBackground, type BoardPage, type BoardPitch, type PageOrientation } from './board'
import { PAPER_PX_PER_METER } from './elements'

// Where the pitch of a page lies (pitch and drill backgrounds) and how many page pixels make a
// meter there, so symbols get the right size on the field.

const cache = new Map<string, Drill | null>()
const CACHE_LIMIT = 30

/** The drill of a drill background (parsed once, then cached); null if the copy is broken. */
export function drillOfBackground(file: string): Drill | null {
  if (cache.has(file)) return cache.get(file) ?? null
  let drill: Drill | null
  try {
    drill = parseDrill(file)
  } catch {
    drill = null
  }
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
  cache.set(file, drill)
  return drill
}

export interface PageField {
  fieldType: FieldType
  pitch: PitchStyle
  viewport: Rect
  /** Pixels per meter and top-left corner of the visible field on the page */
  fit: { scale: number; x: number; y: number }
  /** How the field lies (a narrow cell gets an upright field) */
  orientation: PageOrientation
  /** The page area the field sits in */
  cell: Rect
  scene?: Scene
  images?: Record<string, string>
}

/** Areas of a page: one cell per pitch, plus header and notes box on a tactics sheet. */
export interface PageAreas {
  cells: Rect[]
  header?: Rect
  notes?: Rect
}

const MARGIN = 28
const GAP = 24

/** Where the pitches (and the notes of a tactics sheet) lie on a page. */
export function pageAreas(bg: BoardBackground, orientation: PageOrientation): PageAreas {
  const { width, height } = pageSize(orientation)
  const full: Rect = { x: 0, y: 0, width, height }
  if (bg.kind !== 'pitches') return { cells: [full] }
  const inner = { x: MARGIN, y: MARGIN, width: width - 2 * MARGIN, height: height - 2 * MARGIN }
  const halfW = (inner.width - GAP) / 2
  const halfH = (inner.height - GAP) / 2
  const col = (i: number) => inner.x + i * (halfW + GAP)
  const row = (i: number) => inner.y + i * (halfH + GAP)
  switch (bg.layout) {
    case 'sideBySide':
      return { cells: [0, 1].map((i) => ({ x: col(i), y: inner.y, width: halfW, height: inner.height })) }
    case 'stacked':
      return { cells: [0, 1].map((i) => ({ x: inner.x, y: row(i), width: inner.width, height: halfH })) }
    case 'four':
      return { cells: [0, 1, 2, 3].map((i) => ({ x: col(i % 2), y: row(Math.floor(i / 2)), width: halfW, height: halfH })) }
    case 'notes': {
      const headerH = 150
      const header = { x: inner.x, y: inner.y, width: inner.width, height: headerH }
      const top = inner.y + headerH + GAP
      const rest = inner.height - headerH - GAP
      if (orientation === 'portrait') {
        const notesH = Math.round((rest - GAP) * 0.45)
        return {
          header,
          notes: { x: inner.x, y: top, width: inner.width, height: notesH },
          cells: [{ x: inner.x, y: top + notesH + GAP, width: inner.width, height: rest - notesH - GAP }],
        }
      }
      const notesW = Math.round((inner.width - GAP) * 0.36)
      return {
        header,
        notes: { x: inner.x, y: top, width: notesW, height: rest },
        cells: [{ x: inner.x + notesW + GAP, y: top, width: inner.width - notesW - GAP, height: rest }],
      }
    }
  }
}

function fieldInCell(fieldType: FieldType, pitch: PitchStyle, cell: Rect, orientation: PageOrientation, margin: number) {
  const viewport = getViewport(fieldType, pitch.area, pitch.surround)
  const fit = fitInPage(viewRect(viewport, orientation), cell, margin)
  return { viewport, fit: { ...fit, x: fit.x + cell.x, y: fit.y + cell.y } }
}

function pitchStyle(p: BoardPitch, orientation: PageOrientation): PitchStyle {
  return { ...emptyDrill().pitch, color: p.color, grid: p.grid ?? 'none', orientation, ...(p.lineColor ? { lineColor: p.lineColor } : {}) }
}

/** All pitches drawn on a page (with the drill scene for drill backgrounds); empty on paper. */
export function pageFields(page: Pick<BoardPage, 'background' | 'orientation'>): PageField[] {
  const bg = page.background
  if (bg.kind === 'drill') {
    const drill = drillOfBackground(bg.file)
    if (!drill) return []
    const cell = pageAreas(bg, page.orientation).cells[0]
    // The page decides landscape or portrait, so the field fills it best.
    const pitch = { ...drill.pitch, orientation: page.orientation }
    const placed = fieldInCell(drill.fieldType, pitch, cell, page.orientation, 50)
    return [{ fieldType: drill.fieldType, pitch, ...placed, orientation: page.orientation, cell, scene: drill.scenes[0], images: drill.images }]
  }
  const pitches = backgroundPitches(bg)
  const { cells } = pageAreas(bg, page.orientation)
  return pitches.map((p, i) => {
    const cell = cells[i]
    // One pitch follows the page; in a cell of several the field lies along the longer side.
    const orientation: PageOrientation = bg.kind === 'pitch' ? page.orientation : cell.width >= cell.height ? 'landscape' : 'portrait'
    const pitch = pitchStyle(p, orientation)
    const placed = fieldInCell(p.fieldType, pitch, cell, orientation, bg.kind === 'pitch' ? 50 : 12)
    return { fieldType: p.fieldType, pitch, ...placed, orientation, cell }
  })
}

/** The (first) pitch drawn on a page; null on paper. */
export function pageField(page: Pick<BoardPage, 'background' | 'orientation'>): PageField | null {
  return pageFields(page)[0] ?? null
}

/** Page pixels per meter: the pitch scale on pitch and drill pages, a fixed scale on paper. */
export function pagePxPerMeter(page: Pick<BoardPage, 'background' | 'orientation'>): number {
  return pageField(page)?.fit.scale ?? PAPER_PX_PER_METER
}

/** Background with a copy of one scene of a drill (pictures included). */
export function drillBackground(drill: Drill, sceneIndex: number): BoardBackground {
  const scene = drill.scenes[Math.max(0, Math.min(sceneIndex, drill.scenes.length - 1))]
  const single: Drill = { ...drill, scenes: [scene] }
  const title = drill.scenes.length > 1 ? `${drill.title} · Szene ${sceneIndex + 1}` : drill.title
  return { kind: 'drill', title, file: serializeDrill(single) }
}
