import type { SavedTurf } from '../field/savedTurf'
import type { TextBoxStyle } from '../items/textBoxStyle'
import type { Camera3d, FigureAct } from '../model/p3'
import { figure3dActions } from './figure3dActions'
import { gazeActions } from './gazeActions'
import type { GazeTarget } from '../items/gaze'
import { realFigureActions } from './realFigureActions'
import type { DrillSections, SectionKey } from '../model/drillSections'
import { create } from 'zustand'
import type { FieldArea, FieldType } from '../field/dimensions'
import type { Orientation } from '../field/orientation'
import type { PitchSurround } from '../field/surround'
import type { LinePattern, LineWeight } from '../lines/styles'
import type { CustomGrid, GridType, OwnTurf, PitchColor, PitchMarks, PitchStyle } from '../field/pitchStyle'
import type { NewItem } from '../items/palette'
import type { ZoneTemplate } from '../items/zones'
import type { DrillInfo } from '../model/drillInfo'
import { emptyDrill } from '../model/serialize'
import type { Design } from '../design/design'
import type { Camera, Category, Drill, DrillArea, Guide, TitleCard, FigurePose, GlowStyle, GoalView, Item, PoleLean, SymbolStyle, Line, LineEnd, LineType, Kit, BallHeight, Pace, PlayerShape, Point, Scene, Zone, StepStyle } from '../model/types'
import { currentScene, stateFromDrill, todayIso, withChangeDay, withPace, type Element, type SetDrill } from './drillHelpers'
import { pitchActions } from './pitchActions'
import { sceneActions } from './sceneActions'
import { selectionActions } from './selectionActions'
import { historyActions } from './historyActions'
import { styleActions } from './styleActions'
import { elementActions } from './elementActions'
import { propertyActions } from './propertyActions'
import { guideActions } from './guideActions'
import { textActions, type TextLook } from './textActions'
import { arcActions } from './arcActions'
import { arrangeActions } from './arrangeActions'
import type { Selection } from '../items/arrange'

// Everything that was public before stays importable from here.
export {
  COPY_OFFSET,
  currentDrill,
  currentScene,
  findElement,
  FIRST_PLAYER_NUMBER,
  HISTORY_LIMIT,
  isLine,
  isZone,
  MAX_SCENE_DURATION_MS,
  MIN_ALPHA,
  MIN_SCENE_DURATION_MS,
  nextMarkerValue,
  nextPlayerLetter,
  nextPlayerNumber,
  normalizeAngle,
  todayIso,
  usedImages,
} from './drillHelpers'
export type { Element } from './drillHelpers'

/** The undoable part of a drill, plus the scene that was shown (undo jumps back to it). */
export interface DrillContent {
  fieldType: FieldType
  pitch: PitchStyle
  scenes: Scene[]
  sceneIndex: number
  /** Title card in pictures and videos (null = none); undoable since the title cards got their own place and look */
  titleCard: TitleCard | null
}

/** Look settings for several items at once (missing = unchanged). */
export interface ItemsLook {
  shape?: PlayerShape
  symbol?: SymbolStyle | null
  facing?: boolean
  pose?: FigurePose
  highlight?: boolean
}

export interface DrillState extends DrillContent {
  /** Camera (3D view, tilt, turn): saved with the drill, but not part of the undo history */
  camera: Camera
  /** Guide lines of the editor: saved with the drill, the same in every scene, not part of the undo history */
  guides: Guide[]
  title: string
  description: string
  /** Organisation, Ablauf, Coaching-Punkte, Leichter, Schwerer */
  sections: DrillSections
  category: Category | null
  area: DrillArea
  info: DrillInfo
  /** Imported pictures (id → data URL); unused ones are left out when saving */
  images: Record<string, string>
  /** Day of the last change (YYYY-MM-DD); set by every change of the drill, not by loading */
  changedAt: string | undefined
  /** No footnote on this drill's graphics */
  hideFootnote: boolean
  /** "Schritte nacheinander" in the animation */
  stepTiming: boolean
  /** "Blickrichtung" in the animation */
  faceRun: boolean
  /** "Haltung automatisch" in the animation */
  autoPose: boolean
  /** Start view of "3D-Figuren" (from the drill's `p3.view`; kept when saving) */
  view3d: Camera3d | undefined
  /** The single selected element, or null when nothing or several elements are selected */
  selectedId: string | null
  /** All selected elements (rectangle, Shift/Ctrl + click, "Mehrfach") */
  selectedIds: string[]
  past: DrillContent[]
  future: DrillContent[]

