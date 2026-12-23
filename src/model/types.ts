import type { TextBoxStyle } from '../items/textBoxStyle'
import type { DrillP3, ItemP3, SceneP3 } from './p3'
import type { RealFigureStyle } from '../realfigures/figureList'
import type { TextFamily } from '../items/fonts'
import type { FieldType } from '../field/dimensions'
import type { PitchStyle } from '../field/pitchStyle'
import type { LinePattern, LineWeight } from '../lines/styles'
import type { DrillInfo } from './drillInfo'
import type { DrillSections } from './drillSections'

export type ItemType =
  | 'player'
  | 'ball'
  | 'cone'
  | 'coneFigure'
  | 'goal'
  | 'minigoal'
  | 'pole'
  | 'slalom'
  | 'dummy'
  | 'poleDummy'
  | 'figureDummy'
  | 'figure'
  | 'flagPole'
  | 'discPole'
  | 'goalFront'
  | 'minigoalFront'
  | 'marker'
  | 'wall'
  | 'ladder'
  | 'hurdle'
  | 'ring'
  | 'flag'
  | 'disc'
  | 'rebounder'
  | 'agility'
  | 'targetSheet'
  | 'hurdleRow'
  | 'medicineBall'
  | 'ballNet'
  | 'bibs'
  | 'bottle'
  | 'bench'
  | 'jumpBox'
  | 'whistle'
  | 'footprints'
  | 'coach'
  | 'referee'
  | 'assistant'
  | 'refereeFigure'
  | 'assistantFigure'
  | 'image'
  | 'crest'
  | 'text'
  | 'textbox'

/** Camera of a drill; zoom and point of view may follow later as optional values. */
export interface Camera {
  /** 3D view on (otherwise the flat view from above) */
  on: boolean
  /** Tilt of the pitch in degrees (15–75) */
  tilt: number
  /** Turn of the pitch in degrees (−180…180), 0 = seen as on screen */
  turn: number
  /**
   * Own camera distance (factor of the larger side of the visible field area, 1–4; smaller =
   * stronger perspective). Missing = the usual distance (from the size of the picture).
   */
  distance?: number
}

/** Colors of shorts and socks; a missing part keeps its usual look. */
export interface Kit {
  shorts?: string
  socks?: string
  /** Second color of a round player symbol: the right half (version 67) */
  half?: string
}

/** Pose of a player figure (item type 'figure'). */
export type FigurePose =
  | 'stand'
  | 'front'
  | 'run'
  | 'sprint'
  | 'pass'
  | 'shoot'
  | 'keeper'
  | 'demand'
  | 'dribble'
  | 'header'
  | 'tackle'
  | 'throwIn'
  | 'keeperDive'
  | 'keeperCatch'
  | 'keeperThrow'

/** Direction a pole on a disc leans to (only type 'discPole'; front = towards the viewer). */
export type PoleLean = 'left' | 'right' | 'front' | 'back'

/** From where the goal is seen (only types 'goalFront' and 'minigoalFront'; left/right = side view, opening to that side). */
export type GoalView = 'front' | 'back' | 'left' | 'right' | 'frontLeft' | 'frontRight'

/** Player symbol filled with a white border (missing), filled without border, or only its outline. */
export type SymbolStyle = 'flat' | 'outline'

/** How a player is drawn; other item types ignore it. */
/** 'badge' = position icon (version 81): glossy disc with the position code. */
export type PlayerShape = 'circle' | 'triangle' | 'cross' | 'shirt' | 'badge'

export type GlowStyle = 'ring' | 'double' | 'dashed' | 'disc' | 'halo'

