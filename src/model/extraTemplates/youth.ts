import { addGoal, addItem, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { areaDrill, mark, type Pt, rect, text, WHITE } from './helpers'

// Indoor hall and children's / youth pitches with their usual markings (sizes as in the
// association guidelines, rounded; the playing area is an empty field of its own size).

/** Points on a circle arc (degrees, 0 = along x, 90 = along y). */
function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 12): Pt[] {
  const list: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    list.push([Math.round((cx + r * Math.cos(a)) * 100) / 100, Math.round((cy + r * Math.sin(a)) * 100) / 100])
  }
  return list
}

/** Mirrors points of the left half to the right half of a field of the given length. */
const mirrorX = (length: number, list: Pt[]): Pt[] => list.map(([x, y]) => [length - x, y])

/** Center line with kick-off spot. */
function centerLine(b: Builder, area: { length: number; width: number }): void {
  mark(b, [[area.length / 2, 0], [area.length / 2, area.width]], 'solid')
  addItem(b, 'marker', area.length / 2, area.width / 2, { label: '', size: 0.5, color: WHITE, symbol: 'flat', locked: true })
}

/** Rectangle in front of both goals (penalty or goal area): depth from the goal line, width across. */
function goalBoxes(b: Builder, area: { length: number; width: number }, depth: number, width: number): void {
  const y0 = (area.width - width) / 2
  const y1 = y0 + width
  for (const side of [0, area.length]) {
    const x = side === 0 ? depth : area.length - depth
    mark(b, [[side, y0], [x, y0], [x, y1], [side, y1]], 'solid')
  }
}

/** Penalty spots at the given distance from both goal lines. */
function penaltySpots(b: Builder, area: { length: number; width: number }, distance: number): void {
  for (const x of [distance, area.length - distance]) {
    addItem(b, 'marker', x, area.width / 2, { label: '', size: 0.5, color: WHITE, symbol: 'flat', locked: true })
  }
}

export function hallHandball(name: string): Drill {
  const area = { length: 40, width: 20 }
  const b = builder(area)
  rect(b, 0, 0, area.length, area.width, { locked: true })
  centerLine(b, area)
  const mid = area.width / 2
  const postA = mid - 1.5
  const postB = mid + 1.5
  // 6 m goal area: two quarter circles around the posts joined by a 3 m line.
  const six: Pt[] = [...arc(0, postA, 6, -90, 0), ...arc(0, postB, 6, 0, 90)]
  // 9 m free-throw line (dashed), cut off at the touchlines.
  const cut = (Math.asin(postA / 9) * 180) / Math.PI
  const nine: Pt[] = [...arc(0, postA, 9, -cut, 0), ...arc(0, postB, 9, 0, cut)]
  for (const list of [six, mirrorX(area.length, six)]) mark(b, list, 'solid')
  for (const list of [nine, mirrorX(area.length, nine)]) mark(b, list, 'dashed')
  for (const x of [7, area.length - 7]) mark(b, [[x, mid - 0.5], [x, mid + 0.5]], 'solid')
  for (const x of [4, area.length - 4]) mark(b, [[x, mid - 0.15], [x, mid + 0.15]], 'solid')
  // Substitution lines 4.5 m either side of the center line.
  for (const x of [area.length / 2 - 4.5, area.length / 2 + 4.5]) mark(b, [[x, area.width - 0.3], [x, area.width + 0.3]], 'solid')
  addGoal(b, 'minigoal', 0, mid, 0, 2.5)
  addGoal(b, 'minigoal', area.length, mid, 180, 2.5)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: null,
    players: null,
    fieldSize: '40 × 20 m (Sporthalle)',
    description:
      'Sporthalle mit Handball-Markierungen: 40 × 20 m, Tore 3 × 2 m, Torraum 6 m, gestrichelte Freiwurflinie 9 m, 7-m-Linie, 4-m-Torwartgrenzlinie, Mittellinie mit Auswechsellinien.\n' +
      'Für Hallentraining im Winter: der 6-m-Raum eignet sich als Torraum, die 9-m-Linie als Schusszone.',
  })
}

