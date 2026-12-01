import { changeTextBoxStyle, type TextBoxStyle } from '../items/textBoxStyle'
import { rememberStyle } from '../items/rememberedStyle'
import { create } from 'zustand'
import { nextSceneFrom } from '../animation/scenes'
import { MAX_AREA, MIN_AREA, type FieldArea, type FieldType } from '../field/dimensions'
import { fromView, toView, type Orientation } from '../field/orientation'
import { defaultPattern, type LinePattern, type LineWeight } from '../lines/styles'
import { MAX_CAPTION_LENGTH } from '../animation/caption'
import { hasBallHeight } from '../lines/ballHeight'
import { DEFAULT_CAMERA, isDefaultCamera, normalizeCamera } from '../perspective/camera'
import { clampStep, nextStep, renumberSteps, sameStep } from '../lines/steps'
import type { CustomGrid, GridType, PitchColor, PitchStyle } from '../field/pitchStyle'
import {
  clampItemSize,
  COLORABLE_TYPES,
  DEFAULT_PLAYER_SIZE,
  KIT_TYPES,
  MARKER_LETTERS,
  MARKER_NUMBERS,
  NEXT_LETTER_LABEL,
  NEXT_NUMBER_LABEL,
  type NewItem,
} from '../items/palette'
import {
  clampFillOpacity,
  clampZoneSize,
  DEFAULT_ZONE_COLOR,
  DEFAULT_ZONE_FILL_OPACITY,
  type ZoneTemplate,
} from '../items/zones'
import type { DrillInfo } from '../model/drillInfo'
import { emptyDrill } from '../model/serialize'
import { applyDesign as applyDesignToDrill, setPlayerNames, type Design } from '../design/design'
import type { Camera, Category, Drill, DrillArea, FigurePose, GoalView, Item, PoleLean, SymbolStyle, Line, LineEnd, LineType, Kit, BallHeight, PlayerShape, Point, Scene, Zone } from '../model/types'

/** The undoable part of a drill, plus the scene that was shown (undo jumps back to it). */
/** Faintest own opacity of items and lines that can be set (stays visible). */
export const MIN_ALPHA = 0.1

export interface DrillContent {
  fieldType: FieldType
  pitch: PitchStyle
  scenes: Scene[]
  sceneIndex: number
}

export const HISTORY_LIMIT = 100
/** Offset (meters) of a copy relative to its original. */
export const COPY_OFFSET = 2
export const MIN_SCENE_DURATION_MS = 200
export const MAX_SCENE_DURATION_MS = 60_000

export interface DrillState extends DrillContent {
  /** Camera (3D view, tilt, turn): saved with the drill, but not part of the undo history */
  camera: Camera
  title: string
  description: string
  category: Category | null
  area: DrillArea
  info: DrillInfo
  /** Imported pictures (id → data URL); unused ones are left out when saving */
  images: Record<string, string>
  /** Day of the last change (YYYY-MM-DD); set by every change of the drill, not by loading */
  changedAt: string | undefined
  /** No footnote on this drill's graphics */
  hideFootnote: boolean
  /** The single selected element, or null when nothing or several elements are selected */
  selectedId: string | null
  /** All selected elements (rectangle, Shift/Ctrl + click, "Mehrfach") */
  selectedIds: string[]
  past: DrillContent[]
  future: DrillContent[]

  // Title, description and category are not part of undo (every keystroke would be a step).
  setTitle: (title: string) => void
  setDescription: (description: string) => void
  setCategory: (category: Category | null) => void
  setInfo: (change: Partial<DrillInfo>) => void
  setArea: (area: DrillArea) => void
  setFieldType: (fieldType: FieldType) => void
  setPitchColor: (color: PitchColor) => void
  setGrid: (grid: GridType) => void
  /** Own size of the empty field (null = as big as the big pitch) */
  setFieldArea: (area: FieldArea | null) => void
  /** Replaces items, lines and zones of the current scene (one undo step) */
  replaceSceneContent: (content: Pick<Scene, 'items' | 'lines' | 'zones'>) => void
  /**
   * Replaces the current scene and puts its shared set-up elements (e.g. the drawn-in field)
   * into every other scene that has them too, so nothing changes size between scenes. One undo step.
   */
  replaceSceneContentShared: (
    content: Pick<Scene, 'items' | 'lines' | 'zones'>,
    shared: (element: Item | Line | Zone) => boolean,
  ) => void
  /** Shows the own grid with these column and row sizes (meters), as one undo step. */
  setCustomGrid: (grid: CustomGrid) => void
  /** Stores an imported picture (data URL) and returns its id; not part of the undo history. */
  addImage: (src: string) => string
  /** Background picture (id, or undefined to remove) and its opacity, as one undo step. */
  setPitchBackground: (change: { background?: string; backgroundOpacity?: number }) => void
  /** Thickness, color and corners of the pitch markings, as one undo step. */
  /** Lines, mowing and lighting of the pitch (undefined = default), as one undo step. */
  setPitchLines: (
    change: Partial<
      Pick<PitchStyle, 'lineWidth' | 'lineColor' | 'roundedCorners' | 'retreatLines' | 'showNotes' | 'mowing' | 'lighting' | 'lightSource' | 'lightKind' | 'gradient' | 'gridLabelStyle'>
    >,
  ) => void
  setOrientation: (orientation: Orientation) => void
  /** Puts a design's look onto the whole drill (all scenes, one undo step). */
  /** Changes name tags (by player id) and puts a design onto the drill (one undo step). */
  applyDesign: (design: Design | null, names?: Record<string, string>) => void
  select: (id: string | null) => void
  selectMany: (ids: string[]) => void
  /** Adds the element to the selection or removes it again. */
  toggleSelect: (id: string) => void
  /** Moves several elements together (one undo step). */
  moveElements: (ids: string[], dx: number, dy: number) => void
  deleteElements: (ids: string[]) => void
  /** Offset copies of several elements, which become the new selection; returns their ids. */
  insertCopies: (elements: Element[]) => string[]
  /** Changes the size of several items by a step (one undo step). */
  resizeItems: (ids: string[], step: number) => void
  /** Colors several items whose color can be chosen (one undo step). */
  setItemsColor: (ids: string[], color: string) => void
  /** Shorts or socks color of players and figures (null = usual look), in every scene, as one undo step. */
  setItemsKit: (ids: string[], part: keyof Kit, color: string | null) => void
  /** Color of items, lines and zone borders at once (current scene, one undo step). */
  setElementsColor: (ids: string[], color: string) => void
  /** Fixes or frees items, lines and zones (in every scene, since they keep their id), as one undo step. */
  setLocked: (ids: string[], locked: boolean) => void
  /**
   * Brings elements to the front or sends them to the back among their kind (zones always lie
   * under lines, lines under items), in every scene, as one undo step.
   */
  reorder: (ids: string[], where: 'front' | 'back') => void
  /**
   * Own opacity (0.1–1) of items and lines, in every scene, without an undo step (for a
   * slider: take a snapshot() before and call pushHistory when done).
   */
  setAlphaLive: (ids: string[], alpha: number) => void

