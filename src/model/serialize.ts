import { FAMILY_VALUES, type TextFamily } from '../items/fonts'
import { unifyLocked } from './lockedScenes'
import { parseSurround } from '../field/surround'
import { LYING_TYPES } from '../perspective/upright'
import { SPOT_TYPES } from '../items/spotlight'
import { parseSections } from './drillSections'
import { parseTextBoxStyle } from '../items/textBoxStyle'
import { FIELD_TYPES, MAX_AREA, MIN_AREA, type FieldArea, type FieldType } from '../field/dimensions'
import type { Orientation } from '../field/orientation'
import {
  DEFAULT_PITCH_STYLE,
  NEW_DRILL_PITCH_STYLE,
  GRID_ORDER,
  MAX_CUSTOM_PARTS,
  MAX_NOTES_LENGTH,
  MAX_CUSTOM_SIZE,
  type CustomGrid,
  LIGHTING_OPTIONS,
  isMowPattern,
  parseTurf,
  MOWING_OPTIONS,
  type Lighting,
  type GridLabelStyle,
  GRID_LABEL_KINDS,
  GRID_LABEL_POSITIONS,
  GRID_LABEL_SIZES,
  type LightSource,
  type PitchGradient,
  GRADIENT_DIRECTIONS,
  isHexColor,
  LIGHT_KINDS,
  LIGHT_SOURCES,
  type Mowing,
  PITCH_LINE_WIDTHS,
  type PitchLineWidth,
  PITCH_COLOR_ORDER,
  type GridType,
  type PitchColor,
  type PitchStyle,
  cleanFunctional,
  cleanTweaks,
  FUNNEL_DEFAULTS,
  funnelLook,
  marksAlpha,
  funnelSizes,
  MARKS_OPACITY,
  PRESS_COLORS,
  hasMarks,
  type PitchMarks,
} from '../field/pitchStyle'
import { clampItemSize, PLAYER_SHAPES } from '../items/palette'
import {
  clampFillOpacity,
  clampZoneSize,
  DEFAULT_ZONE_FILL_OPACITY,
  MAX_CORNERS,
  MAX_ZONE_SIZE,
  MIN_CORNERS,
  ZONE_GOAL_OPTIONS,
  ZONE_SHAPES,
} from '../items/zones'
import { legacyBendToPoints } from '../lines/geometry'
import { cleanCaption } from '../animation/caption'
import { DEFAULT_PACE, isPace } from '../animation/pace'
import { parseRealFigure } from '../realfigures/figureList'
import { parseDrillP3, parseItemP3, parseSceneP3 } from './p3'
import { BALL_HEIGHTS } from '../lines/ballHeight'
import { isDefaultCamera, normalizeCamera } from '../perspective/camera'
import { clampStep, parseStepStyle } from '../lines/steps'
import { MAX_BODY_LENGTH, MAX_HEADING_LENGTH, MAX_INFO_CARDS, MAX_KICKER_LENGTH, parseCardLook, TITLE_CARD_ACCENTS } from '../animation/titleCard'
import { drillInfoFromData, EMPTY_DRILL_INFO } from './drillInfo'
import { defaultPattern, LINE_ENDS, LINE_PATTERNS, LINE_WEIGHTS, type LinePattern, type LineWeight } from '../lines/styles'
import { clampBandAlpha, clampLineHeight, clampTilt } from '../items/textLook'
import { canBeMono } from '../items/mono'
import { canTypeIn } from '../animation/typeIn'
import type {
  TextAlign,
  Camera,
  Category,
  Drill,
  DrillArea,
  Guide,
  TitleCard,
  InfoCard,
  Item,
  ItemType,
  Kit,
  Line,
  BallHeight,
  LineEnd,
  LineType,
  PlayerShape,
  Point,
  Scene,
  Zone,
  ZoneGoals,
  ZoneShape,
  FigurePose,
  PoleLean,
  GlowStyle,
  GoalView,
  SymbolStyle,
} from './types'