export function funinoField(name: string): Drill {
  const area = { length: 25, width: 20 }
  const b = builder(area)
  rect(b, 0, 0, area.length, area.width, { locked: true })
  const zone = 6
  for (const x of [zone, area.length - zone]) mark(b, [[x, 0], [x, area.width]])
  // Four mini goals (2 m wide), 3 m from the touchlines.
  for (const y of [4, area.width - 4]) {
    addGoal(b, 'minigoal', 0, y, 0, 1.67)
    addGoal(b, 'minigoal', area.length, y, 180, 1.67)
  }
  text(b, 'Schusszone', [zone / 2, area.width / 2], 0.5, 90)
  text(b, 'Schusszone', [area.length - zone / 2, area.width / 2], 0.5, 90)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 6,
    fieldSize: 'ca. 25 × 20 m',
    description:
      'Funino 3 gegen 3 (F-Jugend, DFB-Spielform): ca. 25 × 20 m, vier Minitore (höchstens 2 × 1,2 m), 6 m tiefe Schusszone vor jeder Torlinie. Tore zählen nur aus der Schusszone.\n' +
      'Ohne Torwart; Rotationsspieler wechseln nach jedem Tor. Abstand der Tore zur Seitenlinie hier 3 m (frei wählbar).',
  })
}

export function twoVsTwoField(name: string): Drill {
  const area = { length: 16, width: 20 }
  const b = builder(area)
  rect(b, 0, 0, area.length, area.width, { locked: true })
  for (const y of [3, area.width - 3]) {
    addGoal(b, 'minigoal', 0, y, 0, 1.67)
    addGoal(b, 'minigoal', area.length, y, 180, 1.67)
  }
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 4,
    fieldSize: 'ca. 16 × 20 m',
    description:
      '2 gegen 2 (G-Jugend, DFB-Spielform): ca. 16 × 20 m, vier Minitore (höchstens 2 × 1,2 m), jeweils 2 m von der Seitenlinie eingerückt.\n' +
      'Viele Ballkontakte, Dribblings und Torabschlüsse; nach jedem Tor wechseln die Rotationsspieler.',
  })
}

export function sevenAside(name: string): Drill {
  const area = { length: 55, width: 35 }
  const b = builder(area)
  rect(b, 0, 0, area.length, area.width, { locked: true })
  centerLine(b, area)
  goalBoxes(b, area, 8, 21)
  penaltySpots(b, area, 8)
  addGoal(b, 'goal', 0, area.width / 2, 0, 0.68)
  addGoal(b, 'goal', area.length, area.width / 2, 180, 0.68)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 14,
    fieldSize: 'ca. 55 × 35 m',
    description:
      'Kleinfeld für 7 gegen 7 (E-/F-Jugend): ca. 55 × 35 m, Jugendtore 5 × 2 m, Strafraum 8 m tief und 21 m breit, kein Torraum, Strafstoß aus 8 m.\n' +
      'Die genauen Maße regeln die Landesverbände unterschiedlich – vor Ort prüfen.',
  })
}

export function nineAside(name: string): Drill {
  const area = { length: 70, width: 50 }
  const b = builder(area)
  rect(b, 0, 0, area.length, area.width, { locked: true })
  centerLine(b, area)
  goalBoxes(b, area, 12, 29)
  goalBoxes(b, area, 4, 13)
  penaltySpots(b, area, 9)
  addGoal(b, 'goal', 0, area.width / 2, 0, 0.68)
  addGoal(b, 'goal', area.length, area.width / 2, 180, 0.68)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 18,
    fieldSize: 'ca. 70 × 50 m',
    description:
      'Feld für 9 gegen 9 (D-Jugend): ca. 70 × 50 m (auf dem Großfeld von Strafraum zu Strafraum), Jugendtore 5 × 2 m, Strafraum 12 m tief und 29 m breit, Torraum 4 × 13 m, Strafstoß aus 9 m.\n' +
      'Die genauen Maße regeln die Landesverbände unterschiedlich – vor Ort prüfen.',
  })
}

interface PitchMarks {
  /** Penalty area: depth from the goal line and width */
  box: [number, number]
  /** Goal area: depth and width */
  goalArea: [number, number]
  /** Penalty spot distance and radius of the arc outside the penalty area */
  spot: number
  arc: number
  /** Radius of the center circle */
  circle: number
}

