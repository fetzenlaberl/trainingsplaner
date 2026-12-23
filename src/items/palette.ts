import { NEON_COLORS } from '../lines/styles'
import { BALL_LOOK_STYLES } from './ballLooks'
import type { FigurePose, Item, ItemType, PlayerShape } from '../model/types'
import { REAL_FIGURES, realFigureOf, type RealFigure } from '../realfigures/figureList'

export type NewItem = Pick<Item, 'type' | 'color'> &
  Partial<Pick<Item, 'label' | 'rotation' | 'size' | 'shape' | 'name' | 'highlight' | 'facing' | 'pose' | 'box' | 'lean' | 'view' | 'symbol' | 'kit' | 'flat' | 'position' | 'real'>>

export const PLAYER_SHAPES: PlayerShape[] = ['circle', 'triangle', 'cross', 'shirt', 'badge']

/** Players start larger so they are easy to see on the full field. */
export const DEFAULT_PLAYER_SIZE = 1.5

/** The goalkeeper is labeled instead of numbered. */
export const KEEPER_LABEL = 'TM'

/** Placeholder label: the new player gets the next free letter (A, B, C …) instead of a number. */
export const NEXT_LETTER_LABEL = '#next-letter#'
/** Label of the number marker template: replaced by the next free number when dropped. */
export const NEXT_NUMBER_LABEL = '#next-number#'

/** Values of the markers: numbers 1–30 and letters A–Z. */
export const MARKER_NUMBERS = Array.from({ length: 30 }, (_, i) => String(i + 1))
export const MARKER_LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))

/** The value list a marker label belongs to (letters for A–Z, otherwise numbers). */
export function markerValues(label: string): string[] {
  return MARKER_LETTERS.includes(label) ? MARKER_LETTERS : MARKER_NUMBERS
}

/** Next (or previous) marker value, wrapping around (30 → 1, Z → A). */
export function stepMarker(label: string, step: 1 | -1): string {
  const values = markerValues(label)
  const index = values.indexOf(label)
  return values[(index < 0 ? 0 : index + step + values.length) % values.length]
}

/** Text shown in previews for the "next value" templates. */
export function previewLabel(label: string | undefined): string | undefined {
  if (label === NEXT_LETTER_LABEL) return 'A'
  if (label === NEXT_NUMBER_LABEL) return '1'
  return label
}

/** Coaches: Trainer, Co-Trainer, Konditionstrainer, Tormanntrainer. */
export const COACH_ROLES: { label: string; name: string }[] = [
  { label: 'TR', name: 'Trainer' },
  { label: 'CO', name: 'Co-Trainer' },
  { label: 'KT', name: 'Konditionstrainer' },
  { label: 'TT', name: 'Tormanntrainer' },
]
export const COACH_COLOR = '#111827'
/** Usual kit color of referee and assistants (easy to tell apart from the dark coaches). */
export const REFEREE_COLOR = '#facc15'

