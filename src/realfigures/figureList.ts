// Rendered ("realistic") figures: coaches, players and goalkeepers. An item only stores the
// id of its figure (`real`, file version 82); the pictures lie in src/assets/realfigures.
// Every picture shows one figure from one of eight sides as a sheet of equally wide fields:
// base picture (clothes in neutral grey, shadow included), one mask per colored garment, and
// last the mask of the figure without its shadow.

import type { Item, ItemType, Point } from '../model/types'

export type FigureGroup = 'trainer' | 'player' | 'keeper'

export interface FigurePack {
  /** Folder below src/assets/realfigures */
  folder: string
  /** Size of one field of the sheet in pixels */
  width: number
  height: number
  /** Foot point (on the ground, between the feet) in every field */
  footX: number
  footY: number
  /** Number of color masks (garments) between the base picture and the figure mask */
  masks: number
}

export interface RealFigure {
  id: string
  name: string
  person: string
  group: FigureGroup
  pack: FigurePack
  /** 'optional': pictures with and without ball; 'always': the ball belongs to the pose */
  ball?: 'optional' | 'always'
}

/** What an item stores about its realistic figure. */
export interface RealFigureStyle {
  id: string
  /** Shows the ball that belongs to the pose (only figures with both versions; missing = without) */
  ball?: true
  /** Without the shadow on the ground (missing = with) */
  noShadow?: true
}

const TRAINER_PACK: FigurePack = { folder: 'trainer', width: 800, height: 920, footX: 400, footY: 781, masks: 1 }
/** Masks: shirt, shorts, socks */
const PLAYER_PACK: FigurePack = { folder: 'players', width: 1000, height: 920, footX: 500, footY: 781, masks: 3 }

/** Item units (meters at size 1) per picture pixel: a standing figure is as high as a drawn player figure. */
export const UNITS_PER_PIXEL = 2.2 / 650

type Row = [id: string, name: string, person: string, ball?: RealFigure['ball']]

const TRAINER_ROWS: Row[] = [
  ['A_beobachten', 'Beobachten', 'Trainer'],
  ['A_arme_verschraenkt', 'Arme verschränkt', 'Trainer'],
  ['A_zeigen', 'Anweisung: zeigen', 'Trainer'],
  ['A_erklaeren', 'Erklären', 'Trainer'],
  ['A_klemmbrett', 'Klemmbrett', 'Trainer'],
  ['A_pfeifen', 'Pfeifen', 'Trainer'],
  ['A_rufen', 'Rufen', 'Trainer'],
  ['A_ruhe', 'Ruhe bewahren', 'Trainer'],
  ['A_vier_drei', '4 und 3 Finger', 'Trainer'],
  ['A_stopp', 'Stopp / Achtung', 'Trainer'],
  ['A_klatschen', 'In die Hände klatschen', 'Trainer'],
  ['A_daumen_hoch', 'Daumen hoch', 'Trainer'],
  ['A_jubel', 'Jubel', 'Trainer'],
  ['A_jubelfaust', 'Jubelfaust', 'Trainer'],
  ['A_knie_faust', 'Auf Knien, Fäuste', 'Trainer'],
  ['A_boden_faust', 'Faust am Boden', 'Trainer'],
  ['A_hocke', 'In der Hocke', 'Trainer'],
  ['A_gehen', 'Gehen', 'Trainer'],
  ['A_ball_halten', 'Ball in den Händen', 'Trainer'],
  ['A_pass_vormachen', 'Pass vormachen', 'Trainer'],
  ['A_ausholen', 'Schuss ausholen', 'Trainer'],
  ['A_schuss', 'Schuss', 'Trainer'],
  ['M_m_koffer', 'Mit Koffer', 'Masseur'],
  ['M_m_laufen', 'Läuft mit Koffer', 'Masseur'],
  ['M_m_behandeln', 'Behandelt am Boden', 'Masseur'],
  ['B_erklaeren', 'Erklären', 'Co-Trainer'],
  ['C_klemmbrett', 'Klemmbrett', 'Trainerin'],
]

