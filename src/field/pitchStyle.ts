import type { PitchSurround } from './surround'
import type { FieldArea } from './dimensions'
import type { Orientation } from './orientation'
import type { MowPattern } from './mowPatterns'
import type { OwnTurf } from './ownTurf'

export * from './pitchColors'
export * from './pitchGrid'
export * from './pitchMarks'
export * from './mowPatterns'
export * from './ownTurf'

export type PitchColor =
  | 'grass'
  | 'grassPro'
  | 'grassProAlong'
  | 'grassProCheck'
  | 'grassProPlain'
  | 'grassProLight'
  | 'grassProDark'
  | 'grassProEmerald'
  | 'grassProOlive'
  | 'grassFine'
  | 'grassCheck'
  | 'grassKaro'
  | 'darkKaro'
  | 'grassLightFlat'
  | 'grassLightStripes'
  | 'grassDarkStripes'
  | 'grassStadium'
  | 'grassPlain'
  | 'darkGreen'
  | 'darkGreenPlain'
  | 'firGreen'
  | 'forestGreen'
  | 'mossGreen'
  | 'oliveGreen'
  | 'emeraldGreen'
  | 'mintGreen'
  | 'lightGreen'
  | 'blue'
  | 'grey'
  | 'white'
  | 'black'
  | 'anthracite'
  | 'navy'
  | 'purple'
  | 'tartan'
  | 'sand'
  | 'redClay'
  | 'wood'
  | 'asphalt'
  | 'concrete'
  | 'paperBeige'
  | 'paperVintage'
  | 'paperGrid'
  | 'paperRuled'
  | 'paperNews'

/** Thickness of the pitch markings */
export type PitchLineWidth = 'extraThin' | 'thin' | 'normal' | 'thick' | 'extraThick'

export const PITCH_LINE_WIDTHS: { value: PitchLineWidth; label: string; factor: number }[] = [
  { value: 'extraThin', label: 'Extra dünn', factor: 0.35 },
  { value: 'thin', label: 'Dünn', factor: 0.55 },
  { value: 'normal', label: 'Normal', factor: 1 },
  { value: 'thick', label: 'Dick', factor: 1.8 },
  { value: 'extraThick', label: 'Extra dick', factor: 2.6 },
]

/** Muted turquoise for markings on dark pitches */
export const TURQUOISE_LINE = '#3fa9b8'

/** Colors for the pitch markings; null = usual color of the pitch (white, dark on the white pitch) */
export const PITCH_LINE_COLORS: { value: string | null; label: string }[] = [
  { value: null, label: 'Automatisch' },
  { value: '#ffffff', label: 'Weiß' },
  { value: '#fde047', label: 'Gelb' },
  { value: '#111827', label: 'Schwarz' },
  { value: '#e5e7eb', label: 'Hellgrau' },
  { value: '#dc2626', label: 'Rot' },
  { value: '#2563eb', label: 'Blau' },
  { value: '#f97316', label: 'Orange' },
  { value: '#22c55e', label: 'Grün' },
  { value: TURQUOISE_LINE, label: 'Türkis' },
]

/** Mowing pattern; missing = the usual pattern of the chosen grass design */
export type Mowing =
  | 'across'
  | 'acrossNarrow'
  | 'acrossWide'
  | 'along'
  | 'alongNarrow'
  | 'alongWide'
  | 'check'
  | 'none'

export const MOWING_OPTIONS: { value: Mowing | null; label: string }[] = [
  { value: null, label: 'Wie Design' },
  { value: 'acrossNarrow', label: 'Querstreifen schmal' },
  { value: 'across', label: 'Querstreifen normal' },
  { value: 'acrossWide', label: 'Querstreifen breit' },
  { value: 'alongNarrow', label: 'Längsstreifen schmal' },
  { value: 'along', label: 'Längsstreifen normal' },
  { value: 'alongWide', label: 'Längsstreifen breit' },
  { value: 'check', label: 'Karo' },
  { value: 'none', label: 'Keine Streifen' },
]

/** Strength of the light ("sun"): lighter near the light, darker far away; missing = as the grass design */
export type Lighting = 'none' | 'soft' | 'medium' | 'strong'

export const LIGHTING_OPTIONS: { value: Lighting | null; label: string }[] = [
  { value: null, label: 'Wie Design' },
  { value: 'none', label: 'Kein Lichtverlauf' },
  { value: 'soft', label: 'Leicht' },
  { value: 'medium', label: 'Mittel' },
  { value: 'strong', label: 'Stark' },
]

/** Where the light comes from, as seen on screen (also in portrait); missing = centre */
export type LightSource =
  | 'center'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'