/** Ball designs; "training" is a white ball with colored segments. */
export const TRAINING_BALL = 'training'
export const BALL_STYLES: { value: string; name: string; swatch?: string }[] = [
  { value: '#ffffff', name: 'Klassisch' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#f97316', name: 'Orange (Winterball)' },
  { value: '#ec4899', name: 'Pink' },
  {
    value: TRAINING_BALL,
    name: 'Trainingsball',
    swatch: 'conic-gradient(#2563eb 0 33%, #facc15 0 66%, #dc2626 0)',
  },
  // Balls of the tip game (eras and Fetzenlaberl logos), stored as 'ball:<key>'
  ...BALL_LOOK_STYLES,
]

/** Coordination grid: squares per side (stored in the label) and side of one square in meters */
export const AGILITY_SQUARE = 1.2

/** Width of an imported picture on the pitch at size 1 (meters) */
export const IMAGE_BASE_WIDTH = 20

export const MIN_ITEM_SIZE = 0.5
export const MAX_ITEM_SIZE = 2.5
export const ITEM_SIZE_STEP = 0.25

/** Texts may grow much bigger, e.g. as a headline across the pitch (10 × the usual maximum). */
export const MAX_TEXT_SIZE = 25

/** Pictures and crests may grow up to about the width of the pitch (20 m × 5, 8 m × 12). */
export const MAX_IMAGE_SIZE = 5
export const MAX_CREST_SIZE = 12

/** Largest size factor of an item type. */
export function maxItemSize(type?: string): number {
  if (type === 'text') return MAX_TEXT_SIZE
  if (type === 'image') return MAX_IMAGE_SIZE
  if (type === 'crest') return MAX_CREST_SIZE
  return MAX_ITEM_SIZE
}

/** Keeps a size factor in the allowed range of the type (rounded to 2 decimals). */
export function clampItemSize(size: number, type?: string): number {
  if (!Number.isFinite(size)) return 1
  return Math.round(Math.min(Math.max(size, MIN_ITEM_SIZE), maxItemSize(type)) * 100) / 100
}

/** Step of the − / + buttons: bigger steps for big texts. */
export function itemSizeStep(size: number): number {
  return size < MAX_ITEM_SIZE ? ITEM_SIZE_STEP : size < 10 ? 1 : 2.5
}

export interface ItemTemplate {
  key: string
  /** Name shown in the sidebar */
  name: string
  item: NewItem
}

/** Shades of grey (also for texts, crests and graphics in black and white). */
export const GRAY_COLORS: { value: string; name: string }[] = [
  { value: '#d1d5db', name: 'Hellgrau' },
  { value: '#9ca3af', name: 'Grau' },
  { value: '#4b5563', name: 'Dunkelgrau' },
  { value: '#1f2937', name: 'Anthrazit' },
]

/** Colors for teams and players (bibs come in many colors). */
export const PLAYER_COLORS: { value: string; name: string }[] = [
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
  { value: '#facc15', name: 'Gelb' },
  { value: '#16a34a', name: 'Grün' },
  { value: '#f97316', name: 'Orange' },
  { value: '#7c3aed', name: 'Lila' },
  { value: '#ec4899', name: 'Pink' },
  { value: '#06b6d4', name: 'Türkis' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#111827', name: 'Schwarz' },
  ...GRAY_COLORS,
  ...NEON_COLORS,
]

export const TEAM_COLORS = {
  red: '#dc2626',
  blue: '#2563eb',
  keeper: '#facc15',
  /** Neutral player (joker) who plays with the team in possession */
  neutral: '#9ca3af',
} as const

/** Names of the plain symbols (no number, no arrow) */
const BARE_NAMES = { circle: 'Kreis', cross: 'Kreuz', triangle: 'Dreieck' } as const

/** Shirts without number */
const SHIRT_PLAIN_COLORS = [
  { key: 'red', name: 'Rot', color: TEAM_COLORS.red },
  { key: 'blue', name: 'Blau', color: TEAM_COLORS.blue },
]

function player(color: string, shape: PlayerShape): NewItem {
  return { type: 'player', color, shape, size: DEFAULT_PLAYER_SIZE }
}

/** Goalkeeper poses of the player figure: they start yellow and count as goalkeeper in designs. */
export const KEEPER_POSES: FigurePose[] = ['keeper', 'keeperDive', 'keeperCatch', 'keeperThrow']

/** Position badges (shape 'badge'): short label and the German/English position name; one blue team color, adjustable later. */
export const POSITION_BADGES: { label: string; name: string }[] = [
  { label: 'TM', name: 'Tormann' },
  { label: 'RV', name: 'Rechter Verteidiger' },
  { label: 'ROV', name: 'Rechter offensiver Verteidiger' },
  { label: 'RB', name: 'Right Back' },
  { label: 'LV', name: 'Linker Verteidiger' },
  { label: 'LOV', name: 'Linker offensiver Verteidiger' },
  { label: 'LB', name: 'Left Back' },
  { label: 'IV', name: 'Innenverteidiger' },
  { label: 'CB', name: 'Centre Back' },
  { label: 'RIV', name: 'Rechter Innenverteidiger' },
  { label: 'LIV', name: 'Linker Innenverteidiger' },
  { label: 'ZIV', name: 'Zentraler Innenverteidiger' },
  { label: 'ZDM', name: 'Zentrales defensives Mittelfeld' },
  { label: 'DM', name: 'Defensive Midfielder' },
  { label: 'CM', name: 'Central Midfielder' },
  { label: 'AM', name: 'Attacking Midfielder' },
  { label: 'ZM', name: 'Zentrales Mittelfeld' },
  { label: 'ZOM', name: 'Zentrales offensives Mittelfeld' },
  { label: 'ZM6', name: 'Zentrales Mittelfeld Sechser' },
  { label: 'ZM8', name: 'Zentrales Mittelfeld Achter' },
  { label: 'ZM10', name: 'Zentrales Mittelfeld Zehner' },
  { label: 'RM', name: 'Rechtes Mittelfeld' },
  { label: 'LM', name: 'Linkes Mittelfeld' },
  { label: 'RW', name: 'Right Winger' },
  { label: 'LW', name: 'Left Winger' },
  { label: 'RF', name: 'Rechter Flügel' },
  { label: 'LF', name: 'Linker Flügel' },
  { label: 'F9', name: 'Falsche Neun' },
  { label: 'CF', name: 'Centre Forward' },
  { label: 'ST', name: 'Stürmer' },
  { label: 'MS', name: 'Mittelstürmer' },
]
export const POSITION_BADGE_COLOR = '#1d4ed8'
export const POSITION_BADGE_KEEPER_COLOR = '#facc15'

/** Jacket of a new realistic coach */
const REAL_TRAINER_COLOR = '#1f4fa8'
/** A new realistic figure looks to the front right of the screen, like its preview picture. */
export const REAL_START_ROTATION = 45
/** Like the drawn figures (referee, player figure) */
export const REAL_START_SIZE = 1.6

/** Start colors of realistic players per person, and of the goalkeeper */
const REAL_PLAYER_COLORS: Record<string, string> = { Spieler: TEAM_COLORS.red, 'Spieler 2': TEAM_COLORS.blue, Spielerin: TEAM_COLORS.red, Torwart: TEAM_COLORS.keeper }

function realTemplate(figure: RealFigure): ItemTemplate {
  if (figure.group !== 'trainer') {
    return {
      key: `real-${figure.id}`,
      name: `${figure.name} (${figure.person})`,
      // Without a number at first; a number or name appears as a small tag below the figure.
      item: { type: 'player', color: REAL_PLAYER_COLORS[figure.person], label: '', size: REAL_START_SIZE, rotation: REAL_START_ROTATION, real: { id: figure.id } },
    }
  }
  return {
    key: `real-${figure.id}`,
    name: `${figure.name} (${figure.person})`,
    item: { type: 'coach', color: REAL_TRAINER_COLOR, label: '', size: REAL_START_SIZE, rotation: REAL_START_ROTATION, real: { id: figure.id } },
  }
}

export const ITEM_TEMPLATES: ItemTemplate[] = [
  ...POSITION_BADGES.map(({ label, name }) => ({
    key: `pos-${label}`,
    name: `Position ${label} (${name})`,
    item: { ...player(label === 'TM' ? POSITION_BADGE_KEEPER_COLOR : POSITION_BADGE_COLOR, 'badge'), position: label, size: 1.8, facing: false },
  })),
  { key: 'player-red', name: 'Spieler Rot', item: player(TEAM_COLORS.red, 'circle') },
  { key: 'player-blue', name: 'Spieler Blau', item: player(TEAM_COLORS.blue, 'circle') },
  { key: 'keeper', name: 'Torwart', item: { ...player(TEAM_COLORS.keeper, 'circle'), label: KEEPER_LABEL } },
  // Neutral player: plays in both directions, so no direction arrow.
  { key: 'neutral', name: 'Neutraler Spieler', item: { ...player(TEAM_COLORS.neutral, 'circle'), label: 'N', facing: false } },
  { key: 'triangle-red', name: 'Dreieck Rot', item: player(TEAM_COLORS.red, 'triangle') },
  { key: 'triangle-blue', name: 'Dreieck Blau', item: player(TEAM_COLORS.blue, 'triangle') },
  { key: 'cross-red', name: 'Kreuz Rot', item: player(TEAM_COLORS.red, 'cross') },
  { key: 'cross-blue', name: 'Kreuz Blau', item: player(TEAM_COLORS.blue, 'cross') },
  { key: 'shirt-red', name: 'Trikot Rot', item: player(TEAM_COLORS.red, 'shirt') },
  { key: 'shirt-blue', name: 'Trikot Blau', item: player(TEAM_COLORS.blue, 'shirt') },
  ...SHIRT_PLAIN_COLORS.map(({ key, name, color }) => ({
    key: `shirt-plain-${key}`,
    name: `Trikot ${name} ohne Nummer`,
    item: { ...player(color, 'shirt'), label: '' },
  })),
  { key: 'plain-red', name: 'Ohne Nummer Rot', item: { ...player(TEAM_COLORS.red, 'circle'), label: '' } },
  { key: 'plain-blue', name: 'Ohne Nummer Blau', item: { ...player(TEAM_COLORS.blue, 'circle'), label: '' } },
  ...(['circle', 'cross', 'triangle'] as const).flatMap((shape) =>
    (['red', 'blue'] as const).map((team) => ({
      key: `bare-${shape}-${team}`,
      name: `${BARE_NAMES[shape]} ${team === 'red' ? 'Rot' : 'Blau'} schlicht`,
      item: { ...player(TEAM_COLORS[team], shape), label: '', facing: false },
    })),
  ),
  { key: 'letter-red', name: 'Buchstabe Rot', item: { ...player(TEAM_COLORS.red, 'circle'), label: NEXT_LETTER_LABEL } },
  { key: 'letter-blue', name: 'Buchstabe Blau', item: { ...player(TEAM_COLORS.blue, 'circle'), label: NEXT_LETTER_LABEL } },
  ...COACH_ROLES.map((role) => ({
    key: `coach-${role.label}`,
    name: role.name,
    item: { type: 'coach' as const, color: COACH_COLOR, label: role.label, size: DEFAULT_PLAYER_SIZE },
  })),
  { key: 'referee', name: 'Schiedsrichter', item: { type: 'referee', color: REFEREE_COLOR, label: 'SR', size: DEFAULT_PLAYER_SIZE } },
  { key: 'assistant', name: 'Assistent mit Fahne', item: { type: 'assistant', color: REFEREE_COLOR, label: 'SA', size: DEFAULT_PLAYER_SIZE } },
  { key: 'referee-figure', name: 'Schiedsrichter (Figur)', item: { type: 'refereeFigure', color: REFEREE_COLOR, label: '', size: 1.6 } },
  { key: 'assistant-figure', name: 'Assistent mit Fahne (Figur)', item: { type: 'assistantFigure', color: REFEREE_COLOR, label: '', size: 1.6 } },
  { key: 'ball', name: 'Ball', item: { type: 'ball', color: '#ffffff' } },
  { key: 'ball-training', name: 'Trainingsball', item: { type: 'ball', color: TRAINING_BALL } },
  { key: 'cone', name: 'Hütchen', item: { type: 'cone', color: '#f97316' } },
  { key: 'cone-figure-blue', name: 'Hütchen blau-weiß (stehend)', item: { type: 'coneFigure', color: '#1d4ed8', size: 1.4 } },
  { key: 'cone-figure-orange', name: 'Hütchen orange-weiß (stehend)', item: { type: 'coneFigure', color: '#f97316', size: 1.4 } },
  { key: 'pole', name: 'Stange', item: { type: 'pole', color: '#facc15' } },
  { key: 'goal', name: 'Tor', item: { type: 'goal', color: '#ffffff' } },
  { key: 'minigoal', name: 'Minitor', item: { type: 'minigoal', color: '#ffffff' } },
  { key: 'slalom', name: 'Stangenreihe', item: { type: 'slalom', color: '#facc15' } },
  { key: 'dummy', name: 'Dummy', item: { type: 'dummy', color: '#2563eb' } },
  { key: 'pole-dummy', name: 'Stangendummy', item: { type: 'poleDummy', color: '#f97316', size: 1.6 } },
  { key: 'figure-dummy-yellow', name: 'Dummy gelb (Umriss)', item: { type: 'figureDummy', color: '#facc15', size: 1.6, symbol: 'outline' } },
  { key: 'figure-dummy', name: 'Figurendummy', item: { type: 'figureDummy', color: '#2563eb', size: 1.6 } },
  // Player figures in the dummy look with a number or letter on the chest (also readable in 3D).
  { key: 'figure-player-red', name: 'Spielerfigur Rot (Nummer)', item: { type: 'figureDummy', color: TEAM_COLORS.red, size: 1.6, label: NEXT_NUMBER_LABEL } },
  { key: 'figure-player-blue', name: 'Spielerfigur Blau (Nummer)', item: { type: 'figureDummy', color: TEAM_COLORS.blue, size: 1.6, label: NEXT_NUMBER_LABEL } },
  { key: 'figure-player-yellow', name: 'Spielerfigur Gelb (Buchstabe)', item: { type: 'figureDummy', color: '#facc15', size: 1.6, label: NEXT_LETTER_LABEL } },
  // Player figures seen from the side are no longer offered (they stay in old drills and templates).
  { key: 'flag-pole', name: 'Fahne mit Stange', item: { type: 'flagPole', color: '#dc2626', size: 1.4 } },
  { key: 'disc-pole-left', name: 'Stange auf Teller links', item: { type: 'discPole', color: '#facc15', size: 1.4, lean: 'left' } },
  { key: 'disc-pole-right', name: 'Stange auf Teller rechts', item: { type: 'discPole', color: '#facc15', size: 1.4, lean: 'right' } },
  { key: 'disc-pole-front', name: 'Stange auf Teller nach vorne', item: { type: 'discPole', color: '#facc15', size: 1.4, lean: 'front' } },
  { key: 'disc-pole-back', name: 'Stange auf Teller nach hinten', item: { type: 'discPole', color: '#facc15', size: 1.4, lean: 'back' } },
  { key: 'goal-front', name: 'Großtor von vorne', item: { type: 'goalFront', color: '#ffffff' } },
  { key: 'goal-back', name: 'Großtor von hinten', item: { type: 'goalFront', color: '#ffffff', view: 'back' } },
  { key: 'goal-side', name: 'Großtor von der Seite', item: { type: 'goalFront', color: '#ffffff', view: 'right' } },
  { key: 'goal-angle-left', name: 'Großtor schräg von links', item: { type: 'goalFront', color: '#ffffff', view: 'frontLeft' } },
  { key: 'goal-angle-right', name: 'Großtor schräg von rechts', item: { type: 'goalFront', color: '#ffffff', view: 'frontRight' } },
  { key: 'minigoal-angle-left', name: 'Minitor schräg von links', item: { type: 'minigoalFront', color: '#ffffff', size: 1.6, view: 'frontLeft' } },
  { key: 'minigoal-angle-right', name: 'Minitor schräg von rechts', item: { type: 'minigoalFront', color: '#ffffff', size: 1.6, view: 'frontRight' } },
  { key: 'minigoal-front', name: 'Minitor von vorne', item: { type: 'minigoalFront', color: '#ffffff', size: 1.6 } },
  { key: 'minigoal-back', name: 'Minitor von hinten', item: { type: 'minigoalFront', color: '#ffffff', size: 1.6, view: 'back' } },
  { key: 'minigoal-side', name: 'Minitor von der Seite', item: { type: 'minigoalFront', color: '#ffffff', size: 1.6, view: 'right' } },
  { key: 'marker-number', name: 'Nummer 1–30', item: { type: 'marker', color: '#ffffff', label: NEXT_NUMBER_LABEL } },
  { key: 'marker-letter', name: 'Buchstabe A–Z', item: { type: 'marker', color: '#facc15', label: NEXT_LETTER_LABEL } },
  { key: 'wall', name: 'Freistoßmauer', item: { type: 'wall', color: '#2563eb' } },
  { key: 'ladder', name: 'Koordinationsleiter', item: { type: 'ladder', color: '#facc15' } },
  { key: 'agility-3', name: 'Koordinationsraster 3×3', item: { type: 'agility', color: '#facc15', label: '3' } },
  { key: 'agility-4', name: 'Koordinationsraster 4×4', item: { type: 'agility', color: '#f97316', label: '4' } },
  { key: 'hurdle', name: 'Hürde', item: { type: 'hurdle', color: '#f97316' } },
  { key: 'ring', name: 'Ring', item: { type: 'ring', color: '#facc15' } },
  { key: 'flag', name: 'Fahne', item: { type: 'flag', color: '#dc2626' } },
  { key: 'disc', name: 'Markierungsteller', item: { type: 'disc', color: '#facc15' } },
  { key: 'rebounder', name: 'Rebounder', item: { type: 'rebounder', color: '#111827' } },
  { key: 'hurdle-row', name: 'Minihürden-Reihe', item: { type: 'hurdleRow', color: '#f97316' } },
  { key: 'target-sheet', name: 'Torwand / Schussplane', item: { type: 'targetSheet', color: '#2563eb' } },
  { key: 'medicine-ball', name: 'Medizinball', item: { type: 'medicineBall', color: '#7c2d12' } },
  { key: 'ball-net', name: 'Ballnetz (Ballvorrat)', item: { type: 'ballNet', color: '#f97316' } },
  { key: 'bibs', name: 'Leibchen', item: { type: 'bibs', color: '#eaff00' } },
  { key: 'bottle', name: 'Trinkflasche', item: { type: 'bottle', color: '#06b6d4' } },
  { key: 'bench', name: 'Bank', item: { type: 'bench', color: '#92400e' } },
  { key: 'jump-box', name: 'Sprungkasten / Box', item: { type: 'jumpBox', color: '#dc2626' } },
  { key: 'whistle', name: 'Pfeife', item: { type: 'whistle', color: '#cbd5e1' } },
  { key: 'footprints', name: 'Fußspuren', item: { type: 'footprints', color: '#ffffff' } },
  { key: 'text', name: 'Text', item: { type: 'text', color: '#ffffff', label: 'Text' } },
  { key: 'textbox', name: 'Textfeld', item: { type: 'textbox', color: '#fde047', label: 'Anweisung' } },
  {
    key: 'bubble',
    name: 'Sprechblase (Coaching)',
    item: { type: 'textbox', color: '#ffffff', label: 'Kopf hoch!', box: { shape: 'oval', width: 'narrow', bold: true, border: '#111827', tail: 'sw' } },
  },
  // Coaching label (phase AB3): headline + subline, pointer at a player, lying on the grass.
  {
    key: 'coach-label',
    name: 'Coaching-Etikett',
    item: { type: 'textbox', color: '#0f172a', label: 'Pressing auslösen\nRücken zum Tor = Signal', box: { shape: 'label', width: 'narrow', tail: 'sw' }, flat: true },
  },
  // Empty crest: the picture is chosen right after dropping it (picture id in the label).
  { key: 'crest', name: 'Wappen', item: { type: 'crest', color: '#ffffff', label: '' } },
  ...REAL_FIGURES.map(realTemplate),
]

/** Approximate size of each item type in meters (used for previews and hit areas). */
export const ITEM_EXTENT: Record<ItemType, number> = {
  player: 3.4,
  ball: 1.2,
  cone: 1.1,
  coneFigure: 1.1,
  pole: 0.7,
  goal: 5.4,
  minigoal: 1.6,
  slalom: 6.6,
  dummy: 1,
  poleDummy: 2.8,
  figureDummy: 2.8,
  figure: 2.8,
  flagPole: 2.8,
  discPole: 2.6,
  goalFront: 8,
  minigoalFront: 1.6,
  marker: 1.6,
  wall: 2.6,
  ladder: 4.2,
  hurdle: 1.2,
  ring: 0.9,
  flag: 1.1,
  disc: 0.6,
  rebounder: 1.4,
  agility: 5.2,
  targetSheet: 3.4,
  hurdleRow: 5.2,
  medicineBall: 1,
  ballNet: 1.9,
  bibs: 1.3,
  bottle: 1.4,
  bench: 3.2,
  jumpBox: 1.5,
  whistle: 1.3,
  footprints: 2.4,
  coach: 3,
  referee: 3,
  assistant: 3.4,
  refereeFigure: 2.8,
  assistantFigure: 2.8,
  image: 20,
  crest: 8,
  text: 6,
  textbox: 12,
}

/** Item types whose color can be chosen freely in the selection bar. */
export const COLORABLE_TYPES: ItemType[] = [
  'player',
  'cone',
  'coneFigure',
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
  'agility',
  'coach',
  'referee',
  'assistant',
  'refereeFigure',
  'assistantFigure',
  'text',
  'goal',
  'minigoal',
  'rebounder',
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
]

/** Item types that can wear shorts and socks colors (players show them only in the jersey shape). */
export const KIT_TYPES: ItemType[] = ['player', 'figure', 'refereeFigure', 'assistantFigure']

/** True if the item shows the shorts and socks: figures always, players as jersey. */
/** Round player symbols that can get a second color (`kit.half`). */
export function canHalfColor(item: Pick<Item, 'type' | 'shape' | 'symbol' | 'real'>): boolean {
  return !realFigureOf(item) && item.type === 'player' && (item.shape ?? 'circle') === 'circle' && item.symbol !== 'outline'
}

export function showsKit(item: Pick<Item, 'type' | 'shape' | 'real'>): boolean {
  const real = realFigureOf(item)
  if (real) return real.group !== 'trainer'
  return item.type === 'player' ? item.shape === 'shirt' : KIT_TYPES.includes(item.type)
}

/** Item types where rotation is visible. */
export const ROTATABLE_TYPES: ItemType[] = [
  'player',
  'figure',
  'refereeFigure',
  'assistantFigure',
  'goal',
  'minigoal',
  'goalFront',
  'minigoalFront',
  'slalom',
  'dummy',
  'wall',
  'ladder',
  'hurdle',
  'flag',
  'rebounder',
  'agility',
  'hurdleRow',
  'bench',
  'jumpBox',
  'footprints',
  'image',
  'crest',
  'text',
  'textbox',
]

/** Rotation is visible: also for realistic coaches, who look into a direction. */
export function canRotate(item: Pick<Item, 'type' | 'real'>): boolean {
  return ROTATABLE_TYPES.includes(item.type) || realFigureOf(item) !== undefined
}

/** Background colors for text boxes. */
export const TEXTBOX_COLORS: { value: string; name: string }[] = [
  { value: '#fde047', name: 'Gelb' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
  { value: '#16a34a', name: 'Grün' },
  { value: '#f97316', name: 'Orange' },
  ...NEON_COLORS,
]

/** Crest pictures fit into a square of this size (meters) at size 1 */
export const CREST_SIZE = 8

/** Objects that can be drawn with border, fully colored or as outline */
export const SYMBOL_TYPES: Item['type'][] = ['player', 'cone', 'coneFigure', 'figureDummy', 'disc', 'ring', 'marker', 'coach', 'referee', 'assistant']

/** Objects whose border ("with border") can take an own color: players and number/letter markers. */
export const RIM_TYPES: Item['type'][] = ['player', 'marker']