export const FILE_FORMAT = 'trainingsplaner-drill'
// Version 2: lines with any number of waypoints (version 1 had start, end and one control point).
// Version 3: zones in scenes.
// Version 4: text boxes, player name tags and highlight, zone fill color and opacity.
// Version 5: equipment items (mini goal, slalom, dummy, wall, ladder) and zones with goals.
// Version 6: zones with free corners (rhombus, trapezoid, uneven shapes).
// Version 7: line patterns and weights, plain lines, zones with any number of corners.
// Version 8: numbered action steps on lines.
// Version 9: drill info (players, duration, field size, age group).
// Version 10: hurdle, ring, flag, marker disc and rebounder.
// Version 11: library area (training drill or tactics / line-up).
// Version 12: corner section fields (cornerLeft, cornerRight).
// Version 13: freehand lines (free, freeArrow).
// Version 14: more grids (zones without numbers, letter zones, own grid with sizes).
// Version 15: shirt-shaped players and coach items.
// Version 16: grass designs, pitch line width/color/rounded corners, ball designs, coordination grid.
// Version 17: mowing patterns, lighting, extra line weights.
// Version 20: reshaped circle zones, light source/kind, own pitch gradient, own grid labels.
// Version 18: players without facing arrow, polygon zone, perspective dummies.
// Version 19: imported pictures (picture items, background picture).
// Version 23: grid "lanes with cross lines".
// Version 24: player figures with poses.
// Version 25: number and letter markers.
// Version 26: own size of the empty field (small-sided training fields).
// Version 30: own opacity of zones.
// Version 31: text box shapes, fonts and speech bubbles.
// Version 32: flag with pole, leaning poles on discs, goal seen from the front, new figure poses.
// Version 33: full-size goal seen from behind or the side.
// Version 34: mini goal seen from the front, behind or the side; player symbols flat or as outline.
// Version 35: speech bubbles with freely dragged tail tip, own size and text color.
// Version 36: text box border thickness and pattern, text boxes without fill (frame only).
// Version 37: day of the last change and footnote switch of the drill.
// Version 38: line ends (arrowhead, open or slim arrowhead, dot, bar, none) at both ends of a line;
//   more equipment (target sheet, mini hurdle row, medicine ball, ball net, bibs, bottle, bench, jump box, whistle, footprints).
// Version 39: referee and assistant (round badge and figure seen from the side).
// Version 40: shorts and socks colors (kit) of player figures and jersey players.
// Version 41: more figure poses (dribbling, header, sliding tackle, throw-in, goalkeeper dives, catches, throws).
// Version 42: scene captions.
// Version 43: saved camera (3D view on/off, tilt, turn).
// Version 44: own camera per scene.
// Version 45: ball flight height of pass and shot lines.
// Version 46: border color of players and number/letter markers, color of the highlight glow,
//   zones with up to 64 corners (before 32).
// Version 47: guide lines of the editor.
// Version 48: text look (glow, outline, normal weight) and texts up to 25 × size.
// Version 49: text font, italic, capitals, letter spacing, text on the grass; font of text boxes;
//   title card of the drill.
// Version 50: lines as circular arcs (`arc`).
// Version 51: pictures and crests on the grass (`flat`), bigger up to the pitch width.
// Version 52: look of the step numbers on lines (`stepStyle`).
// Version 53: title card placed, turned, sized and colored, shown in chosen scenes, info cards (`titleCard.cards`).
// Version 54: own camera distance (`camera.distance`, strength of the perspective).
// Version 55: numbered lines run one step after the other (`stepTiming`).
// Version 56: moving players look where they run (`faceRun`).
// Version 57: fixed parts of the description (`sections`: organisation, procedure, coaching, easier, harder).
// Version 58: text alignment, line height, band and lean in 3D (`textAlign`, `textLineHeight`, `textBand`, `textBandAlpha`, `textTilt`) and black and white for texts, text boxes, crests and pictures (`mono`).
// Version 59: lean in 3D for texts, text boxes, crests and objects (`tilt`, was `textTilt` for texts only) and for names and numbers (`labelTilt`).
// Version 60/61: stadium grass designs.
// Version 62: surroundings of the pitch (`pitch.surround`: running track or boards with text and crest).
// Version 63: player, coach, referee and marker discs lying on the grass (`flat`).
// Version 64: spotlights under items and as soft circle zones (`spot`).
// Version 65: coaching label (text box shape 'label') and text boxes lying on the grass (`flat`).
// Version 67: two-colored round players (`kit.half`), half pitch on the other side (field type 'halfRight'), numbered figure dummies.
// Version 68: zone grids with 9, 15 and 30 zones.
// Version 69: pressing marks `pitch.marks` (lines, zones, funnel).
// Version 70: adjustable funnel (`funnelDepth`, `funnelEnd`, `funnelWidth`).
// Version 71: funnel color and opacity (`funnelColor`, `funnelAlpha`).
// Version 72: half-spaces, ball side / far side, functional zones and opacity of the marks (`halfSpaces`, `ballSide`, `functional`, `alpha`).
// Version 66: texts and text boxes typed in during the animation (`typeIn`).
// Version 73: own text and place of the mark labels (`marks.tweaks`).
// Version 74: marks can be moved and have a line thickness (`mx`, `my`, `w` in `marks.tweaks`).
// Version 75: designs `grassKaro` (big check, darker rows), `grassLightFlat`, `grassLightStripes` and `grassDarkStripes` (12 stripes), the check pattern has cells of a fixed size in meters, standing cone `coneFigure`, goal views `frontLeft`/`frontRight`.
// Version 76: stadium around the pitch (`pitch.surround.kind` 'stadium' with `lanes`, `track`, `stand`, `colors`).
// Version 77: board text color `surround.textColor`, rounded board ring `surround.rounded`, design `darkKaro`.
// Version 78: `pitch.marks.tweaks` line kind `s` (solid/dashed/dotted), thicker `w` 2 and 4; labels no longer follow `mx`/`my`.
// Version 79: mark tweaks `c` (own color), `ls` (label size), `lh` (label off), thicker `w` up to 12; highlight look `glowStyle`, `glowSize`, `glowShade`; opacity of marks down to 10 %.
// Version 80: extras of the view "3D-Figuren" in `p3` (item: `act`, `height`, `gk`, `look`, `face`; scene: `cam`; drill: `view`), as in the standalone 3D planner.
// Version 81: football stadium around the pitch (`pitch.surround.kind` 'arena' with `arenaColors`; the briefly published first arena with `colors`/`rim` still loads); player shape 'badge' (position icon) with `position` and `badgeText`.
// Version 82: realistic figures (`real` at coach and player: `id`, `ball`, `noShadow`); unknown ids show the usual symbol.
// Version 83: pace of a scene (`pace` jog/run/sprint, "Echtes Tempo"); missing = fixed length as before.
// Version 84: standing realistic players show what they do while playing (`autoPose`).
// Version 85: special mowing patterns (`pitch.mowPattern`); `mowing` holds the closest usual pattern for older versions.
// Version 86: own turf of the turf editor (`pitch.turf`); color and mowing hold the closest usual design for older versions.
// Version 87: picture on the own turf (`turf.picture`: mown in, painted or a photo of grass; the picture itself in `images`).
export const FILE_VERSION = 87
const FIGURE_POSES: FigurePose[] = [
  'stand', 'front', 'run', 'sprint', 'pass', 'shoot', 'keeper', 'demand',
  'dribble', 'header', 'tackle', 'throwIn', 'keeperDive', 'keeperCatch', 'keeperThrow',
]
export const GLOW_STYLES: GlowStyle[] = ['ring', 'double', 'dashed', 'disc', 'halo']
const POLE_LEANS: PoleLean[] = ['left', 'right', 'front', 'back']
const GOAL_VIEWS: GoalView[] = ['front', 'back', 'left', 'right', 'frontLeft', 'frontRight']
const SYMBOL_STYLES: SymbolStyle[] = ['flat', 'outline']
export const DEFAULT_SCENE_DURATION_MS = 2000
export const DEFAULT_TITLE = 'Unbenannte Übung'