export interface Item {
  id: string
  type: ItemType
  /** Position in meters, relative to the pitch's top-left corner */
  x: number
  y: number
  /** Rotation in degrees, 0 = facing the right goal */
  rotation: number
  /** Display size factor, 1 = default size */
  size: number
  shape: PlayerShape
  /** Main color; background color for text boxes */
  color: string
  /** Shirt number, or the text of text and text box items */
  label: string
  /** Name tag below a player (line-ups); empty = no tag */
  name: string
  /** Glowing ring to highlight a player */
  highlight: boolean
  /** Dark soft spotlight on the grass under the item (phase AB2; missing = none) */
  spot?: boolean
  /** false: player without facing arrow (missing = with arrow) */
  facing?: boolean
  /** Pose of a player figure (only type 'figure'; missing = standing) */
  pose?: FigurePose
  /** Realistic figure instead of the symbol (only coach and player, version 82): pose and ball per scene, person and shadow in all scenes */
  real?: RealFigureStyle
  /** Extras of the view "3D-Figuren" (version 80; `act`, `face`, `height` per scene, `gk`, `look` in all scenes) */
  p3?: ItemP3
  /** Fixed: cannot be selected or moved on the pitch (missing = free) */
  locked?: boolean
  /** Own opacity 0.05–1, e.g. for faint size labels (missing = fully visible) */
  alpha?: number
  /** Look of a text box / speech bubble (only type 'textbox'; missing = plain rounded box) */
  box?: TextBoxStyle
  /** Lean of a pole on a disc (only type 'discPole'; missing = right) */
  lean?: PoleLean
  /** View of a goal in perspective (only 'goalFront' / 'minigoalFront'; missing = front) */
  view?: GoalView
  /** Look of a player symbol, coach, cone, disc, ring or marker (missing = as usual, with border) */
  symbol?: SymbolStyle
  /** Shorts and socks colors of player figures and jersey players (the shirt is `color`; missing = usual look) */
  kit?: Kit
  /** Border color of a player or number/letter marker drawn "with border" (missing = usual: white for players, dark for markers) */
  rim?: string
  /** Position code shown on a position icon (shape 'badge', version 81; missing = the label) */
  position?: string
  /** Letter color of a position icon (#rrggbb; missing = black or white to fit the fill) */
  badgeText?: string
  /** Color of the highlight glow, for text the glow around the letters (missing = yellow) */
  glowColor?: string
  /** Form of the highlight (missing = ring) */
  glowStyle?: GlowStyle
  /** Size factor of the highlight 0,5–3 (missing = 1) */
  glowSize?: number
  /** Soft shadow behind a highlighted player, dark inside and lighter outwards, strength 0,1–1 (missing = none) */
  glowShade?: number
  /** Glow around the letters of a text, 0.1–1 (only type 'text'; missing = none) */
  textGlow?: number
  /** Outline color around the letters of a text (only type 'text'; missing = none) */
  textOutline?: string
  /** Text in normal weight instead of bold (only type 'text') */
  textThin?: true
  /** Font family of a text (only type 'text'; missing = standard) */
  textFamily?: TextFamily
  /** Italic text (only type 'text') */
  textItalic?: true
  /** Text shown in capital letters (only type 'text'; the label itself keeps its case) */
  textCaps?: true
  /** Extra space between the letters, part of the letter height 0.05–1 (only type 'text') */
  textSpacing?: number
  /** Alignment of the lines of a text (only type 'text'; missing = centered) */
  textAlign?: TextAlign
  /** Line height of a text, 0.8–2 times the letter height (only type 'text'; missing = 1) */
  textLineHeight?: number
  /** Colored band behind every line of a text (only type 'text'; missing = none) */
  textBand?: string
  /** Opacity of the band, 0.1–1 (missing = 0.7) */
  textBandAlpha?: number
  /** Lean backwards in the 3D view, 5–90 degrees (90 = lying flat; texts, text boxes, crests and – since part 3 – standing objects; missing = upright). Was `textTilt` up to version 58. */
  tilt?: number
  /** Lean of the name tag and the number in the 3D view, 5–90 degrees (players, figures, coach, referees; missing = upright) */
  labelTilt?: number
  /** Text painted flat on the grass: under zones, lines and objects, tilts with the pitch in 3D (only type 'text') */
  textFlat?: true
  /** Shown in black and white: colors become greys (only text, text box, crest and picture; missing = in color) */
  mono?: true
  /** Text appears letter by letter in the animation (only 'text' and 'textbox'; phase AB4, version 66) */
  typeIn?: true
  /** Picture or crest painted flat on the grass: under zones, lines and objects, lies flat in 3D (only 'image' and 'crest'); player/coach/referee/marker discs and text boxes lie flat in 3D but stay above lines (versions 63, 65) */
  flat?: true
}