export const LIGHT_SOURCES: { value: LightSource; label: string; x: number; y: number }[] = [
  { value: 'center', label: 'Mitte', x: 0, y: 0 },
  { value: 'left', label: 'Links', x: -1, y: 0 },
  { value: 'right', label: 'Rechts', x: 1, y: 0 },
  { value: 'top', label: 'Oben', x: 0, y: -1 },
  { value: 'bottom', label: 'Unten', x: 0, y: 1 },
  { value: 'topLeft', label: 'Ecke oben links', x: -1, y: -1 },
  { value: 'topRight', label: 'Ecke oben rechts', x: 1, y: -1 },
  { value: 'bottomLeft', label: 'Ecke unten links', x: -1, y: 1 },
  { value: 'bottomRight', label: 'Ecke unten rechts', x: 1, y: 1 },
]

/** Bright spot at the light, or only darker edges away from it (vignette); missing = spot */
export type LightKind = 'spot' | 'vignette'

export const LIGHT_KINDS: { value: LightKind; label: string }[] = [
  { value: 'spot', label: 'Heller Lichtfleck' },
  { value: 'vignette', label: 'Nur dunkler Rand' },
]

/** Own surface: two colors running into each other (replaces the design's base color) */
export type GradientDirection = 'leftRight' | 'topBottom' | 'diagonal' | 'radial'

export interface PitchGradient {
  from: string
  to: string
  direction: GradientDirection
}

export const GRADIENT_DIRECTIONS: { value: GradientDirection; label: string }[] = [
  { value: 'leftRight', label: 'Von links nach rechts' },
  { value: 'topBottom', label: 'Von oben nach unten' },
  { value: 'diagonal', label: 'Schräg (oben links → unten rechts)' },
  { value: 'radial', label: 'Von der Mitte nach außen' },
]

/** Color stops of the light overlay (transparent white → transparent black). */
export function lightingStops(lighting: Lighting, kind: LightKind): (number | string)[] {
  const strength = { none: 0, soft: 1, medium: 1.5, strong: 2 }[lighting]
  const glow = kind === 'spot' ? 0.12 * strength : 0
  const shade = 0.11 + 0.11 * strength
  return [0, `rgba(255,255,235,${glow.toFixed(3)})`, 0.5, 'rgba(255,255,255,0)', 1, `rgba(0,0,0,${shade.toFixed(3)})`]
}

/**
 * Turns a point given in screen terms (x, y from -1 to 1 across the visible area) into meters
 * on the pitch; `upright` is the rotation that turns the view back upright (90 in portrait).
 */
export function screenToField(
  viewport: { x: number; y: number; width: number; height: number },
  upright: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  const turned = upright % 180 !== 0
  const halfW = (turned ? viewport.height : viewport.width) / 2
  const halfH = (turned ? viewport.width : viewport.height) / 2
  const a = (upright * Math.PI) / 180
  const dx = sx * halfW
  const dy = sy * halfH
  const cos = Math.round(Math.cos(a) * 1e9) / 1e9
  const sin = Math.round(Math.sin(a) * 1e9) / 1e9
  return {
    x: viewport.x + viewport.width / 2 + dx * cos - dy * sin,
    y: viewport.y + viewport.height / 2 + dx * sin + dy * cos,
  }
}

/** Valid color like #1a2b3c */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}


/** Corner radius of the touch and goal lines when rounded (meters) */
export const ROUNDED_CORNER_RADIUS = 2.5

export type GridType =
  | 'none'
  | 'thirds'
  | 'lanes'
  | 'lanesCross'
  | 'positional'
  | 'zones20'
  | 'zones20Plain'
  | 'zones9'
  | 'zones15'
  | 'zones30'
  | 'pressThirds'
  | 'pressLanes'
  | 'zones12'
  | 'zones18'
  | 'lettersLong'
  | 'lettersAcross'
  | 'letters3x2'
  | 'penalty'
  | 'penaltyFine'
  | 'squares5'
  | 'squares10'
  | 'squares15'
  | 'custom'

export type FunnelKind = 'center' | 'wide'
export type FunctionalZone = 'zone14' | 'golden' | 'cutback' | 'red' | 'rest'

/** Pressing marks over the pitch (independent of the grid); everything optional, missing = off. */
export interface PitchMarks {
  /** Attacking direction (missing = right) */
  dir?: 'right' | 'left'
  /** Three dashed lines: attack (red), midfield (yellow), defence (green) */
  pressLines?: boolean
  /** Three areas 1 (attack), 2, 3 (defence) with labels */
  pressZones?: boolean
  /** Defensive funnel: guides the opponent into the centre or out to the touchline */
  funnel?: FunnelKind
  /** Funnel: distance of the wide end from the own goal line in meters (missing = 35) */
  funnelDepth?: number
  /** Funnel: distance of the narrow end from the own goal line in meters (missing = 16,5) */
  funnelEnd?: number
  /** Funnel: width of the narrow end in meters (missing = goal area width 18,32) */
  funnelWidth?: number
  /** Funnel: color as #rrggbb (missing = orange) */
  funnelColor?: string
  /** Funnel: opacity 0,1–1 (missing = 0,5) */
  funnelAlpha?: number
  /** The two half-spaces along the whole length */
  halfSpaces?: boolean
  /** Ball side / far side: one lengthwise half is the ball side (top or bottom as seen in landscape) */
  ballSide?: 'top' | 'bottom'
  /** Functional zones (own reconstruction, see pitchMarks.ts) */
  functional?: FunctionalZone[]
  /** Opacity of the areas 0,1–1 (missing = 0,5); the funnel has its own */
  alpha?: number
  /** Own text and place of single labels, by label id (see `MARK_LABEL_IDS` in pitchMarks.ts) */
  tweaks?: Record<string, MarkTweak>
}