  selectScene: (index: number) => void
  /** Adds the follow-up scene after the current one (lines applied) and shows it. */
  addScene: () => void
  deleteScene: () => void
  setSceneDuration: (durationMs: number) => void
  /** Caption of the current scene while typing (no undo step of its own: snapshot() before, pushHistory after). */
  setSceneCaptionLive: (caption: string) => void

  // The following act on the current scene.
  /** Adds an item at the given position (meters) and returns its id. */
  addItem: (item: NewItem, x: number, y: number) => string
  /** Adds several items at once (e.g. a line-up) as one undo step; returns their ids. */
  /** Adds items in one undo step; items with the ids in `replaceIds` are removed first. */
  addItems: (entries: { item: NewItem; x: number; y: number }[], replaceIds?: string[]) => string[]
  moveItem: (id: string, x: number, y: number) => void
  /**
   * Puts several items on new places and turns them (one undo step). With newScene the
   * moves happen in a new scene after the current one, so playback shows the change.
   */
  placeItems: (moves: { id: string; x: number; y: number; rotation: number }[], newScene: boolean) => void
  rotateItem: (id: string, rotation: number) => void
  setItemSize: (id: string, size: number) => void
  setItemShape: (id: string, shape: PlayerShape) => void
  setItemColor: (id: string, color: string) => void
  /** Look of a text box or speech bubble, in every scene. */
  setTextBoxStyle: (id: string, change: Partial<TextBoxStyle>) => void
  /** Same without an undo step (while dragging a handle; the caller pushes the history). */
  setTextBoxStyleLive: (id: string, change: Partial<TextBoxStyle>) => void
  setItemHighlight: (id: string, highlight: boolean) => void
  /** Pose of a player figure. */
  setItemPose: (id: string, pose: FigurePose) => void
  /** Lean of a pole on a disc. */
  setItemLean: (id: string, lean: PoleLean) => void
  /** From where the full-size goal is seen. */
  setGoalView: (id: string, view: GoalView) => void
  /** Player symbol with border (null), without border or as outline; remembered for the next player of that kind. */
  setSymbolStyle: (id: string, symbol: SymbolStyle | null) => void
  /** Shows or hides the facing arrow of a player. */
  setItemFacing: (id: string, facing: boolean) => void
  /** Gives every item of the current scene the same size. */
  setAllItemSizes: (size: number) => void
  /** Adds a straight line (meters) and returns its id. */
  addLine: (
    type: LineType,
    start: Point,
    end: Point,
    color: string,
    style?: { pattern?: LinePattern; weight?: LineWeight; numbered?: boolean; sameStep?: boolean; head?: LineEnd; tail?: LineEnd; height?: BallHeight },
  ) => string
  /** Adds a freehand stroke (already simplified points, meters) and returns its id. */
  addStrokeLine: (
    type: LineType,
    points: Point[],
    color: string,
    style?: { pattern?: LinePattern; weight?: LineWeight; numbered?: boolean; sameStep?: boolean; head?: LineEnd; tail?: LineEnd; height?: BallHeight },
  ) => string
  /** Sets the action step number of a line (null = none). */
  setLineStep: (id: string, step: number | null) => void
  /** Closes gaps in the step numbers of the current scene. */
  renumberLineSteps: () => void
  /** Pattern, weight and ends of a line (head/tail undefined = usual end of the line type). */
  setLineStyle: (id: string, style: { pattern?: LinePattern; weight?: LineWeight; head?: LineEnd; tail?: LineEnd }) => void
  /** Ball flight height of pass and shot lines (others stay as they are), as one undo step. */
  setLinesHeight: (ids: string[], height: BallHeight) => void
  moveLine: (id: string, dx: number, dy: number) => void
  /** Removes a bend (not the start or end point). */
  removeLinePoint: (id: string, index: number) => void
  /** Removes all bends: only start and end remain. */
  clearLineBends: (id: string) => void
  setLineSmooth: (id: string, smooth: boolean) => void
  /** Adds a zone from a template, centered at the given position (meters), and returns its id. */
  addZone: (
    template: Pick<ZoneTemplate, 'shape' | 'goals' | 'width' | 'height' | 'corners'>,
    x: number,
    y: number,
  ) => string
  /** Changes a zone (position, size, rotation, color, outline) as one undo step. */
  updateZone: (id: string, change: Partial<Omit<Zone, 'id'>>) => void
  /** Inserts an offset copy of an item, line or zone, selects it and returns its id. */
  insertCopy: (element: Element) => string
  deleteElement: (id: string) => void