const ITEM_TYPES: ItemType[] = [
  'player',
  'ball',
  'cone',
  'coneFigure',
  'goal',
  'minigoal',
  'pole',
  'slalom',
  'dummy',
  'poleDummy',
  'figureDummy',
  'figure',
  'flagPole',
  'discPole',
  'goalFront',
  'minigoalFront',
  'marker',
  'wall',
  'ladder',
  'hurdle',
  'ring',
  'flag',
  'disc',
  'rebounder',
  'agility',
  'targetSheet',
  'hurdleRow',
  'medicineBall',
  'ballNet',
  'bibs',
  'bottle',
  'bench',
  'jumpBox',
  'whistle',
  'footprints',
  'coach',
  'referee',
  'assistant',
  'refereeFigure',
  'assistantFigure',
  'image',
  'crest',
  'text',
  'textbox',
]
const LINE_TYPES: LineType[] = ['pass', 'run', 'dribble', 'shot', 'line', 'free', 'freeArrow']
export const CATEGORIES: Category[] = [
  'warmup',
  'technique',
  'passing',
  'shooting',
  'tactics',
  'game',
  'cooldown',
]

/** Thrown when a file cannot be loaded; the message is shown to the user. */
export class DrillFileError extends Error {}

export function emptyDrill(): Drill {
  return {
    title: DEFAULT_TITLE,
    description: '',
    category: null,
    area: 'drill',
    info: { ...EMPTY_DRILL_INFO },
    fieldType: 'full',
    pitch: { ...NEW_DRILL_PITCH_STYLE },
    scenes: [{ durationMs: DEFAULT_SCENE_DURATION_MS, pace: DEFAULT_PACE, items: [], lines: [], zones: [] }],
    // New drills play numbered steps one after the other; older files keep playing everything at once.
    stepTiming: true,
    faceRun: true,
    autoPose: true,
  }
}

export function serializeDrill(drill: Drill): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, ...drill }, null, 2)
}

/** Parses and validates a saved drill. Throws DrillFileError with a German message. */
export function parseDrill(text: string): Drill {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new DrillFileError('Die Datei ist keine gültige JSON-Datei.')
  }
  if (!isRecord(data) || data.format !== FILE_FORMAT) {
    throw new DrillFileError('Die Datei ist keine Übung aus dem Trainingsplaner.')
  }
  if (typeof data.version !== 'number' || data.version > FILE_VERSION) {
    throw new DrillFileError('Die Datei stammt aus einer neueren Version des Trainingsplaners.')
  }
  return drillFromData(data)
}

/** Validates a drill object (without file header). Throws DrillFileError. */
export function drillFromData(data: unknown): Drill {
  if (
    !isRecord(data) ||

    typeof data.title !== 'string' ||
    typeof data.description !== 'string' ||
    !FIELD_TYPES.includes(data.fieldType as FieldType) ||
    !Array.isArray(data.scenes) ||
    data.scenes.length === 0 ||
    // Category was added later; older files have none.
    !(data.category === undefined || data.category === null || CATEGORIES.includes(data.category as Category))
  ) {
    throw corrupt()
  }
  const info = drillInfoFromData(data.info)
  if (!info) throw corrupt()
  // The area was added in version 11; older drills are training drills.
  if (!(data.area === undefined || data.area === 'drill' || data.area === 'tactic')) throw corrupt()
  return {
    title: data.title,
    description: data.description,
    area: (data.area as DrillArea | undefined) ?? 'drill',
    info,
    // Version 57.
    ...(parseSections(data.sections) ? { sections: parseSections(data.sections) } : {}),
    category: (data.category as Category | undefined) ?? null,
    fieldType: data.fieldType as FieldType,
    pitch: parsePitchStyle(data.pitch),
    scenes: unifyLocked(data.scenes.map(parseScene)),
    ...parseImages(data.images),
    // Day of the last change and the footnote switch were added in version 37.
    ...(typeof data.changedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.changedAt) ? { changedAt: data.changedAt } : {}),
    ...(data.hideFootnote === true ? { hideFootnote: true } : {}),
    // Version 55.
    ...(data.stepTiming === true ? { stepTiming: true as const } : {}),
    // Version 56.
    ...(data.faceRun === true ? { faceRun: true as const } : {}),
    // Version 84.
    ...(data.autoPose === true ? { autoPose: true as const } : {}),
    ...parseCamera(data.camera),
    ...parseGuides(data.guides),
    ...parseTitleCard(data.titleCard),
    // 3D extras (version 80).
    ...((p3) => (p3 ? { p3 } : {}))(parseDrillP3(data.p3)),
  }
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** Title card (version 49); place, look and info cards since version 53. A broken card is left out. */
function parseTitleCard(value: unknown): { titleCard?: TitleCard } {
  if (!isRecord(value) || typeof value.kicker !== 'string' || typeof value.accent !== 'string' || !HEX_COLOR.test(value.accent)) return {}
  const cards = Array.isArray(value.cards) ? value.cards.flatMap(parseInfoCard).slice(0, MAX_INFO_CARDS) : []
  return {
    titleCard: {
      ...parseCardLook(value),
      kicker: value.kicker.slice(0, MAX_KICKER_LENGTH),
      accent: value.accent,
      ...(cards.length > 0 ? { cards } : {}),
    },
  }
}