/** Own text, place, shift and thickness of one mark (label ids, see `MARK_LABEL_IDS`); missing = as it comes. */
export interface MarkTweak {
  text?: string
  dx?: number
  dy?: number
  /** Shift of the mark itself (its label stays where it is), meters along / across the pitch */
  mx?: number
  my?: number
  /** Thickness factor of the line, or of the outline of an area (0 = none; missing = usual: lines 1, areas 0) */
  w?: number
  /** Kind of the line or outline (missing = usual: lines dashed, area outlines solid) */
  s?: MarkStroke
  /** Own color of the line or area as #rrggbb (missing = usual) */
  c?: string
  /** Size factor of the label 0,5–3 (missing = 1) */
  ls?: number
  /** Label switched off */
  lh?: true
}
export type MarkStroke = 'solid' | 'dashed' | 'dotted'

/** How the pitch is drawn; saved with the drill. */
export interface PitchStyle {
  color: PitchColor
  grid: GridType
  /** Shown lying (landscape) or upright (portrait); also used for exports */
  orientation: Orientation
  /** Own grid (grid "custom"): column widths along the length and row heights across, in meters */
  customGrid?: CustomGrid
  /** Thickness of the markings (missing = normal) */
  lineWidth?: PitchLineWidth
  /** Color of the markings (missing = usual color of the pitch) */
  lineColor?: string
  /** Rounded outer corners instead of corner arcs */
  roundedCorners?: boolean
  /** Dashed retreat lines 22 m in front of both goal lines (big pitch only) */
  retreatLines?: boolean
  /** Pressing lines, zones and funnel (big pitch and half pitches only) */
  marks?: PitchMarks
  /** Notes area below the pitch is shown */
  showNotes?: boolean
  /** Text of the notes below the pitch */
  notes?: string
  mowing?: Mowing
  /** Special mowing pattern, goes before `mowing` (which then holds the closest usual one for older versions) */
  mowPattern?: MowPattern
  /** Own turf from the turf editor, goes before color, mowing and gradient (these then hold the closest usual design) */
  turf?: OwnTurf
  lighting?: Lighting
  /** Where the light comes from (missing = centre) */
  lightSource?: LightSource
  /** Bright spot or only dark edges (missing = spot) */
  lightKind?: LightKind
  /** Own two-color surface instead of the design's base color */
  gradient?: PitchGradient
  /** Own labels for the grid zones (missing = as the grid comes) */
  gridLabelStyle?: GridLabelStyle
  /** Picture (id in Drill.images) shown instead of the grass */
  background?: string
  /** Opacity of the background picture, 0.1–1 (missing = 1) */
  backgroundOpacity?: number
  /** Own size of the empty field in meters (missing = as big as the big pitch) */
  area?: FieldArea
  /** Running track or boards with own text and crest around the pitch (missing = none) */
  surround?: PitchSurround
}

/** Zone labels chosen by the user: kind, place in the zone and size */
export type GridLabelKind = 'none' | 'numbers' | 'letters'
export type GridLabelPosition = 'corner' | 'center' | 'outside'
export type GridLabelSize = 'small' | 'medium' | 'large'

export interface GridLabelStyle {
  kind: GridLabelKind
  position: GridLabelPosition
  size: GridLabelSize
}

export interface CustomGrid {
  columns: number[]
  rows: number[]
}

export const DEFAULT_PITCH_STYLE: PitchStyle = { color: 'grass', grid: 'none', orientation: 'landscape' }

/** Look of a new drill: plain dark green without stripes, thin lines, rounded corners. */
export const NEW_DRILL_PITCH_STYLE: PitchStyle = {
  ...DEFAULT_PITCH_STYLE,
  color: 'darkGreenPlain',
  lineWidth: 'thin',
  roundedCorners: true,
}

export const ORIENTATION_LABELS: Record<Orientation, string> = {
  landscape: 'Querformat',
  portrait: 'Hochformat',
}

/** Distance of the retreat lines from the goal lines (meters) */
export const RETREAT_LINE_DISTANCE = 22

/** Longest notes text below the pitch */
export const MAX_NOTES_LENGTH = 2000