  // Title, description and category are not part of undo (every keystroke would be a step).
  setTitle: (title: string) => void
  setDescription: (description: string) => void
  setSection: (key: SectionKey, text: string) => void
  /** Replaces all sections (and optionally the description) at once, as one undo step */
  replaceSections: (sections: DrillSections, description?: string) => void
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
  /** Running track or boards around the pitch; null = none */
  setPitchSurround: (surround: PitchSurround | null) => void
  /** Thickness, color and corners of the pitch markings, as one undo step. */
  /** Pressing lines, zones, funnel and direction (a value of undefined switches it off), as one undo step. */
  setPitchMarks: (change: Partial<PitchMarks>) => void
  /** Lines, mowing and lighting of the pitch (undefined = default), as one undo step. */
  setPitchLines: (
    change: Partial<
      Pick<PitchStyle, 'lineWidth' | 'lineColor' | 'roundedCorners' | 'retreatLines' | 'showNotes' | 'mowing' | 'mowPattern' | 'lighting' | 'lightSource' | 'lightKind' | 'gradient' | 'gridLabelStyle'>
    >,
  ) => void
  /** Own turf from the turf editor (undefined = back to the usual design); live = without an undo step (see pushHistory) */
  setTurf: (turf: OwnTurf | undefined, live?: boolean) => void
  /** Puts a turf from "Meine Rasen" on the pitch, with its picture and light (one undo step) */
  applySavedTurf: (saved: SavedTurf) => void
  setOrientation: (orientation: Orientation) => void
  /** Puts a design's look onto the whole drill (all scenes, one undo step). */
  /** Changes name tags (by player id) and puts a design onto the drill (one undo step). */
  applyDesign: (design: Design | null, names?: Record<string, string>) => void
  select: (id: string | null) => void
  selectMany: (ids: string[]) => void
  /** Adds the element to the selection or removes it again. */
  toggleSelect: (id: string) => void
  /**
   * Moves several elements together (one undo step). With `follow` (default: the "Mitziehen"
   * switch) items also move in later scenes where they still stood at their old place.
   */
  moveElements: (ids: string[], dx: number, dy: number, follow?: boolean) => void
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
   * Copies the look of the elements in the current scene to the same elements in all other
   * scenes (free ones keep their place per scene, fixed ones are copied completely), one undo step.
   */
  applyToAllScenes: (ids: string[]) => void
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
  /** "Echtes Tempo" of the selected scene or of all scenes; undefined = fixed length */
  setPace: (pace: Pace | undefined, all?: boolean) => void
  setSceneDuration: (durationMs: number) => void
  /** Caption of the current scene while typing (no undo step of its own: snapshot() before, pushHistory after). */
  setSceneCaptionLive: (caption: string) => void

