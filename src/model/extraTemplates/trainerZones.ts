import { PITCH } from '../../field/dimensions'
import { builder } from '../fieldTemplates'
import type { Drill, Zone } from '../types'
import { FULL, pitchDrill, rect } from './helpers'

/*
 * Space zones of well-known coaches as free circles (normal `Zone` objects, so they can be moved,
 * resized, recolored and renamed like any other zone). The sources give no measures: position and
 * size are our own reconstruction and are marked as such. Laid out on the big pitch, attacking to the right.
 */

/** Legend colors of the circles */
export const TRAINER_ZONE_COLORS = {
  danger: '#dc2626',
  occupied: '#2563eb',
  trap: '#f97316',
  cover: '#22c55e',
  target: '#facc15',
} as const

type Role = keyof typeof TRAINER_ZONE_COLORS

export const TRAINER_ZONE_LEGEND: { role: Role; label: string; colorName: string }[] = [
  { role: 'danger', label: 'Gefahrenraum', colorName: 'rot' },
  { role: 'occupied', label: 'Besetzter Raum', colorName: 'blau' },
  { role: 'trap', label: 'Pressingfalle', colorName: 'orange' },
  { role: 'cover', label: 'Absicherung', colorName: 'grün' },
  { role: 'target', label: 'Zielraum', colorName: 'gelb' },
]

/** One circle: label, centre (x along the pitch, y across), diameter in meters, role (= color) */
type Circle = [label: string, x: number, y: number, diameter: number, role: Role]

export interface TrainerZoneSet {
  key: 'klopp' | 'flick' | 'nagelsmann' | 'bielsa' | 'glasner' | 'deZerbi'
  name: string
  /** Guiding idea in one line */
  idea: string
  circles: Circle[]
}

const MID = PITCH.width / 2

export const TRAINER_ZONE_SETS: TrainerZoneSet[] = [
  {
    key: 'klopp',
    name: 'Klopp',
    idea: 'Gegenpressing: nach dem Ballverlust sofort zurückerobern, dann senkrecht in den Raum.',
    circles: [
      ['Gegenpressing', 62, MID, 20, 'trap'],
      ['Rückpass-Zone', 48, MID, 12, 'cover'],
      ['Zielraum vertikal', 80, MID, 14, 'target'],
      ['Nachrücken', 55, 20, 12, 'occupied'],
      ['Nachrücken', 55, 48, 12, 'occupied'],
    ],
  },
  {
    key: 'flick',
    name: 'Flick',
    idea: 'Hohe Kette, Räume zwischen den Linien besetzen und den Raum hinter der Abwehr bedrohen.',
    circles: [
      ['Zwischenlinie', 78, 22, 12, 'target'],
      ['Zwischenlinie', 78, 46, 12, 'target'],
      ['Raum hinter der Kette', 96, MID, 14, 'danger'],
      ['Nachschieben', 60, MID, 22, 'occupied'],
    ],
  },
  {
    key: 'nagelsmann',
    name: 'Nagelsmann',
    idea: 'Rotationen: Räume werden getauscht, in der Zwischenlinie entsteht die Überzahl.',
    circles: [
      ['Rotation Halbraum', 70, 22, 11, 'occupied'],
      ['Rotation Halbraum', 70, 46, 11, 'occupied'],
      ['Rotation Zentrum', 66, MID, 11, 'occupied'],
      ['Hinter dem Ball', 52, MID, 11, 'cover'],
      ['Überzahl Zwischenlinie', 82, MID, 10, 'target'],
    ],
  },
  {
    key: 'bielsa',
    name: 'Bielsa',
    idea: 'Gegnerorientiert: Jeder Spieler hat seinen Gegner, dahinter sichert ein Spieler ab.',
    circles: [
      ['Gegner 1', 40, 20, 10, 'trap'],
      ['Gegner 2', 36, MID, 10, 'trap'],
      ['Gegner 3', 40, 48, 10, 'trap'],
      ['Absicherung', 22, MID, 14, 'cover'],
    ],
  },
  {
    key: 'glasner',
    name: 'Glasner',
    idea: 'Pressingfallen zentral und seitlich, schneller Zugriff und Umschalten in den freien Raum.',
    circles: [
      ['Falle zentral', 65, MID, 14, 'trap'],
      ['Falle seitlich', 62, 12, 12, 'trap'],
      ['Zugriff', 58, 26, 9, 'occupied'],
      ['Zugriff', 58, 42, 9, 'occupied'],
      ['Umschalten Zielraum', 88, MID, 14, 'target'],
    ],
  },
  {
    key: 'deZerbi',
    name: 'De Zerbi',
    idea: 'Gegner locken, dann schnell durch die Linien: Lock-Zone vor dem eigenen Strafraum.',
    circles: [
      ['Lock-Zone', 24, MID, 16, 'occupied'],
      ['Außenverteidiger', 30, 8, 9, 'occupied'],
      ['Außenverteidiger', 30, 60, 9, 'occupied'],
      ['Beschleunigung', 52, MID, 14, 'target'],
      ['Absicherung', 38, MID, 10, 'cover'],
    ],
  },
]

/** Fill of the circles (0 = none, 1 = solid) */
const FILL_OPACITY = 0.35

/** Shapes the areas of a set can take: circle (as the sources draw them), rectangle or triangle. */
export type TrainerZoneShape = 'ellipse' | 'rect' | 'triangle'
export const TRAINER_ZONE_SHAPES: { key: TrainerZoneShape; name: string }[] = [
  { key: 'ellipse', name: 'Kreise' },
  { key: 'rect', name: 'Rechtecke' },
  { key: 'triangle', name: 'Dreiecke' },
]

/**
 * The circles of a set as zones. `mirrored` flips them for a team attacking to the left;
 * `shape` makes them angular (rectangle 1.2 : 0.9 of the diameter, triangle as wide as high).
 * Ids are made up here; inserting into a drill gives them fresh ones.
 */
export function trainerZones(set: TrainerZoneSet, mirrored = false, shape: TrainerZoneShape = 'ellipse'): Zone[] {
  const b = builder(FULL)
  for (const [label, x, y, diameter, role] of set.circles) {
    const cx = mirrored ? PITCH.length - x : x
    const rx = (shape === 'rect' ? diameter * 1.2 : diameter) / 2
    const ry = (shape === 'rect' ? diameter * 0.9 : diameter) / 2
    rect(b, cx - rx, y - ry, cx + rx, y + ry, {
      shape,
      label,
      color: TRAINER_ZONE_COLORS[role],
      fillColor: TRAINER_ZONE_COLORS[role],
      fillOpacity: FILL_OPACITY,
    })
  }
  return b.zones
}

export function trainerZoneSet(key: TrainerZoneSet['key']): TrainerZoneSet {
  const set = TRAINER_ZONE_SETS.find((s) => s.key === key)
  if (!set) throw new Error(`Unknown trainer zones ${key}`)
  return set
}

/** Empty big pitch with one coach's circles, as a template. */
export function trainerZoneDrill(key: TrainerZoneSet['key'], title: string): Drill {
  const set = trainerZoneSet(key)
  const b = builder(FULL)
  b.zones.push(...trainerZones(set))
  return pitchDrill(title, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      `${set.name}: ${set.idea}\n` +
      'Die Kreise sind frei verschiebbar, in der Größe änderbar und umfärbbar (Zone antippen).\n' +
      'Hinweis: Lage und Größe sind eine Rekonstruktion, keine belegten Maße. ' +
      `Farben: ${TRAINER_ZONE_LEGEND.map((l) => `${l.label} = ${l.colorName}`).join(', ')}.`,
  })
}