/** Alignment of a multi-line text. */
export type TextAlign = 'left' | 'right'

export interface Point {
  x: number
  y: number
}

/** 'line' is a plain line without arrowhead, e.g. for markings. */
/** free / freeArrow: freehand stroke (finger or pen) without / with arrow head */
export type LineType = 'pass' | 'run' | 'dribble' | 'shot' | 'line' | 'free' | 'freeArrow'

/** Flight height of the ball along a pass or shot line. */
export type BallHeight = 'flat' | 'mid' | 'high'

/** Look of a line end: filled arrowhead, open arrowhead (V), slim long arrowhead, dot, bar ("up to here"), nothing. */
export type LineEnd = 'arrow' | 'open' | 'slim' | 'dot' | 'bar' | 'none'

export type StepShape = 'circle' | 'square' | 'outline'
export type StepPosition = 'start' | 'middle' | 'end'

/** Look of the numbered step badge on a line; the same in every scene. */
export interface StepStyle {
  /** Fill of the badge (ring color for 'outline') */
  fill: string
  /** Color of the digits */
  text: string
  shape: StepShape
  /** Size factor 0.6–2.5 (1 = usual size) */
  size: number
  /** Where on the line the badge sits */
  at: StepPosition
}

export interface Line {
  id: string
  type: LineType
  /** Waypoints in meters: start, any number of bends, end (at least 2) */
  points: Point[]
  /** true: smooth curve through the waypoints; false: straight segments with corners */
  smooth: boolean
  color: string
  pattern: LinePattern
  weight: LineWeight
  /** Number of the action step shown on the line (1, 2, 3 …), or null */
  step: number | null
  /** Look of the step number (missing = black circle, white digits, normal size, in the middle) */
  stepStyle?: StepStyle
  /** Fixed: cannot be selected or moved on the pitch (missing = free) */
  locked?: boolean
  /** Own opacity 0.05–1, e.g. for faint size labels (missing = fully visible) */
  alpha?: number
  /** End at the last point (missing = usual end of the line type: arrowhead, or none for plain lines) */
  head?: LineEnd
  /** End at the first point (missing = none) */
  tail?: LineEnd
  /** Ball flight height of a pass or shot (missing = flat, on the ground) */
  height?: BallHeight
  /** Drawn as a circular arc from the first point through the middle handle to the last (needs exactly 3 points) */
  arc?: true
}

export type ZoneShape = 'rect' | 'triangle' | 'ellipse'

/** Mini goals built into a rectangular zone (small-sided field): none, 2 or 3 per short side. */
export type ZoneGoals = 0 | 4 | 6

/** Marked area on the pitch (e.g. playing field, zone, area around a position). */
export interface Zone {
  id: string
  shape: ZoneShape
  /** Center in meters */
  x: number
  y: number
  /** Size in meters (bounding box before rotation) */
  width: number
  height: number
  rotation: number
  /** Outline color */
  color: string
  fillColor: string
  /** 0 = no fill, 1 = solid */
  fillOpacity: number
  /** Dashed instead of solid outline (kept in step with `pattern`) */
  dashed: boolean
  /** Outline pattern (missing = dashed or solid as `dashed` says) */
  pattern?: LinePattern
  /** Outline thickness (missing = medium, the usual width) */
  weight?: LineWeight
  /** Rounded corners (every outline with straight edges, not circles) */
  rounded?: boolean
  /** Fixed: cannot be selected or moved on the pitch (missing = free) */
  locked?: boolean
  /** Drawn as a soft spotlight without a hard edge, label inside (circles only; phase AB2) */
  spot?: boolean
  /** Own opacity of the whole zone (outline, fill, label), 0.1–1 (missing = 1) */
  alpha?: number
  label: string
  goals: ZoneGoals
  /**
   * Free corner positions (meters, relative to the center, before rotation) for rhombus,
   * trapezoid and other uneven shapes; null = the regular rectangle or triangle.
   */
  corners: Point[] | null
}

/** How fast the players run on the way to the next scene (version 83). */
export type Pace = 'jog' | 'run' | 'sprint'