  // The following act on the current scene.
  /** Adds an item at the given position (meters) and returns its id. */
  addItem: (item: NewItem, x: number, y: number) => string
  /** Adds several items at once (e.g. a line-up) as one undo step; returns their ids. */
  /** Adds items in one undo step; items with the ids in `replaceIds` are removed first. */
  addItems: (entries: { item: NewItem; x: number; y: number }[], replaceIds?: string[]) => string[]
  /** Moves an item; `follow` as in moveElements. */
  moveItem: (id: string, x: number, y: number, follow?: boolean) => void
  /**
   * Puts several items on new places and turns them (one undo step). With newScene the
   * moves happen in a new scene after the current one, so playback shows the change.
   */
  placeItems: (moves: { id: string; x: number; y: number; rotation: number }[], newScene: boolean) => void
  /** Players look at the ball or a goal, in this scene or in all scenes (one undo step) */
  setItemsGaze: (ids: string[], target: GazeTarget, all: boolean) => void
  rotateItem: (id: string, rotation: number) => void
  setItemSize: (id: string, size: number) => void
  setItemShape: (id: string, shape: PlayerShape) => void
  setItemColor: (id: string, color: string) => void
  /** Look of a text box or speech bubble, in every scene. */
  setTextBoxStyle: (id: string, change: Partial<TextBoxStyle>) => void
  /** Same without an undo step (while dragging a handle; the caller pushes the history). */
  setTextBoxStyleLive: (id: string, change: Partial<TextBoxStyle>) => void
  setItemHighlight: (id: string, highlight: boolean) => void
  /** Spotlight on the grass under the items, in every scene */
  setItemsSpot: (ids: string[], spot: boolean) => void
  /** Border color of players and markers in every scene (null = usual border), one undo step. */
  setItemsRim: (ids: string[], rim: string | null) => void
  /** Position code and letter color of position icons (all scenes; null = remove) */
  setItemsBadge: (ids: string[], change: { position?: string | null; badgeText?: string | null }) => void
  /** Color of the highlight glow in every scene (null = yellow); also switches the highlight on. */
  setItemsGlowColor: (ids: string[], glowColor: string | null) => void
  /** Form, size (0,5–3) and shadow strength (0 = none) of the highlight; also switches the highlight on */
  setItemsGlowLook: (ids: string[], look: { style?: GlowStyle; size?: number; shade?: number }) => void
  /**
   * Look of several items at once (one undo step): player shape, symbol style, facing arrow and
   * figure pose in the current scene, highlight in every scene. Items without that setting stay.
   */
  setItemsLook: (ids: string[], change: ItemsLook) => void
  /** Pose of a player figure. */
  setItemPose: (id: string, pose: FigurePose) => void
  /** 3D action of figures in the current scene ('auto' removes it) */
  setFiguresAct: (ids: string[], act: FigureAct) => void
  /** Realistic figures: pose in the current scene (id of the figure) */
  setRealPose: (ids: string[], id: string) => void
  /** Realistic figures: another person in all scenes, every scene keeps its pose */
  setRealPerson: (ids: string[], person: string) => void
  /** Realistic figures: shadow on or off in all scenes */
  setRealShadow: (ids: string[], on: boolean) => void
  /** Realistic figures: ball of the pose shown or not (current scene) */
  /** Normal players become realistic figures (on) or normal players again, in all scenes */
  setPlayersReal: (ids: string[], on: boolean) => void
  setRealBall: (ids: string[], on: boolean) => void
  /** Realistic figures: turn to the next of the eight sides (current scene) */
  turnRealFigures: (ids: string[], step: 1 | -1) => void
  /** Goalkeeper in 3D in all scenes (undefined = from the label) */
  setFiguresKeeper: (ids: string[], gk: boolean | undefined) => void
  /** Figure look in all scenes: a number 0–11, a function per item, or undefined = picked from the id */
  setFiguresLook: (ids: string[], look: number | undefined | ((item: Item) => number | undefined)) => void
  /** Remembers a 3D camera for a scene (current one when no index), undefined removes it */
  setSceneCamera3d: (cam: Camera3d | undefined, index?: number) => void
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
  /** Look of the step numbers of these lines in all scenes ('all' = every line of the drill), one undo step (`live`: none, for sliders). */
  setLinesStepStyle: (ids: string[] | 'all', change: Partial<StepStyle>, live?: boolean) => void
  /** Closes gaps in the step numbers of the current scene. */
  renumberLineSteps: () => void
  /** Pattern, weight and ends of a line (head/tail undefined = usual end of the line type). */
  /** Turns lines of the current scene into another kind (e.g. pass into run), one undo step. */
  setLinesType: (ids: string[], type: LineType) => void
  setLineStyle: (id: string, style: { pattern?: LinePattern; weight?: LineWeight; head?: LineEnd; tail?: LineEnd }) => void
  /** Ball flight height of pass and shot lines (others stay as they are), as one undo step. */
  setLinesHeight: (ids: string[], height: BallHeight) => void
  moveLine: (id: string, dx: number, dy: number) => void
  /** Removes a bend (not the start or end point). */
  removeLinePoint: (id: string, index: number) => void
  /** Removes all bends: only start and end remain. */
  clearLineBends: (id: string) => void
  setLineSmooth: (id: string, smooth: boolean) => void
  /** "◠ Bogen": turns a line into a circular arc (start, middle handle, end) or back */
  setLineArc: (id: string, on: boolean) => void
  /** Arranged elements (align, distribute, mirror, row/circle/grid) into the current scene, one undo step */
  applyArrangement: (changed: Selection, follow?: boolean) => void
  /** Copies of elements at exactly the given places (new ids and player numbers), selected afterwards; one undo step */
  insertPlacedCopies: (placed: Selection) => void
  /** Radius of an arc line in meters; the middle handle moves, start and end stay */
  setLineArcRadius: (id: string, radius: number) => void
  /** Adds a zone from a template, centered at the given position (meters), and returns its id. */
  addZone: (
    template: Pick<ZoneTemplate, 'shape' | 'goals' | 'width' | 'height' | 'corners'>,
    x: number,
    y: number,
  ) => string
  /** Adds a zone through freely placed corners (field meters) and returns its id. */
  addPolygonZone: (points: Point[], style: { color: string; rounded: boolean }) => string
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
  setStepTiming: (on: boolean) => void
  setFaceRun: (on: boolean) => void
  setAutoPose: (on: boolean) => void
  /** "⏱ Dauer passend": every scene gets the length its ways need (one undo step) */
  fitSceneDurations: () => void
  /** "Szenen aus Schritten": the current scene's numbered steps become a series of scenes; later scenes are replaced (one undo step) */
  addScenesFromSteps: () => void
  /** Arrows without numbers get ①②③ in the order in which they join */
  numberJoinedLines: () => void
  /** Sets the title card as one undo step (`live`: no step, for dragging, sliders and typing between snapshot and pushHistory) */
  setTitleCard: (card: TitleCard | null, live?: boolean) => void
  /**
   * Changes the camera (3D on/off, tilt, turn): the own camera of the current scene if it has one,
   * otherwise the base camera of the drill. Marks the drill as changed, no undo step.
   */
  setCamera: (change: Partial<Camera>) => void
  /** Gives the current scene its own camera (starting from what it shows now) or lets it follow the base camera again; one undo step. */
  setSceneOwnCamera: (own: boolean) => void
  /** Showcase look with one tap (phase AB5): stadium grass, discs and texts on the grass, spotlights, 3D camera; one undo step */
  applyShowcase: () => void
  /** Text look (glow, outline, weight, glow color) in every scene; record = false for live slider moves (no undo step). */
  setTextLook: (ids: string[], look: TextLook, record?: boolean) => void
  /** Pictures and crests on the grass (under everything, flat in 3D) or in front, in every scene */
  setPictureFlat: (ids: string[], flat: boolean) => void
  /** Lean in 3D (0 = upright, 90 = flat), the same in every scene; `record` false while a slider moves */
  setItemsTilt: (ids: string[], tilt: number, record?: boolean, which?: 'tilt' | 'labelTilt') => void
  /** Black and white for texts, text boxes, crests and pictures (all scenes) */
  setItemsMono: (ids: string[], mono: boolean) => void
  /** Texts and text boxes typed in letter by letter in the animation (all scenes) */
  setItemsTypeIn: (ids: string[], on: boolean) => void
  /** Size of one item while a slider moves (no undo step; the slider records one around it). */
  setItemSizeLive: (id: string, size: number) => void
  /** Adds a guide line and returns its id (no undo step, marks the drill as changed). */
  addGuide: (axis: Guide['axis'], at: number) => string
  /** Moves a guide line (no undo step). */
  moveGuide: (id: string, at: number) => void
  /** Removes one guide line, or all with null (no undo step). */
  removeGuide: (id: string | null) => void
}

export const selectItems = (state: DrillState) => currentScene(state).items
export const selectLines = (state: DrillState) => currentScene(state).lines
export const selectZones = (state: DrillState) => currentScene(state).zones

export const useDrillStore = create<DrillState>((rawSet, get) => {
  const set: SetDrill = (partial) =>
    rawSet((state) => withChangeDay(state, withPace(state, typeof partial === 'function' ? partial(state) : partial)))
  return {
  ...stateFromDrill(emptyDrill()),

  ...pitchActions(set, get),
  ...sceneActions(set, get),
  ...selectionActions(set, get),
  ...historyActions(set, get),
  ...styleActions(set, get),
  ...elementActions(set, get),
  ...guideActions(set),
  ...textActions(set),
  ...arcActions(set),
  ...arrangeActions(set),
  ...propertyActions(set, get),
  ...figure3dActions(set),
  ...realFigureActions(set),
  ...gazeActions(set),

  loadDrill: (drill) => rawSet(stateFromDrill(drill)),
  newDrill: () => rawSet({ ...stateFromDrill(emptyDrill()), changedAt: todayIso() }),
  }
})