function parseInfoCard(value: unknown): InfoCard[] {
  if (!isRecord(value) || typeof value.id !== 'string') return []
  return [
    {
      ...parseCardLook(value),
      id: value.id,
      heading: typeof value.heading === 'string' ? value.heading.slice(0, MAX_HEADING_LENGTH) : '',
      body: typeof value.body === 'string' ? value.body.slice(0, MAX_BODY_LENGTH) : '',
      accent: typeof value.accent === 'string' && HEX_COLOR.test(value.accent) ? value.accent : TITLE_CARD_ACCENTS[0].value,
    },
  ]
}

/** Most guide lines a drill keeps (more are a broken file). */
export const MAX_GUIDES = 100

/** Guide lines came in version 47; none are left out. */
function parseGuides(value: unknown): { guides?: Guide[] } {
  if (value === undefined) return {}
  if (!Array.isArray(value) || value.length > MAX_GUIDES) throw corrupt()
  const guides = value.map((g): Guide => {
    if (!isRecord(g) || typeof g.id !== 'string' || (g.axis !== 'x' && g.axis !== 'y') || !isNumber(g.at)) throw corrupt()
    return { id: g.id, axis: g.axis, at: Math.round(g.at * 100) / 100 }
  })
  return guides.length > 0 ? { guides } : {}
}

/** The camera came in version 43; the usual flat view is left out. */
function parseCamera(value: unknown): { camera?: Camera } {
  if (value === undefined) return {}
  const camera = cameraFromData(value)
  return isDefaultCamera(camera) ? {} : { camera }
}

function cameraFromData(value: unknown): Camera {
  if (!isRecord(value) || typeof value.on !== 'boolean' || !isNumber(value.tilt) || !isNumber(value.turn)) throw corrupt()
  if (value.distance !== undefined && !isNumber(value.distance)) throw corrupt()
  return normalizeCamera({ on: value.on, tilt: value.tilt, turn: value.turn, ...(value.distance !== undefined ? { distance: value.distance } : {}) })
}

/** Pictures were added in version 19; only data URLs of pictures are accepted. */
function parseImages(value: unknown): { images?: Record<string, string> } {
  if (value === undefined) return {}
  if (!isRecord(value)) throw corrupt()
  const images: Record<string, string> = {}
  for (const [id, src] of Object.entries(value)) {
    if (typeof src !== 'string' || !src.startsWith('data:image/')) throw corrupt()
    images[id] = src
  }
  return Object.keys(images).length > 0 ? { images } : {}
}

/** Turns a title into a safe file name (without extension). */
export function fileNameFromTitle(title: string): string {
  const cleaned = title
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\p{Cc}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned || 'uebung'
}