const PLAYER_ROWS: Row[] = [
  ['P_stehen', 'Stehen', 'Spieler'],
  ['P_traben', 'Traben', 'Spieler'],
  ['P_sprint', 'Sprint', 'Spieler'],
  ['P_dribbeln', 'Dribbeln', 'Spieler', 'optional'],
  ['P_annahme', 'Ballannahme', 'Spieler', 'optional'],
  ['P_passen', 'Pass', 'Spieler', 'optional'],
  ['P_ausholen', 'Schuss ausholen', 'Spieler', 'optional'],
  ['P_schuss', 'Schuss', 'Spieler', 'optional'],
  ['P_kopfball', 'Kopfball', 'Spieler', 'optional'],
  ['P_einwurf', 'Einwurf', 'Spieler', 'optional'],
  ['P_anfordern', 'Ball fordern', 'Spieler'],
  ['P_abwehr', 'Zweikampf-Haltung', 'Spieler'],
  ['P_graetsche', 'Grätsche', 'Spieler', 'optional'],
  ['P_mauer', 'In der Mauer', 'Spieler'],
  ['P_kniehebe', 'Kniehebelauf', 'Spieler'],
  ['P_dehnen', 'Dehnen', 'Spieler'],
  ['P_jubel', 'Jubel', 'Spieler'],
  ['P_verletzt', 'Verletzt am Boden', 'Spieler'],
  ['K_tw_bereit', 'Bereit', 'Torwart'],
  ['K_tw_hecht', 'Hechtsprung', 'Torwart', 'optional'],
  ['K_tw_fangen', 'Hoher Ball', 'Torwart', 'optional'],
  ['K_tw_halten', 'Ball gesichert', 'Torwart', 'always'],
  ['K_tw_abwurf', 'Abwurf', 'Torwart', 'optional'],
  ['K_tw_flach', 'Flacher Ball', 'Torwart', 'optional'],
  ['Q_stehen', 'Stehen', 'Spieler 2'],
  ['Q_traben', 'Traben', 'Spieler 2'],
  ['Q_sprint', 'Sprint', 'Spieler 2'],
  ['Q_dribbeln', 'Dribbeln', 'Spieler 2'],
  ['Q_annahme', 'Ballannahme', 'Spieler 2'],
  ['Q_passen', 'Pass', 'Spieler 2'],
  ['Q_ausholen', 'Schuss ausholen', 'Spieler 2'],
  ['Q_schuss', 'Schuss', 'Spieler 2', 'optional'],
  ['Q_kopfball', 'Kopfball', 'Spieler 2'],
  ['Q_einwurf', 'Einwurf', 'Spieler 2'],
  ['Q_anfordern', 'Ball fordern', 'Spieler 2'],
  ['Q_abwehr', 'Zweikampf-Haltung', 'Spieler 2'],
  ['Q_graetsche', 'Grätsche', 'Spieler 2'],
  ['Q_mauer', 'In der Mauer', 'Spieler 2'],
  ['Q_kniehebe', 'Kniehebelauf', 'Spieler 2'],
  ['Q_dehnen', 'Dehnen', 'Spieler 2'],
  ['Q_jubel', 'Jubel', 'Spieler 2'],
  ['Q_verletzt', 'Verletzt am Boden', 'Spieler 2'],
  ['F_stehen', 'Stehen', 'Spielerin'],
  ['F_traben', 'Traben', 'Spielerin'],
  ['F_sprint', 'Sprint', 'Spielerin'],
  ['F_dribbeln', 'Dribbeln', 'Spielerin', 'optional'],
  ['F_annahme', 'Ballannahme', 'Spielerin'],
  ['F_passen', 'Pass', 'Spielerin', 'optional'],
  ['F_ausholen', 'Schuss ausholen', 'Spielerin'],
  ['F_schuss', 'Schuss', 'Spielerin'],
  ['F_kopfball', 'Kopfball', 'Spielerin'],
  ['F_einwurf', 'Einwurf', 'Spielerin'],
  ['F_anfordern', 'Ball fordern', 'Spielerin'],
  ['F_abwehr', 'Zweikampf-Haltung', 'Spielerin'],
  ['F_graetsche', 'Grätsche', 'Spielerin'],
  ['F_mauer', 'In der Mauer', 'Spielerin'],
  ['F_kniehebe', 'Kniehebelauf', 'Spielerin'],
  ['F_dehnen', 'Dehnen', 'Spielerin'],
  ['F_jubel', 'Jubel', 'Spielerin'],
  ['F_verletzt', 'Verletzt am Boden', 'Spielerin'],
]

const figures = (rows: Row[], pack: FigurePack, groupOf: (id: string) => FigureGroup): RealFigure[] =>
  rows.map(([id, name, person, ball]) => ({ id, name, person, group: groupOf(id), pack, ...(ball ? { ball } : {}) }))