export interface Scene {
  /** Length of the way to the next scene; with a `pace` it follows from the movements */
  durationMs: number
  /** "Echtes Tempo": everybody runs at this pace and arrives in his own time (missing = every movement takes the whole length) */
  pace?: Pace
  items: Item[]
  lines: Line[]
  zones: Zone[]
  /** Caption shown at the bottom while this scene plays, in PNG/PDF and video (missing = none) */
  caption?: string
  /** Own camera of this scene; the view glides to it from the previous scene (missing = the drill's base camera) */
  camera?: Camera
  /** Remembered camera of the view "3D-Figuren" (version 80) */
  p3?: SceneP3
}

export type Category =
  | 'warmup'
  | 'technique'
  | 'passing'
  | 'shooting'
  | 'tactics'
  | 'game'
  | 'cooldown'

/** Library area: training drill or tactics / line-up. */
export type DrillArea = 'drill' | 'tactic'

export interface Drill {
  title: string
  description: string
  category: Category | null
  area: DrillArea
  /** Players, duration, field size and age group */
  info: DrillInfo
  /** Organisation, Ablauf, Coaching-Punkte, Leichter, Schwerer (only filled parts; missing = none) */
  sections?: DrillSections
  fieldType: FieldType
  /** Pitch color and grid overlay */
  pitch: PitchStyle
  scenes: Scene[]
  /** Imported pictures (id → data URL), used by picture items (id in the label) and the background */
  images?: Record<string, string>
  /** Saved camera: 3D view on/off, tilt and turn (missing = flat view) */
  camera?: Camera
  /** Title card in the top left corner of pictures and videos (missing = none) */
  titleCard?: TitleCard
  /** Guide lines for lining things up while editing, the same in every scene (missing = none; never exported) */
  guides?: Guide[]
  /** Day of the last change (YYYY-MM-DD), shown in the footnote; missing in older drills */
  changedAt?: string
  /** No footnote on this drill's graphics */
  hideFootnote?: boolean
  /** "Schritte nacheinander": numbered lines run one step after the other in the animation (missing = all at once) */
  stepTiming?: true
  /** "Blickrichtung": moving players look where they run in the animation (missing = keep their facing) */
  faceRun?: true
  /** "Haltung automatisch": standing realistic players run, pass … in the animation (version 84; missing = keep their pose) */
  autoPose?: true
  /** Start view of the view "3D-Figuren" (version 80) */
  p3?: DrillP3
}

/**
 * Guide line of the editor ("Hilfslinie"): a straight line across the whole field at a fixed
 * field coordinate. axis 'x' = all points with x = at (across the field), 'y' = with y = at.
 */
export interface Guide {
  id: string
  axis: 'x' | 'y'
  /** Position in meters (field coordinates) */
  at: number
}

/**
 * Place and look of a card over the picture (title card and info cards). All optional;
 * missing values keep the original look: top left, upright, usual size, dark background.
 */
export interface CardLook {
  /** Top left corner as share of the picture width and height (missing = 0 = left/top edge) */
  x?: number
  y?: number
  /** Turn in degrees around the middle of the card (missing = 0) */
  rotation?: number
  /** Size factor 0.4–3 (missing = 1) */
  scale?: number
  /** Background color (missing = dark slate) */
  background?: string
  /** Opacity of the background 0–1 (missing = 0.82) */
  opacity?: number
  /** Text color (missing = white) */
  text?: string
  /** Hidden: kept, but not shown anywhere */
  hidden?: true
  /** Shown only in these scenes (1-based numbers; missing = in all) */
  scenes?: number[]
}

/** Extra card next to the title card ("Unterkarte"), e.g. goal, rules or coaching points. */
export interface InfoCard extends CardLook {
  id: string
  /** Heading in the accent color (may be empty) */
  heading: string
  /** Text below, may have line breaks (may be empty) */
  body: string
  accent: string
}

/** Title card ("Titelkarte"): kicker line and accent color; title and subtitle come from the drill and the scene caption. */
export interface TitleCard extends CardLook {
  /** Small line above the title, e.g. "83-P9 · Funktion" (may be empty) */
  kicker: string
  /** Accent color of the kicker, the dot and the bar */
  accent: string
  /** Further cards (missing = none) */
  cards?: InfoCard[]
}