const clampGlow = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function corrupt(): DrillFileError {
  return new DrillFileError('Die Datei ist beschädigt oder unvollständig.')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Pressing marks (version 69): unknown values drop out, nothing on = no marks. */
function parseMarks(value: unknown): PitchMarks | undefined {
  if (!isRecord(value)) return undefined
  const marks: PitchMarks = {}
  if (value.dir === 'left') marks.dir = 'left'
  if (value.pressLines === true) marks.pressLines = true
  if (value.pressZones === true) marks.pressZones = true
  if (value.halfSpaces === true) marks.halfSpaces = true
  if (value.ballSide === 'top' || value.ballSide === 'bottom') marks.ballSide = value.ballSide
  const functional = cleanFunctional(value.functional)
  if (functional.length > 0) marks.functional = functional
  const tweaks = cleanTweaks(value.tweaks)
  if (tweaks) marks.tweaks = tweaks
  if (isNumber(value.alpha) && marksAlpha({ alpha: value.alpha }) !== MARKS_OPACITY) marks.alpha = marksAlpha({ alpha: value.alpha })
  if (value.funnel === 'center' || value.funnel === 'wide') {
    marks.funnel = value.funnel
    // Sizes only count with a funnel; wrong values fall back to the usual ones, odd ones are kept in range.
    const sizes = funnelSizes({
      funnelDepth: isNumber(value.funnelDepth) ? value.funnelDepth : undefined,
      funnelEnd: isNumber(value.funnelEnd) ? value.funnelEnd : undefined,
      funnelWidth: isNumber(value.funnelWidth) ? value.funnelWidth : undefined,
    })
    if (isNumber(value.funnelDepth) && sizes.depth !== FUNNEL_DEFAULTS.depth) marks.funnelDepth = sizes.depth
    if (isNumber(value.funnelEnd) && sizes.end !== FUNNEL_DEFAULTS.end) marks.funnelEnd = sizes.end
    if (isNumber(value.funnelWidth) && sizes.width !== FUNNEL_DEFAULTS.width) marks.funnelWidth = sizes.width
    const look = funnelLook({
      funnelColor: typeof value.funnelColor === 'string' ? value.funnelColor : undefined,
      funnelAlpha: isNumber(value.funnelAlpha) ? value.funnelAlpha : undefined,
    })
    if (typeof value.funnelColor === 'string' && HEX_COLOR.test(value.funnelColor) && look.color.toLowerCase() !== PRESS_COLORS.funnel) marks.funnelColor = look.color.toLowerCase()
    if (isNumber(value.funnelAlpha) && look.alpha !== MARKS_OPACITY) marks.funnelAlpha = look.alpha
  }
  return hasMarks(marks) ? marks : undefined
}

function isFieldArea(value: unknown): value is FieldArea {
  return (
    isRecord(value) &&
    isNumber(value.length) &&
    isNumber(value.width) &&
    value.length >= MIN_AREA &&
    value.length <= MAX_AREA &&
    value.width >= MIN_AREA &&
    value.width <= MAX_AREA
  )
}

/** Pitch style was added later; older files get the default green pitch without grid. */
export function parsePitchStyle(value: unknown): PitchStyle {
  if (value === undefined) return { ...DEFAULT_PITCH_STYLE }
  if (
    !isRecord(value) ||
    !PITCH_COLOR_ORDER.includes(value.color as PitchColor) ||
    !GRID_ORDER.includes(value.grid as GridType)
  ) {
    throw corrupt()
  }
  // Orientation was added later; older files are landscape.
  if (!(value.orientation === undefined || value.orientation === 'landscape' || value.orientation === 'portrait')) {
    throw corrupt()
  }
  const customGrid = value.customGrid === undefined ? undefined : parseCustomGrid(value.customGrid)
  const surround = parseSurround(value.surround)
  const marks = parseMarks(value.marks)
  // Background picture: version 19.
  if (
    !(value.background === undefined || typeof value.background === 'string') ||
    !(value.backgroundOpacity === undefined || (isNumber(value.backgroundOpacity) && value.backgroundOpacity > 0 && value.backgroundOpacity <= 1))
  ) {
    throw corrupt()
  }
  // Line settings were added in version 16; missing values mean the usual lines.
  if (
    !(value.lineWidth === undefined || PITCH_LINE_WIDTHS.some((w) => w.value === value.lineWidth)) ||
    !(value.lineColor === undefined || typeof value.lineColor === 'string') ||
    !(value.roundedCorners === undefined || typeof value.roundedCorners === 'boolean') ||
    // Retreat lines and notes below the pitch: version 22.
    !(value.retreatLines === undefined || typeof value.retreatLines === 'boolean') ||
    !(value.showNotes === undefined || typeof value.showNotes === 'boolean') ||
    !(value.notes === undefined || (typeof value.notes === 'string' && value.notes.length <= MAX_NOTES_LENGTH)) ||
    // Mowing and lighting were added in version 17.
    !(value.mowing === undefined || MOWING_OPTIONS.some((o) => o.value === value.mowing)) ||
    !(value.lighting === undefined || LIGHTING_OPTIONS.some((o) => o.value === value.lighting)) ||
    // Light source, light kind and own gradient: version 20.
    !(value.lightSource === undefined || LIGHT_SOURCES.some((o) => o.value === value.lightSource)) ||
    !(value.lightKind === undefined || LIGHT_KINDS.some((o) => o.value === value.lightKind)) ||
    !(value.gradient === undefined || isGradient(value.gradient)) ||
    !(value.gridLabelStyle === undefined || isGridLabelStyle(value.gridLabelStyle)) ||
    // Own size of the empty field: version 26.
    !(value.area === undefined || isFieldArea(value.area))
  ) {
    throw corrupt()
  }
  return {
    color: value.color as PitchColor,
    grid: value.grid as GridType,
    orientation: (value.orientation as Orientation | undefined) ?? 'landscape',
    ...(customGrid ? { customGrid } : {}),
    ...(value.lineWidth && value.lineWidth !== 'normal' ? { lineWidth: value.lineWidth as PitchLineWidth } : {}),
    ...(typeof value.lineColor === 'string' ? { lineColor: value.lineColor } : {}),
    ...(value.roundedCorners === true ? { roundedCorners: true } : {}),
    ...(value.retreatLines === true ? { retreatLines: true } : {}),
    ...(marks ? { marks } : {}),
    ...(value.showNotes === true ? { showNotes: true } : {}),
    ...(typeof value.notes === 'string' && value.notes !== '' ? { notes: value.notes } : {}),
    ...(typeof value.mowing === 'string' ? { mowing: value.mowing as Mowing } : {}),
    // Version 85; unknown patterns of later versions fall back to `mowing`.
    ...(isMowPattern(value.mowPattern) ? { mowPattern: value.mowPattern } : {}),
    // Version 86; a broken turf falls back to the usual design.
    ...(parseTurf(value.turf) ? { turf: parseTurf(value.turf) } : {}),
    ...(typeof value.lighting === 'string' ? { lighting: value.lighting as Lighting } : {}),
    ...(value.lightSource && value.lightSource !== 'center' ? { lightSource: value.lightSource as LightSource } : {}),
    ...(value.lightKind === 'vignette' ? { lightKind: 'vignette' as const } : {}),
    ...(isGradient(value.gradient)
      ? { gradient: { from: value.gradient.from, to: value.gradient.to, direction: value.gradient.direction } }
      : {}),
    ...(isFieldArea(value.area) ? { area: { length: value.area.length, width: value.area.width } } : {}),
    ...(isGridLabelStyle(value.gridLabelStyle)
      ? {
          gridLabelStyle: {
            kind: value.gridLabelStyle.kind,
            position: value.gridLabelStyle.position,
            size: value.gridLabelStyle.size,
          },
        }
      : {}),
    ...(typeof value.background === 'string' ? { background: value.background } : {}),
    ...(isNumber(value.backgroundOpacity) ? { backgroundOpacity: value.backgroundOpacity } : {}),
    // Surroundings: version 62; unknown values are left out.
    ...(surround ? { surround } : {}),
  }
}

function isGridLabelStyle(value: unknown): value is GridLabelStyle {
  return (
    isRecord(value) &&
    GRID_LABEL_KINDS.some((k) => k.value !== null && k.value === value.kind) &&
    GRID_LABEL_POSITIONS.some((p) => p.value === value.position) &&
    GRID_LABEL_SIZES.some((z) => z.value === value.size)
  )
}

function isGradient(value: unknown): value is PitchGradient {
  return (
    isRecord(value) &&
    isHexColor(value.from) &&
    isHexColor(value.to) &&
    GRADIENT_DIRECTIONS.some((d) => d.value === value.direction)
  )
}

function parseCustomGrid(value: unknown): CustomGrid {
  const sizes = (list: unknown): number[] => {
    if (
      !Array.isArray(list) ||
      list.length === 0 ||
      list.length > MAX_CUSTOM_PARTS ||
      !list.every((n) => isNumber(n) && n > 0 && n <= MAX_CUSTOM_SIZE)
    ) {
      throw corrupt()
    }
    return list as number[]
  }
  if (!isRecord(value)) throw corrupt()
  return { columns: sizes(value.columns), rows: sizes(value.rows) }
}

function parsePoint(value: unknown): Point {
  if (!isRecord(value) || !isNumber(value.x) || !isNumber(value.y)) throw corrupt()
  return { x: value.x, y: value.y }
}

/** Fixed elements (version 28): cannot be selected or moved on the pitch. */
function lockedOf(value: Record<string, unknown>): { locked?: true } {
  // Lenient: files written by hand sometimes say "true" as text; anything else means not fixed.
  return value.locked === true || value.locked === 'true' ? { locked: true } : {}
}

/** Own opacity of items and lines (version 29), kept between 0.05 and 1. */
function alphaOf(value: Record<string, unknown>): { alpha?: number } {
  if (value.alpha === undefined) return {}
  if (!isNumber(value.alpha)) throw corrupt()
  const alpha = Math.min(1, Math.max(0.05, value.alpha))
  return alpha < 1 ? { alpha } : {}
}

function parseItem(value: unknown): Item {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !ITEM_TYPES.includes(value.type as ItemType) ||
    !isNumber(value.x) ||
    !isNumber(value.y) ||
    !isNumber(value.rotation) ||
    // Size was added later; older files have none.
    !(value.size === undefined || isNumber(value.size)) ||
    // Shape was added later; older files only have circles.
    !(value.shape === undefined || PLAYER_SHAPES.includes(value.shape as PlayerShape)) ||
    typeof value.color !== 'string' ||
    typeof value.label !== 'string' ||
    // Name tag and highlight were added in version 4.
    !(value.name === undefined || typeof value.name === 'string') ||
    !(value.highlight === undefined || typeof value.highlight === 'boolean') ||
    // The facing switch was added in version 18.
    !(value.facing === undefined || typeof value.facing === 'boolean') ||
    // Player figures came in version 24.
    !(value.pose === undefined || FIGURE_POSES.includes(value.pose as FigurePose))
  ) {
    throw corrupt()
  }
  // Text box shapes and speech bubbles came in version 31.
  const box = value.box === undefined ? undefined : parseTextBoxStyle(value.box)
  if (box === null) throw corrupt()
  // Leaning poles came in version 32.
  if (!(value.lean === undefined || POLE_LEANS.includes(value.lean as PoleLean))) throw corrupt()
  // Goal seen from behind or the side came in version 33.
  if (!(value.view === undefined || GOAL_VIEWS.includes(value.view as GoalView))) throw corrupt()
  // Player symbols without border or as outline came in version 34.
  if (!(value.symbol === undefined || SYMBOL_STYLES.includes(value.symbol as SymbolStyle))) throw corrupt()
  // Shorts and socks colors came in version 40.
  const kit = parseKit(value.kit)
  // Border colors came in version 46.
  if (!(value.rim === undefined || typeof value.rim === 'string')) throw corrupt()
  if (!(value.glowColor === undefined || typeof value.glowColor === 'string')) throw corrupt()
  return {
    ...alphaOf(value),
    ...lockedOf(value),
    id: value.id,
    type: value.type as ItemType,
    x: value.x,
    y: value.y,
    rotation: value.rotation,
    size: value.size === undefined ? 1 : clampItemSize(value.size, value.type as string),
    shape: (value.shape as PlayerShape | undefined) ?? 'circle',
    color: value.color,
    label: value.label,
    name: (value.name as string | undefined) ?? '',
    highlight: (value.highlight as boolean | undefined) ?? false,
    // Spotlight under the item (version 64).
    ...(value.spot === true && SPOT_TYPES.includes(value.type as ItemType) ? { spot: true as const } : {}),
    ...(value.facing === false ? { facing: false } : {}),
    ...(value.pose !== undefined ? { pose: value.pose as FigurePose } : {}),
    ...(box && Object.keys(box).length > 0 ? { box } : {}),
    ...(value.lean !== undefined ? { lean: value.lean as PoleLean } : {}),
    ...(value.view !== undefined && value.view !== 'front' ? { view: value.view as GoalView } : {}),
    ...(value.symbol !== undefined ? { symbol: value.symbol as SymbolStyle } : {}),
    ...(kit ? { kit } : {}),
    ...(typeof value.rim === 'string' && value.rim ? { rim: value.rim } : {}),
    // Position icon (version 81): code and letter color, only for players.
    ...badgeOf(value),
    ...(typeof value.glowColor === 'string' && value.glowColor ? { glowColor: value.glowColor } : {}),
    // Highlight look (version 79): unknown values drop out, usual values are not written.
    ...(GLOW_STYLES.includes(value.glowStyle as GlowStyle) && value.glowStyle !== 'ring' ? { glowStyle: value.glowStyle as GlowStyle } : {}),
    ...(isNumber(value.glowSize) && Math.round(clampGlow(value.glowSize, 0.5, 3) * 100) !== 100 ? { glowSize: Math.round(clampGlow(value.glowSize, 0.5, 3) * 100) / 100 } : {}),
    ...(isNumber(value.glowShade) && value.glowShade >= 0.05 ? { glowShade: Math.round(clampGlow(value.glowShade, 0.1, 1) * 100) / 100 } : {}),
    // Text look (version 48): glow, outline and normal weight.
    ...(isNumber(value.textGlow) && value.textGlow > 0 ? { textGlow: Math.min(1, Math.max(0.1, Math.round(value.textGlow * 100) / 100)) } : {}),
    ...(typeof value.textOutline === 'string' && value.textOutline ? { textOutline: value.textOutline } : {}),
    ...(value.textThin === true ? { textThin: true as const } : {}),
    // Font, italic, capitals, letter spacing and "on the grass" (version 49).
    ...(FAMILY_VALUES.includes(value.textFamily as TextFamily) ? { textFamily: value.textFamily as TextFamily } : {}),
    ...(value.textItalic === true ? { textItalic: true as const } : {}),
    ...(value.textCaps === true ? { textCaps: true as const } : {}),
    ...(isNumber(value.textSpacing) && value.textSpacing > 0 ? { textSpacing: Math.min(1, Math.max(0.05, Math.round(value.textSpacing * 100) / 100)) } : {}),
    ...(value.textFlat === true ? { textFlat: true as const } : {}),
    // Alignment, line height and band (version 58).
    ...(value.textAlign === 'left' || value.textAlign === 'right' ? { textAlign: value.textAlign as TextAlign } : {}),
    ...(isNumber(value.textLineHeight) && value.textLineHeight !== 1 ? { textLineHeight: clampLineHeight(value.textLineHeight) } : {}),
    ...(typeof value.textBand === 'string' && value.textBand ? { textBand: value.textBand } : {}),
    ...(isNumber(value.textBandAlpha) ? { textBandAlpha: clampBandAlpha(value.textBandAlpha) } : {}),
    // Lean in 3D (version 59 `tilt`; version 58 had `textTilt` for texts).
    ...((t) => (isNumber(t) && clampTilt(t) > 0 ? { tilt: clampTilt(t) } : {}))(value.tilt ?? value.textTilt),
    ...(isNumber(value.labelTilt) && clampTilt(value.labelTilt) > 0 ? { labelTilt: clampTilt(value.labelTilt) } : {}),
    // Black and white (version 58).
    ...(value.mono === true && canBeMono(String(value.type)) ? { mono: true as const } : {}),
    ...(value.typeIn === true && canTypeIn(value.type as ItemType) ? { typeIn: true as const } : {}),
    // Picture or crest on the grass (version 51).
    ...(value.flat === true && (value.type === 'image' || value.type === 'crest' || LYING_TYPES.includes(value.type as ItemType)) ? { flat: true as const } : {}),
    // Realistic figure (version 82).
    ...((real) => (real ? { real } : {}))(parseRealFigure(value.real, value.type as ItemType)),
    // 3D extras (version 80).
    ...((p3) => (p3 ? { p3 } : {}))(parseItemP3(value.p3, value.type === 'ball')),
  }
}