  // Live edits (while dragging or typing) do not create history entries on their own.
  // Take a snapshot() before and call pushHistory(snapshot) when the edit is finished.
  setItemRotation: (id: string, rotation: number) => void
  setItemLabel: (id: string, label: string) => void
  setItemName: (id: string, name: string) => void
  /** Live change of a zone (label typing, opacity slider). */
  setZoneLive: (id: string, change: Partial<Omit<Zone, 'id'>>) => void
  /** Notes below the pitch while typing (one undo step via snapshot/pushHistory) */
  setPitchNotesLive: (notes: string) => void
  setLinePoint: (id: string, index: number, point: Point) => void
  /** Inserts a bend before waypoint `index` (live edit). */
  insertLinePoint: (id: string, index: number, point: Point) => void
  snapshot: () => DrillContent
  pushHistory: (before: DrillContent) => void

  undo: () => void
  redo: () => void
  loadDrill: (drill: Drill) => void
  newDrill: () => void
  setHideFootnote: (hide: boolean) => void
  /**
   * Changes the camera (3D on/off, tilt, turn): the own camera of the current scene if it has one,
   * otherwise the base camera of the drill. Marks the drill as changed, no undo step.
   */
  setCamera: (change: Partial<Camera>) => void
  /** Gives the current scene its own camera (starting from what it shows now) or lets it follow the base camera again; one undo step. */
  setSceneOwnCamera: (own: boolean) => void
}

let idCounter = 0

function createId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}

/** Number 1 belongs to the goalkeeper, so field players start at 2. */
export const FIRST_PLAYER_NUMBER = 2

