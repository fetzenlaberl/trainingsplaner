import { withDrillDurations, withPacedDurations } from '../animation/pace'
import { fromView, toView, type Orientation } from '../field/orientation'
import { DEFAULT_CAMERA, isDefaultCamera, normalizeCamera } from '../perspective/camera'
import type { PitchStyle } from '../field/pitchStyle'
import { emptyDrill } from '../model/serialize'
import { savedSections } from '../model/drillSections'
import type { Drill, Item, Line, PlayerShape, Point, Scene, Zone } from '../model/types'
import type { DrillContent, DrillState } from './drillStore'

/* Pure helpers of the drill store (re-exported by drillStore.ts where they were public before). */

/** Faintest own opacity of items and lines that can be set (stays visible). */
export const MIN_ALPHA = 0.1

export const HISTORY_LIMIT = 100
/** Offset (meters) of a copy relative to its original. */
export const COPY_OFFSET = 2
export const MIN_SCENE_DURATION_MS = 200
export const MAX_SCENE_DURATION_MS = 60_000

let idCounter = 0

export function createId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}

/** Number 1 belongs to the goalkeeper, so field players start at 2. */
export const FIRST_PLAYER_NUMBER = 2

/** Next free shirt number for players of the given color and shape (e.g. red triangles count separately). */
export function nextPlayerNumber(items: Item[], color: string, shape: PlayerShape = 'circle', type: Item['type'] = 'player'): number {
  let max = FIRST_PLAYER_NUMBER - 1
  for (const item of items) {
    if (item.type !== type || item.color !== color || item.shape !== shape) continue
    const n = Number.parseInt(item.label, 10)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return max + 1
}

/** Next free letter (A–Z) for players of the given color and shape; after Z it starts again. */
/**
 * First marker value of the list not yet on the pitch (any color); when all are used,
 * counting starts again from the beginning.
 */
export function nextMarkerValue(items: Item[], values: string[]): string {
  const used = items.filter((i) => i.type === 'marker' && values.includes(i.label)).map((i) => i.label)
  return values.find((v) => !used.includes(v)) ?? values[used.length % values.length]
}

export function nextPlayerLetter(items: Item[], color: string, shape: PlayerShape = 'circle', type: Item['type'] = 'player'): string {
  const used = new Set(
    items.filter((i) => i.type === type && i.color === color && i.shape === shape).map((i) => i.label),
  )
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code)
    if (!used.has(letter)) return letter
  }
  return 'A'
}

/** Anything that can be selected on the pitch. */
export type Element = Item | Line | Zone

export function isLine(element: Element): element is Line {
  return 'points' in element
}

export function isZone(element: Element): element is Zone {
  return 'width' in element
}

export function currentScene(state: Pick<DrillContent, 'scenes' | 'sceneIndex'>): Scene {
  return state.scenes[state.sceneIndex]
}

export function findElement(
  scene: Pick<Scene, 'items' | 'lines' | 'zones'>,
  id: string | null,
): Element | undefined {
  if (!id) return undefined
  return (
    scene.items.find((i) => i.id === id) ??
    scene.lines.find((l) => l.id === id) ??
    scene.zones.find((z) => z.id === id)
  )
}

/** Builds the drill (as saved to a file) from the current state. */
export function currentDrill(
  state: Pick<DrillState, 'title' | 'description' | 'category' | 'area' | 'info' | 'fieldType' | 'pitch' | 'scenes'> &
    Partial<Pick<DrillState, 'images' | 'changedAt' | 'hideFootnote' | 'stepTiming' | 'faceRun' | 'autoPose' | 'camera' | 'guides' | 'titleCard' | 'sections' | 'view3d'>>,
): Drill {
  const images = usedImages(state.images ?? {}, state.pitch, state.scenes)
  return {
    title: state.title,
    description: state.description,
    category: state.category,
    area: state.area,
    info: state.info,
    ...(savedSections(state.sections) ? { sections: savedSections(state.sections) } : {}),
    fieldType: state.fieldType,
    pitch: state.pitch,
    scenes: state.scenes,
    ...(images ? { images } : {}),
    ...(state.changedAt ? { changedAt: state.changedAt } : {}),
    ...(state.hideFootnote ? { hideFootnote: true } : {}),
    ...(state.stepTiming ? { stepTiming: true as const } : {}),
    ...(state.faceRun ? { faceRun: true as const } : {}),
    ...(state.autoPose ? { autoPose: true as const } : {}),
    // The usual flat view is not written, so older drills stay exactly as they were.
    ...(state.camera && !isDefaultCamera(state.camera) ? { camera: state.camera } : {}),
    ...(state.guides && state.guides.length > 0 ? { guides: state.guides } : {}),
    ...(state.titleCard ? { titleCard: state.titleCard } : {}),
    ...(state.view3d ? { p3: { view: state.view3d } } : {}),
  }
}