/** Position code (up to 6 letters/digits, capitals) and letter color of a player; invalid values drop out. */
function badgeOf(value: Record<string, unknown>): { position?: string; badgeText?: string } {
  if (value.type !== 'player') return {}
  const result: { position?: string; badgeText?: string } = {}
  const position = cleanPositionCode(value.position)
  if (position) result.position = position
  if (typeof value.badgeText === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.badgeText)) result.badgeText = value.badgeText.toLowerCase()
  return result
}

/** Short position code for an icon: letters and digits, capitals, at most 6; '' when nothing is left. */
export function cleanPositionCode(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.toUpperCase().replace(/[^A-Z0-9ÄÖÜ]/g, '').slice(0, 6)
}

/** Shorts and socks colors; empty parts are left out, an empty kit is none. */
function parseKit(value: unknown): Kit | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) throw corrupt()
  const kit: Kit = {}
  for (const part of ['shorts', 'socks', 'half'] as const) {
    const color = value[part]
    if (color === undefined) continue
    if (typeof color !== 'string') throw corrupt()
    if (color) kit[part] = color
  }
  return Object.keys(kit).length > 0 ? kit : undefined
}

/** Reads the waypoints; converts the old format (start, end, control point) on the fly. */
function parseLinePath(value: Record<string, unknown>): Pick<Line, 'points' | 'smooth'> {
  const points = (value.points as unknown[]).map(parsePoint)
  if ('control' in value) {
    if (points.length !== 2) throw corrupt()
    const control = value.control === null ? null : parsePoint(value.control)
    return { points: legacyBendToPoints(points[0], points[1], control), smooth: true }
  }
  if (typeof value.smooth !== 'boolean') throw corrupt()
  return { points, smooth: value.smooth }
}