/** Next free shirt number for players of the given color and shape (e.g. red triangles count separately). */
export function nextPlayerNumber(items: Item[], color: string, shape: PlayerShape = 'circle'): number {
  let max = FIRST_PLAYER_NUMBER - 1
  for (const item of items) {
    if (item.type !== 'player' || item.color !== color || item.shape !== shape) continue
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

export function nextPlayerLetter(items: Item[], color: string, shape: PlayerShape = 'circle'): string {
  const used = new Set(
    items.filter((i) => i.type === 'player' && i.color === color && i.shape === shape).map((i) => i.label),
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

export const selectItems = (state: DrillState) => currentScene(state).items
export const selectLines = (state: DrillState) => currentScene(state).lines
export const selectZones = (state: DrillState) => currentScene(state).zones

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
    Partial<Pick<DrillState, 'images' | 'changedAt' | 'hideFootnote' | 'camera'>>,
): Drill {
  const images = usedImages(state.images ?? {}, state.pitch, state.scenes)
  return {
    title: state.title,
    description: state.description,
    category: state.category,
    area: state.area,
    info: state.info,
    fieldType: state.fieldType,
    pitch: state.pitch,
    scenes: state.scenes,
    ...(images ? { images } : {}),
    ...(state.changedAt ? { changedAt: state.changedAt } : {}),
    ...(state.hideFootnote ? { hideFootnote: true } : {}),
    // The usual flat view is not written, so older drills stay exactly as they were.
    ...(state.camera && !isDefaultCamera(state.camera) ? { camera: state.camera } : {}),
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
function turnTailTip(item: Item, to: Orientation): Item {
  if (!item.box?.tailTip) return item
  const tip = item.box.tailTip
  return { ...item, box: { ...item.box, tailTip: to === 'portrait' ? toView(tip, 'portrait') : fromView(tip, 'portrait') } }
}

function contentOf(state: DrillContent): DrillContent {
  return { fieldType: state.fieldType, pitch: state.pitch, scenes: state.scenes, sceneIndex: state.sceneIndex }
}

/** History fields for a state change that should be undoable. */
function recorded(state: DrillState, before: DrillContent = contentOf(state)) {
  return { past: [...state.past, before].slice(-HISTORY_LIMIT), future: [] as DrillContent[] }
}

/** Replaces the current scene with a changed copy. */
function editScene(state: DrillState, change: (scene: Scene) => Partial<Scene>): Scene[] {
  return state.scenes.map((scene, i) => (i === state.sceneIndex ? { ...scene, ...change(scene) } : scene))
}

/** Applies the same change to every scene (e.g. a size, which should not jump between scenes). */
function editAllScenes(state: DrillState, change: (scene: Scene) => Partial<Scene>): Scene[] {
  return state.scenes.map((scene) => ({ ...scene, ...change(scene) }))
}

function updateItem(items: Item[], id: string, change: Partial<Item>): Item[] {
  return items.map((item) => (item.id === id ? { ...item, ...change } : item))
}

function updateLine(lines: Line[], id: string, update: (line: Line) => Line): Line[] {
  return lines.map((line) => (line.id === id ? update(line) : line))
}

function shift(p: Point, dx: number, dy: number): Point {
  return { x: p.x + dx, y: p.y + dy }
}

/** State after undo/redo: keep the selection only if it still exists in the shown scene. */
/** Selection fields for a list of ids. */
function selection(ids: string[]) {
  return { selectedIds: ids, selectedId: ids.length === 1 ? ids[0] : null }
}

function restore(content: DrillContent, selectedIds: string[]) {
  const sceneIndex = Math.min(content.sceneIndex, content.scenes.length - 1)
  return {
    ...content,
    sceneIndex,
    ...selection(selectedIds.filter((id) => findElement(content.scenes[sceneIndex], id))),
  }
}

/** Offset copy of an element; players with a number get the next free one. */
function copyOf(element: Element, items: Item[]): Element {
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

function stateFromDrill(drill: Drill) {
  return {
    title: drill.title,
    description: drill.description,
    category: drill.category,
    area: drill.area,
    info: drill.info,
    fieldType: drill.fieldType,
    pitch: drill.pitch,
    scenes: drill.scenes.length > 0 ? drill.scenes : emptyDrill().scenes,
    images: drill.images ?? {},
    changedAt: drill.changedAt,
    hideFootnote: drill.hideFootnote === true,
    camera: drill.camera ? normalizeCamera(drill.camera) : { ...DEFAULT_CAMERA },
    sceneIndex: 0,
    selectedId: null,
    selectedIds: [],
    past: [],
    future: [],
  }
}

/** Parts of the state that belong to the drill itself; changing one of them is a change of the drill. */
const DRILL_KEYS: (keyof DrillState)[] = ['title', 'description', 'category', 'area', 'info', 'fieldType', 'pitch', 'scenes', 'images', 'hideFootnote', 'camera']

/** Today as YYYY-MM-DD (local time). */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/**
 * Every change of the drill also notes the day (`changedAt`), except loading a drill
 * (which brings its own day) – loading uses the plain `set`.
 */
function withChangeDay(state: DrillState, change: Partial<DrillState>): Partial<DrillState> {
  if ('changedAt' in change) return change
  const changed = DRILL_KEYS.some((key) => key in change && change[key] !== state[key])
  const today = todayIso()
  return changed && state.changedAt !== today ? { ...change, changedAt: today } : change
}

export const useDrillStore = create<DrillState>((rawSet, get) => {
  const set = (partial: Partial<DrillState> | ((state: DrillState) => Partial<DrillState>)) =>
    rawSet((state) => withChangeDay(state, typeof partial === 'function' ? partial(state) : partial))
  return {
  ...stateFromDrill(emptyDrill()),

  setTitle: (title) => set({ title }),
  setDescription: (description) => set({ description }),
  setCategory: (category) => set({ category }),
  setInfo: (change) => set((s) => ({ info: { ...s.info, ...change } })),
  setArea: (area) => set({ area }),
  setFieldType: (fieldType) =>
    set((s) => (s.fieldType === fieldType ? {} : { ...recorded(s), fieldType })),
  setPitchColor: (color) =>
    set((s) => {
      if (s.pitch.color === color && !s.pitch.gradient) return {}
      // Choosing a design ends an own color gradient.
      const pitch = { ...s.pitch, color }
      delete pitch.gradient
      return { ...recorded(s), pitch }
    }),
  setGrid: (grid) =>
    set((s) => (s.pitch.grid === grid ? {} : { ...recorded(s), pitch: { ...s.pitch, grid } })),
  replaceSceneContent: ({ items, lines, zones }) =>
    set((s) => ({ ...recorded(s), scenes: editScene(s, () => ({ items, lines, zones })), ...selection([]) })),
  replaceSceneContentShared: (content, shared) =>
    set((s) => {
      const merge = <T extends Item | Line | Zone>(own: T[], from: T[]): T[] => [
        ...from.filter(shared),
        ...own.filter((element) => !shared(element)),
      ]
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene, i) => {
          if (i === s.sceneIndex) return { ...scene, ...content }
          const hasShared = [...scene.items, ...scene.lines, ...scene.zones].some(shared)
          if (!hasShared) return scene
          return {
            ...scene,
            items: merge(scene.items, content.items),
            lines: merge(scene.lines, content.lines),
            zones: merge(scene.zones, content.zones),
          }
        }),
        ...selection([]),
      }
    }),
  setFieldArea: (area) =>
    set((s) => {
      const pitch = { ...s.pitch }
      if (area) {
        const clamp = (v: number) => Math.round(Math.min(Math.max(v, MIN_AREA), MAX_AREA))
        pitch.area = { length: clamp(area.length), width: clamp(area.width) }
      } else {
        if (!pitch.area) return {}
        delete pitch.area
      }
      return { ...recorded(s), pitch }
    }),
  setCustomGrid: (customGrid) => set((s) => ({ ...recorded(s), pitch: { ...s.pitch, grid: 'custom', customGrid } })),
  addImage: (src) => {
    // The same picture imported twice is stored once.
    const existing = Object.entries(get().images).find(([, value]) => value === src)
    if (existing) return existing[0]
    const id = createId('img')
    set((s) => ({ images: { ...s.images, [id]: src } }))
    return id
  },
  setPitchBackground: (change) =>
    set((s) => {
      const pitch = { ...s.pitch, ...change }
      if (!pitch.background) {
        delete pitch.background
        delete pitch.backgroundOpacity
      }
      if (pitch.backgroundOpacity === undefined || pitch.backgroundOpacity >= 1) delete pitch.backgroundOpacity
      return { ...recorded(s), pitch }
    }),
  setPitchLines: (change) =>
    set((s) => {
      const pitch = { ...s.pitch, ...change }
      // Default values are left out, so files stay as before.
      if (pitch.lineWidth === 'normal') delete pitch.lineWidth
      if (pitch.lineColor === undefined) delete pitch.lineColor
      if (!pitch.roundedCorners) delete pitch.roundedCorners
      if (!pitch.retreatLines) delete pitch.retreatLines
      if (!pitch.showNotes) delete pitch.showNotes
      if (pitch.mowing === undefined) delete pitch.mowing
      if (pitch.lighting === undefined) delete pitch.lighting
      if (pitch.lightSource === undefined || pitch.lightSource === 'center') delete pitch.lightSource
      if (pitch.lightKind === undefined || pitch.lightKind === 'spot') delete pitch.lightKind
      if (pitch.gradient === undefined) delete pitch.gradient
      if (pitch.gridLabelStyle === undefined) delete pitch.gridLabelStyle
      return { ...recorded(s), pitch }
    }),
  applyDesign: (design, names = {}) =>
    set((s) => {
      if (!design && Object.keys(names).length === 0) return {}
      const named = setPlayerNames({ ...emptyDrill(), fieldType: s.fieldType, pitch: s.pitch, scenes: s.scenes }, names)
      const styled = design ? applyDesignToDrill(named, design) : named
      return { ...recorded(s), pitch: styled.pitch, scenes: styled.scenes }
    }),
  setOrientation: (orientation) =>
    set((s) =>
      s.pitch.orientation === orientation
        ? {}
        : {
            ...recorded(s),
            pitch: { ...s.pitch, orientation },
            scenes: s.scenes.map((scene) => ({ ...scene, items: scene.items.map((item) => turnTailTip(item, orientation)) })),
          },
    ),
  select: (id) => set(selection(id ? [id] : [])),
  selectMany: (ids) => set(selection(ids)),
  toggleSelect: (id) =>
    set((s) => selection(s.selectedIds.includes(id) ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id])),
  moveElements: (ids, dx, dy) =>
    set((s) => {
      if (ids.length === 0 || (dx === 0 && dy === 0)) return {}
      const moved = new Set(ids)
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          items: scene.items.map((i) => (moved.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i)),
          lines: scene.lines.map((l) => (moved.has(l.id) ? { ...l, points: l.points.map((p) => shift(p, dx, dy)) } : l)),
          zones: scene.zones.map((z) => (moved.has(z.id) ? { ...z, x: z.x + dx, y: z.y + dy } : z)),
        })),
      }
    }),
  deleteElements: (ids) =>
    set((s) => {
      const gone = new Set(ids.filter((id) => findElement(currentScene(s), id)))
      if (gone.size === 0) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          items: scene.items.filter((i) => !gone.has(i.id)),
          lines: scene.lines.filter((l) => !gone.has(l.id)),
          zones: scene.zones.filter((z) => !gone.has(z.id)),
        })),
        ...selection(s.selectedIds.filter((id) => !gone.has(id))),
      }
    }),
  insertCopies: (elements) => {
    const s = get()
    const items = [...currentScene(s).items]
    const copies = elements.map((element) => {
      const copy = copyOf(element, items)
      if (!isLine(copy) && !isZone(copy)) items.push(copy)
      return copy
    })
    set({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        items: [...scene.items, ...copies.filter((c): c is Item => !isLine(c) && !isZone(c))],
        lines: [...scene.lines, ...copies.filter(isLine)],
        zones: [...scene.zones, ...copies.filter(isZone)],
      })),
      ...selection(copies.map((c) => c.id)),
    })
    return copies.map((c) => c.id)
  },
  resizeItems: (ids, step) =>
    set((s) => {
      // New size from the current scene; every scene gets the same size so nothing grows or
      // shrinks during the animation. The next object of the same kind starts with this size.
      const sizes = new Map<string, number>()
      for (const item of currentScene(s).items) {
        if (!ids.includes(item.id)) continue
        sizes.set(item.id, clampItemSize(item.size + step))
        rememberStyle(item, { size: item.size + step })
      }
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (sizes.has(i.id) ? { ...i, size: sizes.get(i.id)! } : i)),
        })),
      }
    }),
  setItemsColor: (ids, color) =>
    set((s) => {
      for (const item of currentScene(s).items) {
        if (ids.includes(item.id) && COLORABLE_TYPES.includes(item.type)) rememberStyle(item, { color })
      }
      return {
        ...recorded(s),
        // Same color in every scene (also for fixed elements picked with "Fixierte auswählen").
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (ids.includes(i.id) && COLORABLE_TYPES.includes(i.type) ? { ...i, color } : i)),
        })),
      }
    }),
  setItemsKit: (ids, part, color) =>
    set((s) => ({
      ...recorded(s),
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id) || !KIT_TYPES.includes(item.type)) return item
          const kit: Kit = { ...item.kit }
          if (color) kit[part] = color
          else delete kit[part]
          const next: Item = { ...item, kit }
          if (Object.keys(kit).length === 0) delete next.kit
          return next
        }),
      })),
    })),
  setElementsColor: (ids, color) =>
    set((s) => {
      for (const item of currentScene(s).items) {
        if (ids.includes(item.id) && COLORABLE_TYPES.includes(item.type)) rememberStyle(item, { color })
      }
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (ids.includes(i.id) && COLORABLE_TYPES.includes(i.type) ? { ...i, color } : i)),
          lines: scene.lines.map((l) => (ids.includes(l.id) ? { ...l, color } : l)),
          zones: scene.zones.map((z) => (ids.includes(z.id) ? { ...z, color } : z)),
        })),
      }
    }),

  setLocked: (ids, locked) =>
    set((s) => {
      const change = <T extends { id: string; locked?: boolean }>(element: T): T => {
        if (!ids.includes(element.id) || (element.locked === true) === locked) return element
        const next = { ...element }
        if (locked) next.locked = true
        else delete next.locked
        return next
      }
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: scene.items.map(change),
          lines: scene.lines.map(change),
          zones: scene.zones.map(change),
        })),
      }
    }),

  setAlphaLive: (ids, alpha) =>
    set((s) => {
      const value = Math.round(Math.min(1, Math.max(MIN_ALPHA, alpha)) * 100) / 100
      const change = <T extends { id: string; alpha?: number }>(element: T): T => {
        if (!ids.includes(element.id)) return element
        const next = { ...element }
        if (value < 1) next.alpha = value
        else delete next.alpha
        return next
      }
      return {
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: scene.items.map(change),
          lines: scene.lines.map(change),
          zones: scene.zones.map(change),
        })),
      }
    }),

  reorder: (ids, where) =>
    set((s) => {
      const move = <T extends { id: string }>(list: T[]): T[] => {
        const chosen = list.filter((e) => ids.includes(e.id))
        if (chosen.length === 0) return list
        const rest = list.filter((e) => !ids.includes(e.id))
        return where === 'front' ? [...rest, ...chosen] : [...chosen, ...rest]
      }
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: move(scene.items),
          lines: move(scene.lines),
          zones: move(scene.zones),
        })),
      }
    }),

  selectScene: (index) =>
    set((s) =>
      index < 0 || index >= s.scenes.length ? {} : { sceneIndex: index, ...selection([]) },
    ),
  addScene: () =>
    set((s) => {
      const scenes = [...s.scenes]
      scenes.splice(s.sceneIndex + 1, 0, nextSceneFrom(currentScene(s)))
      return { ...recorded(s), scenes, sceneIndex: s.sceneIndex + 1, ...selection([]) }
    }),
  deleteScene: () =>
    set((s) => {
      if (s.scenes.length <= 1) return {}
      const scenes = s.scenes.filter((_, i) => i !== s.sceneIndex)
      return {
        ...recorded(s),
        scenes,
        sceneIndex: Math.min(s.sceneIndex, scenes.length - 1),
        ...selection([]),
      }
    }),
  setSceneCaptionLive: (caption) =>
    set((s) => {
      // Spaces are kept while typing; files store the cleaned caption.
      const text = caption.replace(/\s+/g, ' ').slice(0, MAX_CAPTION_LENGTH)
      return {
        scenes: s.scenes.map((scene, i) => {
          if (i !== s.sceneIndex) return scene
          const next: Scene = { ...scene, caption: text }
          if (!text.trim()) delete next.caption
          return next
        }),
      }
    }),
  setSceneDuration: (durationMs) =>
    set((s) => {
      const clamped = Math.min(Math.max(durationMs, MIN_SCENE_DURATION_MS), MAX_SCENE_DURATION_MS)
      if (currentScene(s).durationMs === clamped) return {}
      return { ...recorded(s), scenes: editScene(s, () => ({ durationMs: clamped })) }
    }),

  addItem: (item, x, y) => get().addItems([{ item, x, y }])[0],
  addItems: (entries, replaceIds = []) => {
    const s = get()
    const gone = new Set(replaceIds)
    const items = currentScene(s).items.filter((i) => !gone.has(i.id))
    const created = entries.map(({ item, x, y }) => {
      const label =
        item.type === 'marker' && (item.label === NEXT_LETTER_LABEL || item.label === NEXT_NUMBER_LABEL)
          ? nextMarkerValue(items, item.label === NEXT_LETTER_LABEL ? MARKER_LETTERS : MARKER_NUMBERS)
          : item.label === NEXT_LETTER_LABEL
          ? nextPlayerLetter(items, item.color, item.shape ?? 'circle')
          : (item.label ??
            (item.type === 'player' ? String(nextPlayerNumber(items, item.color, item.shape ?? 'circle')) : ''))
      const newItem: Item = {
        id: createId('item'),
        type: item.type,
        x,
        y,
        rotation: item.rotation ?? 0,
        size: clampItemSize(item.size ?? (item.type === 'player' ? DEFAULT_PLAYER_SIZE : 1)),
        shape: item.shape ?? 'circle',
        name: item.name ?? '',
        highlight: item.highlight ?? false,
        color: item.color,
        label,
        ...(item.facing === false ? { facing: false } : {}),
        ...(item.pose ? { pose: item.pose } : {}),
        ...(item.box ? { box: { ...item.box } } : {}),
        ...(item.lean ? { lean: item.lean } : {}),
        ...(item.view ? { view: item.view } : {}),
        ...(item.symbol ? { symbol: item.symbol } : {}),
        ...(item.kit ? { kit: { ...item.kit } } : {}),
      }
      // Later items of the same call see the earlier ones when numbering.
      items.push(newItem)
      return newItem
    })
    set({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: [...scene.items.filter((i) => !gone.has(i.id)), ...created] })),
      ...(gone.size > 0 ? selection(s.selectedIds.filter((id) => !gone.has(id))) : {}),
    })
    return created.map((i) => i.id)
  },
  placeItems: (moves, newScene) =>
    set((s) => {
      if (moves.length === 0) return {}
      const byId = new Map(moves.map((m) => [m.id, m]))
      const moved = (scene: Scene): Scene => ({
        ...scene,
        items: scene.items.map((item) => {
          const m = byId.get(item.id)
          return m ? { ...item, x: m.x, y: m.y, rotation: normalizeAngle(m.rotation) } : item
        }),
      })
      const current = currentScene(s)
      if (!newScene) {
        return { ...recorded(s), scenes: s.scenes.map((scene, i) => (i === s.sceneIndex ? moved(scene) : scene)) }
      }
      // A plain copy (no lines), so only the new places differ from the current scene.
      const scenes = [...s.scenes]
      scenes.splice(s.sceneIndex + 1, 0, moved({ durationMs: current.durationMs, items: current.items, lines: [], zones: current.zones }))
      return { ...recorded(s), scenes, sceneIndex: s.sceneIndex + 1, ...selection([]) }
    }),
  moveItem: (id, x, y) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { x, y }) })),
    })),
  rotateItem: (id, rotation) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        items: updateItem(scene.items, id, { rotation: normalizeAngle(rotation) }),
      })),
    })),

  setItemSize: (id, size) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { size })
      return {
        ...recorded(s),
        // Same size in every scene (no growing or shrinking during the animation).
        scenes: editAllScenes(s, (scene) => ({
          items: updateItem(scene.items, id, { size: clampItemSize(size) }),
        })),
      }
    }),
  setItemShape: (id, shape) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { shape }) })),
    })),
  setItemColor: (id, color) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { color })
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({ items: updateItem(scene.items, id, { color }) })),
      }
    }),
  setTextBoxStyle: (id, change) => {
    const before = contentOf(get())
    get().setTextBoxStyleLive(id, change)
    // One undo step; the next text box from the same sidebar entry starts like this one.
    set((s) => recorded(s, before))
    const item = currentScene(get()).items.find((i) => i.id === id)
    if (item) rememberStyle(item, { box: item.box ?? null })
  },
  setTextBoxStyleLive: (id, change) =>
    set((s) => ({
      scenes: s.scenes.map((scene) => ({
        ...scene,
        items: scene.items.map((item) => {
          if (item.id !== id) return item
          const { box, ...rest } = item
          const next = changeTextBoxStyle(box, change)
          return next ? { ...rest, box: next } : rest
        }),
      })),
    })),
  setSymbolStyle: (id, symbol) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { symbol })
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          items: scene.items.map((i) => {
            if (i.id !== id) return i
            const { symbol: _old, ...rest } = i
            return symbol ? { ...rest, symbol } : rest
          }),
        })),
      }
    }),
  setGoalView: (id, view) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { view }) })),
    })),
  setItemLean: (id, lean) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { lean }) })),
    })),
  setItemPose: (id, pose) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { pose }) })),
    })),
  setItemFacing: (id, facing) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { facing: facing ? undefined : false }) })),
    })),
  setItemHighlight: (id, highlight) =>
    set((s) => ({
      ...recorded(s),
      // Highlighted in every scene, so the player keeps the glow through the whole animation.
      scenes: editAllScenes(s, (scene) => ({ items: updateItem(scene.items, id, { highlight }) })),
    })),
  setAllItemSizes: (size) =>
    set((s) => ({
      ...recorded(s),
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => ({ ...item, size: clampItemSize(size) })),
      })),
    })),

  addLine: (type, start, end, color, style = {}) => get().addStrokeLine(type, [start, end], color, style),
  addStrokeLine: (type, points, color, style = {}) => {
    const line: Line = {
      id: createId('line'),
      type,
      points,
      smooth: true,
      color,
      pattern: style.pattern ?? defaultPattern(type),
      weight: style.weight ?? 'medium',
      step: style.numbered
        ? (style.sameStep ? sameStep : nextStep)(currentScene(get()).lines)
        : null,
      ...(style.head !== undefined ? { head: style.head } : {}),
      ...(style.tail !== undefined && style.tail !== 'none' ? { tail: style.tail } : {}),
      ...(style.height && style.height !== 'flat' && hasBallHeight(type) ? { height: style.height } : {}),
    }
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ lines: [...scene.lines, line] })),
    }))
    return line.id
  },
  moveLine: (id, dx, dy) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => ({
          ...line,
          points: line.points.map((p) => shift(p, dx, dy)),
        })),
      })),
    })),

  removeLinePoint: (id, index) =>
    set((s) => {
      const line = currentScene(s).lines.find((l) => l.id === id)
      if (!line || index <= 0 || index >= line.points.length - 1) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          lines: updateLine(scene.lines, id, (l) => ({ ...l, points: l.points.filter((_, i) => i !== index) })),
        })),
      }
    }),
  clearLineBends: (id) =>
    set((s) => {
      const line = currentScene(s).lines.find((l) => l.id === id)
      if (!line || line.points.length <= 2) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          lines: updateLine(scene.lines, id, (l) => ({ ...l, points: [l.points[0], l.points[l.points.length - 1]] })),
        })),
      }
    }),
  setLineStep: (id, step) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, step: step === null ? null : clampStep(step) })),
      })),
    })),
  renumberLineSteps: () =>
    set((s) => {
      const lines = currentScene(s).lines
      const renumbered = renumberSteps(lines)
      if (renumbered.every((l, i) => l.step === lines[i].step)) return {}
      return { ...recorded(s), scenes: editScene(s, () => ({ lines: renumbered })) }
    }),
  setLineStyle: (id, style) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, ...style })),
      })),
    })),
  setLinesHeight: (ids, height) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: scene.lines.map((line) => {
          if (!ids.includes(line.id) || !hasBallHeight(line.type)) return line
          const next: Line = { ...line, height }
          if (height === 'flat') delete next.height
          return next
        }),
      })),
    })),
  setLineSmooth: (id, smooth) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, smooth })),
      })),
    })),

  addZone: ({ shape, goals, width, height, corners }, x, y) => {
    const zone: Zone = {
      id: createId('zone'),
      shape,
      x,
      y,
      width: clampZoneSize(width),
      height: clampZoneSize(height),
      goals,
      corners: corners ? corners.map((p) => ({ ...p })) : null,
      rotation: 0,
      color: DEFAULT_ZONE_COLOR,
      fillColor: DEFAULT_ZONE_COLOR,
      fillOpacity: DEFAULT_ZONE_FILL_OPACITY,
      dashed: false,
      label: '',
    }
    set((s) => ({ ...recorded(s), scenes: editScene(s, (scene) => ({ zones: [...scene.zones, zone] })) }))
    return zone.id
  },
  updateZone: (id, change) =>
    set((s) => {
      const clamped = { ...change }
      if (clamped.width !== undefined) clamped.width = clampZoneSize(clamped.width)
      if (clamped.height !== undefined) clamped.height = clampZoneSize(clamped.height)
      if (clamped.rotation !== undefined) clamped.rotation = normalizeAngle(clamped.rotation)
      if (clamped.fillOpacity !== undefined) clamped.fillOpacity = clampFillOpacity(clamped.fillOpacity)
      // Border and fill color are the same in every scene; position, size and shape stay per scene.
      const colors: Partial<Zone> = {}
      if (clamped.color !== undefined) colors.color = clamped.color
      if (clamped.fillColor !== undefined) colors.fillColor = clamped.fillColor
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene, i) => ({
          ...scene,
          zones: scene.zones.map((z) => (z.id !== id ? z : i === s.sceneIndex ? { ...z, ...clamped } : { ...z, ...colors })),
        })),
      }
    }),

  insertCopy: (element) => get().insertCopies([element])[0],
  deleteElement: (id) => get().deleteElements([id]),

  setItemRotation: (id, rotation) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        items: updateItem(scene.items, id, { rotation: normalizeAngle(rotation) }),
      })),
    })),
  setItemLabel: (id, label) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { label }) })),
    })),
  setItemName: (id, name) =>
    set((s) => ({ scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { name }) })) })),
  setPitchNotesLive: (notes) =>
    set((s) => {
      const pitch: PitchStyle = { ...s.pitch, notes }
      if (!notes) delete pitch.notes
      return { pitch }
    }),
  setZoneLive: (id, change) =>
    set((s) => {
      const clamped = { ...change }
      if (clamped.fillOpacity !== undefined) clamped.fillOpacity = clampFillOpacity(clamped.fillOpacity)
      return {
        scenes: editScene(s, (scene) => ({
          zones: scene.zones.map((z) => (z.id === id ? { ...z, ...clamped } : z)),
        })),
      }
    }),
  setLinePoint: (id, index, point) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => {
          const points = [...line.points]
          points[index] = point
          return { ...line, points }
        }),
      })),
    })),
  insertLinePoint: (id, index, point) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => {
          if (index <= 0 || index >= line.points.length) return line
          const points = [...line.points]
          points.splice(index, 0, point)
          return { ...line, points }
        }),
      })),
    })),
  snapshot: () => contentOf(get()),
  pushHistory: (before) =>
    set((s) => {
      const changed =
        before.fieldType !== s.fieldType || before.pitch !== s.pitch || before.scenes !== s.scenes
      return changed ? recorded(s, before) : {}
    }),

  undo: () =>
    set((s) => {
      const previous = s.past.at(-1)
      if (!previous) return {}
      return {
        ...restore(previous, s.selectedIds),
        past: s.past.slice(0, -1),
        future: [contentOf(s), ...s.future],
      }
    }),
  redo: () =>
    set((s) => {
      const next = s.future[0]
      if (!next) return {}
      return {
        ...restore(next, s.selectedIds),
        past: [...s.past, contentOf(s)].slice(-HISTORY_LIMIT),
        future: s.future.slice(1),
      }
    }),
  loadDrill: (drill) => rawSet(stateFromDrill(drill)),
  newDrill: () => rawSet({ ...stateFromDrill(emptyDrill()), changedAt: todayIso() }),
  setHideFootnote: (hideFootnote) => set({ hideFootnote }),
  setCamera: (change) =>
    set((s) => {
      const own = currentScene(s).camera
      const before = own ?? s.camera
      const camera = normalizeCamera({ ...before, ...change })
      const same = camera.on === before.on && camera.tilt === before.tilt && camera.turn === before.turn
      if (same) return {}
      // Fine-tuning is no undo step, also for the own camera of a scene.
      return own ? { scenes: editScene(s, () => ({ camera })) } : { camera }
    }),
  setSceneOwnCamera: (own) =>
    set((s) => {
      const scene = currentScene(s)
      if (own === (scene.camera !== undefined)) return {}
      return {
        ...recorded(s),
        scenes: s.scenes.map((sc, i) => {
          if (i !== s.sceneIndex) return sc
          if (own) return { ...sc, camera: { ...s.camera } }
          const next = { ...sc }
          delete next.camera
          return next
        }),
      }
    }),
  }
})