/** Only the pictures still shown somewhere (as item in any scene or as background); undefined if none. */
export function usedImages(
  images: Record<string, string>,
  pitch: PitchStyle,
  scenes: Scene[],
): Record<string, string> | undefined {
  const ids = new Set<string>()
  if (pitch.background) ids.add(pitch.background)
  if (pitch.surround?.crest) ids.add(pitch.surround.crest)
  if (pitch.turf?.picture) ids.add(pitch.turf.picture.image)
  for (const scene of scenes) for (const item of scene.items) if ((item.type === 'image' || item.type === 'crest') && item.label) ids.add(item.label)
  const used = Object.fromEntries(Object.entries(images).filter(([id]) => ids.has(id)))
  return Object.keys(used).length > 0 ? used : undefined
}

export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/**
 * Bubbles stay upright when the field is turned, so the tip of a dragged tail (relative to
 * the bubble) is turned with the field to keep pointing at the same spot, e.g. a player.
 */
export function turnTailTip(item: Item, to: Orientation): Item {
  if (!item.box?.tailTip) return item
  const tip = item.box.tailTip
  return { ...item, box: { ...item.box, tailTip: to === 'portrait' ? toView(tip, 'portrait') : fromView(tip, 'portrait') } }
}

export function contentOf(state: DrillContent): DrillContent {
  return { fieldType: state.fieldType, pitch: state.pitch, scenes: state.scenes, sceneIndex: state.sceneIndex, titleCard: state.titleCard }
}

/** History fields for a state change that should be undoable. */
export function recorded(state: DrillState, before: DrillContent = contentOf(state)) {
  return { past: [...state.past, before].slice(-HISTORY_LIMIT), future: [] as DrillContent[] }
}

/** Replaces the current scene with a changed copy. */
export function editScene(state: DrillState, change: (scene: Scene) => Partial<Scene>): Scene[] {
  return state.scenes.map((scene, i) => (i === state.sceneIndex ? { ...scene, ...change(scene) } : scene))
}

/** Applies the same change to every scene (e.g. a size, which should not jump between scenes). */
export function editAllScenes(state: DrillState, change: (scene: Scene) => Partial<Scene>): Scene[] {
  return state.scenes.map((scene) => ({ ...scene, ...change(scene) }))
}

/** An item move in the current scene: old and new position. */
export interface ItemMove {
  id: string
  from: Point
  to: Point
}

const SAME_PLACE = 0.001

/**
 * Carries item moves of scene `index` into the following scenes: an item moves along in every
 * later scene where it still stands at its old place, until the first scene where it was moved
 * on its own ("Mitziehen", like a magnetic board: what has not moved yet stays with you).
 */
export function followMoves(scenes: Scene[], index: number, moves: ItemMove[]): Scene[] {
  if (moves.length === 0) return scenes
  const result = scenes.slice()
  for (const move of moves) {
    for (let j = index + 1; j < result.length; j++) {
      const item = result[j].items.find((i) => i.id === move.id)
      if (!item || Math.abs(item.x - move.from.x) > SAME_PLACE || Math.abs(item.y - move.from.y) > SAME_PLACE) break
      result[j] = { ...result[j], items: updateItem(result[j].items, move.id, { x: move.to.x, y: move.to.y }) }
    }
  }
  return result
}

export function updateItem(items: Item[], id: string, change: Partial<Item>): Item[] {
  return items.map((item) => (item.id === id ? { ...item, ...change } : item))
}

export function updateLine(lines: Line[], id: string, update: (line: Line) => Line): Line[] {
  return lines.map((line) => (line.id === id ? update(line) : line))
}