/** A whole pitch with all markings, goals on the left and right, top left corner at (x0, y0). */
function markedPitch(b: Builder, x0: number, y0: number, length: number, width: number, m: PitchMarks): void {
  const at = (list: Pt[]): Pt[] => list.map(([x, y]) => [x0 + x, y0 + y])
  const mid = width / 2
  rect(b, x0, y0, x0 + length, y0 + width, { locked: true })
  mark(b, at([[length / 2, 0], [length / 2, width]]), 'solid')
  mark(b, at(arc(length / 2, mid, m.circle, 0, 360, 36)), 'solid')
  const spots: Pt[] = [[length / 2, mid], [m.spot, mid], [length - m.spot, mid]]
  for (const [x, y] of at(spots)) addItem(b, 'marker', x, y, { label: '', size: 0.5, color: WHITE, symbol: 'flat', locked: true })
  for (const [depth, w] of [m.box, m.goalArea]) {
    const left: Pt[] = [[0, mid - w / 2], [depth, mid - w / 2], [depth, mid + w / 2], [0, mid + w / 2]]
    mark(b, at(left), 'solid')
    mark(b, at(mirrorX(length, left)), 'solid')
  }
  // Arc of the penalty spot outside the penalty area.
  const open = (Math.acos(Math.min(1, (m.box[0] - m.spot) / m.arc)) * 180) / Math.PI
  const spotArc = arc(m.spot, mid, m.arc, -open, open, 10)
  mark(b, at(spotArc), 'solid')
  mark(b, at(mirrorX(length, spotArc)), 'solid')
  // Corner arcs (1 m).
  for (const [cx, cy, from] of [[0, 0, 0], [length, 0, 90], [length, width, 180], [0, width, 270]] as const) {
    mark(b, at(arc(cx, cy, 1, from, from + 90, 4)), 'solid')
  }
  addGoal(b, 'goal', x0, y0 + mid, 0, 0.68)
  addGoal(b, 'goal', x0 + length, y0 + mid, 180, 0.68)
}

const NINE_MARKS: PitchMarks = { box: [12, 29], goalArea: [4, 13], spot: 9, arc: 6, circle: 7 }
const SEVEN_MARKS: PitchMarks = { box: [9, 24], goalArea: [3, 10], spot: 6, arc: 5, circle: 5 }

/** Two pitches 70 × 50 m next to each other, shown upright. */
export function twoPitches(name: string): Drill {
  const area = { length: 70, width: 105 }
  const b = builder(area)
  markedPitch(b, 0, 0, 70, 50, NINE_MARKS)
  markedPitch(b, 0, 55, 70, 50, NINE_MARKS)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 36,
    orientation: 'portrait',
    pitch: { color: 'grass', lineWidth: 'thin' },
    fieldSize: '2 Felder je ca. 70 × 50 m',
    description:
      'Zwei Spielfelder nebeneinander, je ca. 70 × 50 m (wie 9 gegen 9) mit Strafraum 12 × 29 m, Torraum 4 × 13 m, Mittelkreis und Jugendtoren, 5 m Abstand.\n' +
      'Zum Beispiel für zwei Spiele gleichzeitig oder eine Aufteilung des Trainingsplatzes.',
  })
}

/** Four pitches 55 × 40 m in two rows. */
export function fourPitches(name: string): Drill {
  const area = { length: 115, width: 85 }
  const b = builder(area)
  for (const [x, y] of [[0, 0], [60, 0], [0, 45], [60, 45]] as const) markedPitch(b, x, y, 55, 40, SEVEN_MARKS)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 56,
    pitch: { color: 'grass', lineWidth: 'thin' },
    fieldSize: '4 Felder je ca. 55 × 40 m',
    description:
      'Vier Spielfelder in zwei Reihen, je ca. 55 × 40 m (wie 7 gegen 7) mit Strafraum, Torraum, Mittelkreis und Jugendtoren, 5 m Abstand.\n' +
      'Zum Beispiel für ein Turnier oder mehrere Spielformen gleichzeitig.',
  })
}