function parseLine(value: unknown): Line {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !LINE_TYPES.includes(value.type as LineType) ||
    !Array.isArray(value.points) ||
    value.points.length < 2 ||
    typeof value.color !== 'string' ||
    // Pattern and weight were added in version 7.
    !(value.pattern === undefined || LINE_PATTERNS.includes(value.pattern as LinePattern)) ||
    !(value.weight === undefined || LINE_WEIGHTS.includes(value.weight as LineWeight)) ||
    // Steps were added in version 8.
    !(value.step === undefined || value.step === null || isNumber(value.step)) ||
    // Line ends came in version 38.
    !(value.head === undefined || LINE_ENDS.includes(value.head as LineEnd)) ||
    !(value.tail === undefined || LINE_ENDS.includes(value.tail as LineEnd)) ||
    // Ball flight height came in version 45.
    !(value.height === undefined || BALL_HEIGHTS.includes(value.height as BallHeight))
  ) {
    throw corrupt()
  }
  const type = value.type as LineType
  return {
    ...alphaOf(value),
    ...lockedOf(value),
    id: value.id,
    type,
    ...parseLinePath(value),
    color: value.color,
    pattern: (value.pattern as LinePattern | undefined) ?? defaultPattern(type),
    weight: (value.weight as LineWeight | undefined) ?? 'medium',
    step: typeof value.step === 'number' ? clampStep(value.step) : null,
    // Look of the step number (version 52); broken values fall back to the usual look.
    ...(parseStepStyle(value.stepStyle) ? { stepStyle: parseStepStyle(value.stepStyle) } : {}),
    ...(value.head !== undefined ? { head: value.head as LineEnd } : {}),
    ...(value.tail !== undefined && value.tail !== 'none' ? { tail: value.tail as LineEnd } : {}),
    ...(value.height !== undefined && value.height !== 'flat' ? { height: value.height as BallHeight } : {}),
    // Circular arc (version 50); only meaningful with exactly three points.
    ...(value.arc === true && Array.isArray(value.points) && value.points.length === 3 ? { arc: true as const } : {}),
  }
}

