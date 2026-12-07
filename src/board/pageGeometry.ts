import { getViewport, type FieldType, type Rect } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { PitchStyle } from '../field/pitchStyle'
import type { Drill, Scene } from '../model/types'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import { fitInPage, pageSize, type BoardBackground, type BoardPage } from './board'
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
  scene?: Scene
  images?: Record<string, string>
}

/** The pitch drawn on a page (with the drill scene for drill backgrounds); null on paper. */
export function pageField(page: Pick<BoardPage, 'background' | 'orientation'>): PageField | null {
  const bg = page.background
  const paper = pageSize(page.orientation)
  let fieldType: FieldType
  let pitch: PitchStyle
  let scene: Scene | undefined
  let images: Record<string, string> | undefined
  if (bg.kind === 'pitch') {
    fieldType = bg.fieldType
    pitch = { ...emptyDrill().pitch, color: bg.color, grid: bg.grid ?? 'none', orientation: page.orientation }
  } else if (bg.kind === 'drill') {
    const drill = drillOfBackground(bg.file)
    if (!drill) return null
    fieldType = drill.fieldType
    // The page decides landscape or portrait, so the field fills it best.
    pitch = { ...drill.pitch, orientation: page.orientation }
    scene = drill.scenes[0]
    images = drill.images
  } else {
    return null
  }
  const viewport = getViewport(fieldType, pitch.area)
  const fit = fitInPage(viewRect(viewport, page.orientation), paper)
  return { fieldType, pitch, viewport, fit, scene, images }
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