export const REAL_FIGURES: RealFigure[] = [
  ...figures(TRAINER_ROWS, TRAINER_PACK, () => 'trainer'),
  ...figures(PLAYER_ROWS, PLAYER_PACK, (id) => (id.startsWith('K_') ? 'keeper' : 'player')),
]

const BY_ID = new Map(REAL_FIGURES.map((f) => [f.id, f]))

/** Item types that can be a realistic figure. */
export const REAL_FIGURE_TYPES: readonly ItemType[] = ['coach', 'player']

/** The realistic figure of an item; undefined for normal items and unknown ids (drawn as the usual symbol). */
export function realFigureOf(item: { type: ItemType; real?: RealFigureStyle }): RealFigure | undefined {
  return item.real && REAL_FIGURE_TYPES.includes(item.type) ? BY_ID.get(item.real.id) : undefined
}

/**
 * Reads the field from a file. A well-formed but unknown id is kept (a newer version may know it);
 * anything else drops out.
 */
export function parseRealFigure(value: unknown, type: ItemType): RealFigureStyle | undefined {
  if (typeof value !== 'object' || value === null || !REAL_FIGURE_TYPES.includes(type)) return undefined
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || !/^[A-Za-z0-9_]{1,40}$/.test(v.id)) return undefined
  return { id: v.id, ...(v.ball === true ? { ball: true as const } : {}), ...(v.noShadow === true ? { noShadow: true as const } : {}) }
}

/** Which of the eight pictures (0–7, steps of 45°) is closest to a direction on the screen. */
export function directionIndex(screenDegrees: number): number {
  return ((Math.round(screenDegrees / 45) % 8) + 8) % 8
}

/** Next multiple of 45° in the turning direction (a figure standing between two pictures reaches one first). */
export function turnedRotation(rotation: number, step: 1 | -1): number {
  const at = rotation / 45
  const next = step > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1
  return (((next * 45) % 360) + 360) % 360
}

/** File name (without ending) of a figure from one side. */
export function pictureName(figure: RealFigure, direction: number, ball: boolean): string {
  const version = figure.ball === 'optional' && !ball ? '_ohne' : ''
  return `${figure.id}${version}_${String(direction * 45).padStart(3, '0')}`
}

/** Pose part of the id ("P_sprint" → "sprint"), the same for every person. */
const poseOf = (id: string) => id.slice(id.indexOf('_') + 1)

/** Pose of an item's realistic figure without the person ("sprint"), or undefined. */
export function realPoseOf(item: { type: ItemType; real?: RealFigureStyle }): string | undefined {
  const figure = realFigureOf(item)
  return figure && poseOf(figure.id)
}

/** The same person in another pose, without a ball in the picture; undefined if there is no such picture. */
export function withRealPose(real: RealFigureStyle, pose: string): RealFigureStyle | undefined {
  const id = `${real.id.slice(0, real.id.indexOf('_'))}_${pose}`
  return BY_ID.has(id) ? { id, ...(real.noShadow ? { noShadow: true as const } : {}) } : undefined
}

/** The figure of another person of the same group in the same pose, or that person's first pose. */
export function samePose(figure: RealFigure, person: string): RealFigure {
  const own = REAL_FIGURES.filter((f) => f.group === figure.group && f.person === person)
  return own.find((f) => poseOf(f.id) === poseOf(figure.id)) ?? own[0] ?? figure
}

/** Figure a normal player becomes: standing, or the goalkeeper ready for the ball. */
export function startFigure(keeper: boolean, person?: string): RealFigure {
  const standing = BY_ID.get(keeper ? 'K_tw_bereit' : 'P_stehen')!
  return keeper || !person ? standing : samePose(standing, person)
}

/** The persons of a group, in the order of the list. */
export function personsOf(group: FigureGroup): string[] {
  return [...new Set(REAL_FIGURES.filter((f) => f.group === group).map((f) => f.person))]
}

/**
 * Drawing order: figures further down on the screen cover those further up. Only the realistic
 * figures change places among themselves; everything else keeps its layer.
 */
export function inDepthOrder<T extends Point & Pick<Item, 'type' | 'real'>>(items: T[], viewRotationDeg: number): T[] {
  const real = items.filter((i) => realFigureOf(i))
  if (real.length < 2) return items
  const rad = (viewRotationDeg * Math.PI) / 180
  const down = (p: Point) => p.x * Math.sin(rad) + p.y * Math.cos(rad)
  const sorted = [...real].sort((a, b) => down(a) - down(b))
  let next = 0
  return items.map((i) => (realFigureOf(i) ? sorted[next++] : i))
}