function parseCorners(value: unknown): Point[] | null {
  if (value === undefined || value === null) return null
  const corners = (value as unknown[]).map(parsePoint)
  // Since version 7 the outline may have any number of corners; since version 20 ellipses
  // may have free points too (smooth curve).
  if (corners.length < MIN_CORNERS || corners.length > MAX_CORNERS) throw corrupt()
  return corners.map((p) => ({
    x: Math.min(Math.max(p.x, -MAX_ZONE_SIZE), MAX_ZONE_SIZE),
    y: Math.min(Math.max(p.y, -MAX_ZONE_SIZE), MAX_ZONE_SIZE),
  }))
}

function parseZone(value: unknown): Zone {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !ZONE_SHAPES.includes(value.shape as ZoneShape) ||
    !isNumber(value.x) ||
    !isNumber(value.y) ||
    !isNumber(value.width) ||
    !isNumber(value.height) ||
    !isNumber(value.rotation) ||
    typeof value.color !== 'string' ||
    // Separate fill color and opacity were added in version 4.
    !(value.fillColor === undefined || typeof value.fillColor === 'string') ||
    !(value.fillOpacity === undefined || isNumber(value.fillOpacity)) ||
    typeof value.dashed !== 'boolean' ||
    // Built-in goals were added in version 5.
    !(value.goals === undefined || ZONE_GOAL_OPTIONS.includes(value.goals as ZoneGoals)) ||
    // Free corners were added in version 6.
    !(value.corners === undefined || value.corners === null || Array.isArray(value.corners)) ||
    typeof value.label !== 'string' ||
    // Outline pattern, thickness and rounded corners were added in version 27.
    !(value.pattern === undefined || LINE_PATTERNS.includes(value.pattern as LinePattern)) ||
    !(value.weight === undefined || LINE_WEIGHTS.includes(value.weight as LineWeight)) ||
    !(value.rounded === undefined || typeof value.rounded === 'boolean')
  ) {
    throw corrupt()
  }
  return {
    ...lockedOf(value),
    ...alphaOf(value),
    ...(value.pattern !== undefined ? { pattern: value.pattern as LinePattern } : {}),
    ...(value.weight !== undefined ? { weight: value.weight as LineWeight } : {}),
    ...(value.rounded === true ? { rounded: true } : {}),
    // Spotlight zone (version 64).
    ...(value.spot === true ? { spot: true } : {}),
    id: value.id,
    shape: value.shape as ZoneShape,
    x: value.x,
    y: value.y,
    width: clampZoneSize(value.width),
    height: clampZoneSize(value.height),
    rotation: value.rotation,
    color: value.color,
    fillColor: (value.fillColor as string | undefined) ?? value.color,
    fillOpacity:
      value.fillOpacity === undefined ? DEFAULT_ZONE_FILL_OPACITY : clampFillOpacity(value.fillOpacity as number),
    dashed: value.dashed,
    label: value.label,
    goals: (value.goals as ZoneGoals | undefined) ?? 0,
    corners: parseCorners(value.corners),
  }
}

function parseScene(value: unknown): Scene {
  if (
    !isRecord(value) ||
    !isNumber(value.durationMs) ||
    value.durationMs <= 0 ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.lines) ||
    // Zones were added in version 3.
    !(value.zones === undefined || Array.isArray(value.zones)) ||
    // Captions came in version 42.
    !(value.caption === undefined || typeof value.caption === 'string')
  ) {
    throw corrupt()
  }
  const caption = typeof value.caption === 'string' ? cleanCaption(value.caption) : ''
  const scene: Scene = {
    durationMs: value.durationMs,
    ...(isPace(value.pace) ? { pace: value.pace } : {}),
    items: value.items.map(parseItem),
    lines: value.lines.map(parseLine),
    zones: ((value.zones as unknown[] | undefined) ?? []).map(parseZone),
    ...(caption ? { caption } : {}),
    // An own camera of the scene (version 44) is kept even when flat: it overrides a 3D base camera.
    ...(value.camera !== undefined ? { camera: cameraFromData(value.camera) } : {}),
    // 3D camera of the scene (version 80).
    ...((p3) => (p3 ? { p3 } : {}))(parseSceneP3(value.p3)),
  }
  const ids = [...scene.items, ...scene.lines, ...scene.zones].map((e) => e.id)
  if (new Set(ids).size !== ids.length) throw corrupt()
  return scene
}