export function shift(p: Point, dx: number, dy: number): Point {
  return { x: p.x + dx, y: p.y + dy }
}

/** State after undo/redo: keep the selection only if it still exists in the shown scene. */
/** Selection fields for a list of ids. */
export function selection(ids: string[]) {
  return { selectedIds: ids, selectedId: ids.length === 1 ? ids[0] : null }
}

export function restore(content: DrillContent, selectedIds: string[]) {
  const sceneIndex = Math.min(content.sceneIndex, content.scenes.length - 1)
  return {
    ...content,
    sceneIndex,
    ...selection(selectedIds.filter((id) => findElement(content.scenes[sceneIndex], id))),
  }
}

/** Offset copy of an element; players with a number get the next free one. */
export function copyOf(original: Element, items: Item[]): Element {
  // A copy is never fixed: it lands next to the original and should be movable right away.
  const element = { ...original }
  delete element.locked
  if (isZone(element)) {
    return { ...element, id: createId('zone'), x: element.x + COPY_OFFSET, y: element.y + COPY_OFFSET }
  }
  if (isLine(element)) {
    return { ...element, id: createId('line'), points: element.points.map((p) => shift(p, COPY_OFFSET, COPY_OFFSET)) }
  }
  const numbered = element.type === 'player' && /^\d+$/.test(element.label)
  return {
    ...element,
    id: createId('item'),
    x: element.x + COPY_OFFSET,
    y: element.y + COPY_OFFSET,
    label: numbered ? String(nextPlayerNumber(items, element.color, element.shape)) : element.label,
  }
}

export function stateFromDrill(loaded: Drill) {
  const drill = withDrillDurations(loaded)
  return {
    title: drill.title,
    description: drill.description,
    category: drill.category,
    area: drill.area,
    info: drill.info,
    sections: drill.sections ?? {},
    fieldType: drill.fieldType,
    pitch: drill.pitch,
    scenes: drill.scenes.length > 0 ? drill.scenes : emptyDrill().scenes,
    images: drill.images ?? {},
    changedAt: drill.changedAt,
    hideFootnote: drill.hideFootnote === true,
    stepTiming: drill.stepTiming === true,
    faceRun: drill.faceRun === true,
    autoPose: drill.autoPose === true,
    view3d: drill.p3?.view,
    camera: drill.camera ? normalizeCamera(drill.camera) : { ...DEFAULT_CAMERA },
    guides: drill.guides ?? [],
    titleCard: drill.titleCard ?? null,
    sceneIndex: 0,
    selectedId: null,
    selectedIds: [],
    past: [],
    future: [],
  }
}

/** Parts of the state that belong to the drill itself; changing one of them is a change of the drill. */
const DRILL_KEYS: (keyof DrillState)[] = ['title', 'description', 'sections', 'category', 'area', 'info', 'fieldType', 'pitch', 'scenes', 'images', 'hideFootnote', 'stepTiming', 'faceRun', 'autoPose', 'camera', 'guides', 'titleCard', 'view3d']

/** Today as YYYY-MM-DD (local time). */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/**
 * Every change of the drill also notes the day (`changedAt`), except loading a drill
 * (which brings its own day) – loading uses the plain `set`.
 */
export function withChangeDay(state: DrillState, change: Partial<DrillState>): Partial<DrillState> {
  if ('changedAt' in change) return change
  const changed = DRILL_KEYS.some((key) => key in change && change[key] !== state[key])
  const today = todayIso()
  return changed && state.changedAt !== today ? { ...change, changedAt: today } : change
}

/** Scenes with "Echtes Tempo" always have the length their movements need, whatever was edited. */
export function withPace(state: DrillState, change: Partial<DrillState>): Partial<DrillState> {
  if (!change.scenes && change.stepTiming === undefined) return change
  const scenes = change.scenes ?? state.scenes
  const timed = withPacedDurations(scenes, change.stepTiming ?? state.stepTiming)
  return timed === scenes ? change : { ...change, scenes: timed }
}

/** The store's `set` (which also notes the day of the change) and `get`, handed to the action slices. */
export type SetDrill = (partial: Partial<DrillState> | ((state: DrillState) => Partial<DrillState>)) => void
export type GetDrill = () => DrillState
