import { PITCH } from '../../field/dimensions'
import { type PitchStyle, TURQUOISE_LINE } from '../../field/pitchStyle'
import { addBall, addItem, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  BLACK,
  BLUE,
  chain,
  CYAN_TEAM,
  FULL,
  GREY,
  HALF,
  link,
  mark,
  ORANGE,
  pitchDrill,
  player,
  poly,
  type Pt,
  rect,
  RED,
  run,
  SIDE_L,
  SIDE_R,
  team,
  text,
  WHITE,
  YELLOW,
} from './helpers'

// Tactical structures

const BLACK_RED: Partial<PitchStyle> = { color: 'black', lineColor: RED, lineWidth: 'thin' }

type Pos = [string, number, number]

/** Opponent in a low 4-4-2 block in front of the top goal. */
const LOW_BLOCK: Pos[] = [
  ['1', 102.5, 34],
  ['2', 89, 14],
  ['4', 89.5, 27],
  ['5', 89.5, 41],
  ['3', 89, 54],
  ['7', 79, 12],
  ['6', 78, 26],
  ['8', 78, 42],
  ['11', 79, 56],
  ['9', 70, 28],
  ['10', 70, 40],
]

/** Own team in a 3-2-5 attacking structure. */
const SHAPE_325: Record<string, Pt> = {
  ST: [85.5, 34],
  LWB: [84, 3],
  ACM_L: [81, 21],
  ACM_R: [81, 47],
  RWB: [84, 65],
  CDM_L: [65, 27],
  CDM_R: [65, 41],
  CB_L: [57, 16],
  CB_C: [54, 34],
  CB_R: [57, 52],
}

const LABEL_325: Record<string, string> = {
  ST: 'ST',
  LWB: 'LS',
  ACM_L: '8',
  ACM_R: '10',
  RWB: 'RS',
  CDM_L: '6',
  CDM_R: '6',
  CB_L: 'IV',
  CB_C: 'IV',
  CB_R: 'IV',
}

function add325(b: Builder): void {
  team(b, RED, LOW_BLOCK, 180)
  for (const [key, p] of Object.entries(SHAPE_325)) player(b, WHITE, LABEL_325[key], p)
  addBall(b, 58.5, 53.5)
}

export function structure325(name: string): Drill {
  const b = builder(FULL)
  for (const [y0, y1] of [
    [SIDE_L, SIDE_L + 11],
    [SIDE_R - 11, SIDE_R],
  ]) {
    rect(b, 70, y0, 95, y1, { color: WHITE, fillColor: WHITE, fillOpacity: 0.12, alpha: 0.9 })
    text(b, 'HALBRAUM', [71.8, (y0 + y1) / 2], 0.55)
  }
  for (const [x, y0, y1, label] of [
    [79.5, 3, 65, '5'],
    [69.5, 27, 41, '2'],
    [61.5, 16, 52, '3'],
  ] as [number, number, number, string][]) {
    link(b, [x, y0], [x, 31.5], WHITE)
    link(b, [x, 36.5], [x, y1], WHITE)
    text(b, label, [x, 34], 1.2)
  }
  add325(b)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 21,
    pitch: BLACK_RED,
    description:
      'Angriffsstruktur 3-2-5 gegen einen tiefen Block (4-4-2): drei Innenverteidiger, Doppelsechs und fünf Spieler auf einer Höhe in den fünf Korridoren.\n' +
      'Die Achter besetzen die Halbräume zwischen Außen- und Innenverteidiger, die Schienenspieler geben die Breite.',
  })
}

export function connections325(name: string): Drill {
  const b = builder(FULL)
  const s = SHAPE_325
  const pairs: [string, string][] = [
    ['LWB', 'ACM_L'],
    ['ACM_L', 'ST'],
    ['ST', 'ACM_R'],
    ['ACM_R', 'RWB'],
    ['LWB', 'CB_L'],
    ['RWB', 'CB_R'],
    ['ACM_L', 'CDM_L'],
    ['ST', 'CDM_L'],
    ['ST', 'CDM_R'],
    ['ACM_R', 'CDM_R'],
    ['CDM_L', 'CDM_R'],
    ['CDM_L', 'CB_L'],
    ['CDM_L', 'CB_C'],
    ['CDM_R', 'CB_C'],
    ['CDM_R', 'CB_R'],
    ['CB_L', 'CB_C'],
    ['CB_C', 'CB_R'],
  ]
  for (const [a, c] of pairs) link(b, s[a], s[c])
  rect(b, 51, 13, 70, 55, { dashed: true, pattern: 'dashed' })
  addItem(b, 'textbox', 72, 47, { label: '3 gegen 2', color: RED, size: 1 })
  add325(b)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 21,
    pitch: BLACK_RED,
    description:
      'Positionsspiel im 3-2-5: Die Linien zeigen die Passverbindungen – jeder Spieler hat mindestens zwei Anspielstationen, es entstehen Dreiecke.\n' +
      'Im Aufbau spielen drei Innenverteidiger und zwei Sechser gegen die zwei Stürmer des Gegners: 3 gegen 2.',
  })
}

export function superiority3223(name: string): Drill {
  const b = builder(FULL)
  const p: Record<string, Pt> = {
    '9': [66.6, 34],
    '11': [59.4, 12.1],
    '7': [60.1, 56.3],
    '8': [51.9, 19.2],
    '10': [51.9, 48.6],
    '3': [41.3, 5.1],
    '6': [41, 34],
    '2': [41.3, 63.1],
    '5': [30.8, 18.9],
    '4': [30.8, 49],
    '1': [14.2, 34],
  }
  rect(b, 39, 2, 43.5, 66, { color: TURQUOISE_LINE, fillColor: TURQUOISE_LINE, fillOpacity: 0.2, alpha: 0.8 })
  for (const y of [19.2, 48.6]) {
    rect(b, 25, y - 2.5, 57, y + 2.5, { color: TURQUOISE_LINE, fillColor: TURQUOISE_LINE, fillOpacity: 0.2, alpha: 0.8 })
  }
  const pairs: [string, string][] = [
    ['1', '5'],
    ['1', '4'],
    ['5', '3'],
    ['5', '6'],
    ['4', '6'],
    ['4', '2'],
    ['3', '8'],
    ['6', '8'],
    ['6', '10'],
    ['2', '10'],
    ['3', '11'],
    ['8', '11'],
    ['8', '9'],
    ['10', '9'],
    ['10', '7'],
    ['2', '7'],
    ['11', '9'],
    ['9', '7'],
  ]
  for (const [a, c] of pairs) link(b, p[a], p[c], TURQUOISE_LINE)
  for (const [label, pos] of Object.entries(p)) player(b, TURQUOISE_LINE, label, pos, { symbol: 'outline' })
  text(b, 'Zwischen den Linien', [70.5, 34], 0.5)
  text(b, 'Zwischen den Linien', [63.5, 12], 0.5)
  text(b, 'Zwischen den Linien', [63.5, 56], 0.5)
  text(b, 'Dreiecke: zwei Passoptionen', [46.5, 34], 0.45)
  text(b, 'Max. 3 auf einer Höhe', [37, 34], 0.45)
  text(b, 'Max. 2 in einer Linie', [22.5, 19], 0.45)
  text(b, 'Max. 2 in einer Linie', [22.5, 49], 0.45)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    pitch: { color: 'navy', lineColor: TURQUOISE_LINE, lineWidth: 'thin' },
    description:
      'Positionsspiel im 3-2-2-3: Spieler zwischen den Linien des Gegners, überall Dreiecke mit zwei Passoptionen.\n' +
      'Faustregeln: höchstens drei Spieler auf einer Höhe, höchstens zwei in einer Längslinie.',
  })
}

export function plusOne(name: string): Drill {
  const b = builder(FULL)
  for (const y of [SIDE_L, SIDE_L + 11, SIDE_R - 11, SIDE_R]) mark(b, [[0, y], [HALF, y]], 'dashed', ORANGE)
  for (const x of [16.4, 34.3]) mark(b, [[x, 0], [x, PITCH.width]], 'dashed', ORANGE)
  for (const [y0, y1] of [
    [SIDE_L, SIDE_L + 11],
    [SIDE_R - 11, SIDE_R],
  ]) {
    rect(b, 27.6, y0, 44.6, y1, { color: ORANGE, fillColor: ORANGE, fillOpacity: 0.3, alpha: 0.8 })
  }
  team(b, ORANGE, [
    ['1', 2.6, 34.2],
    ['5', 13.6, 22.7],
    ['4', 13.6, 45.5],
    ['3', 25.2, 8.6],
    ['2', 25.2, 59.8],
    ['6', 25.2, 34.2],
    ['8', 38.7, 19.3],
    ['10', 38.7, 49.1],
    ['11', 47.2, 2.7],
    ['9', 49.2, 34.2],
    ['7', 47.2, 65.3],
  ])
  team(b, WHITE, [
    ['3', 49.9, 8.1],
    ['5', 50.7, 24.7],
    ['4', 50.7, 42.9],
    ['2', 50.3, 58.7],
    ['6', 39.6, 34.2],
    ['8', 31.3, 26.3],
    ['10', 31.5, 41.9],
    ['11', 29.7, 10.4],
    ['7', 29.7, 55.7],
    ['9', 18.7, 34.1],
  ], 180)
  run(b, [[36.6, 19.3], [30, 19.3]], 'dashed', ORANGE)
  run(b, [[36.6, 49.1], [30, 49.1]], 'dashed', ORANGE)
  addBall(b, 5, 34.2)
  return pitchDrill(name, 'half', b, {
    area: 'tactic',
    category: 'tactics',
    players: 21,
    pitch: { color: 'black', lineColor: ORANGE, lineWidth: 'thin' },
    description:
      '+1-Konzept im tiefen Spielaufbau (4-3-3 gegen 4-3-3): Ein oder beide Achter lassen sich in den Halbraum fallen (markierte Zonen). So entsteht im Aufbau eine Überzahl: einer mehr als die pressenden Gegner.',
  })
}

// ---------------------------------------------------------------------------------------
// More tactical structures

const NAVY_PITCH: Partial<PitchStyle> = { color: 'navy', lineColor: TURQUOISE_LINE, lineWidth: 'thin', mowing: 'none' }
const DARK_PITCH: Partial<PitchStyle> = { color: 'black', lineColor: TURQUOISE_LINE, lineWidth: 'thin', mowing: 'none' }

export function widthAndDepth(name: string): Drill {
  const b = builder(FULL)
  const own: [string, Pt][] = [
    ['TW', [11, 33.9]],
    ['P', [73.3, 5.8]],
    ['P', [77.7, 34.3]],
    ['P', [72.6, 62.6]],
    ['F', [67.6, 21.2]],
    ['F', [66.9, 37.8]],
    ['F', [64, 52.5]],
    ['A', [52.4, 33.9]],
    ['A', [44.2, 21]],
    ['A', [44.2, 48.4]],
    ['A', [38, 34.3]],
  ]
  chain(b, [own[1][1], own[2][1], own[3][1]], TURQUOISE_LINE)
  chain(b, [own[8][1], own[10][1], own[9][1], own[7][1], own[8][1]], TURQUOISE_LINE)
  for (const [label, p] of own) player(b, TURQUOISE_LINE, label, p, { symbol: 'outline' })
  for (const p of [
    [101, 35.2],
    [77.9, 13.4],
    [80.8, 30.5],
    [79.5, 41],
    [76.8, 60],
    [69.3, 26.6],
    [70.4, 37.4],
    [64.5, 47.3],
    [61, 24.6],
    [48.4, 29.8],
  ] as Pt[]) {
    player(b, RED, '', p, { rotation: 180, size: 1 })
  }
  text(b, 'P = Pinner: binden die Kette', [29, 34], 0.45)
  text(b, 'F = Floater: zwischen den Linien', [26, 34], 0.45)
  text(b, 'A = Anker: Absicherung', [23, 34], 0.45)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 21,
    pitch: NAVY_PITCH,
    description:
      'Breite und Tiefe halten statt starrer Positionen: drei „Pinner“ binden die gegnerische Kette (Breite und Tiefe), drei „Floater“ bewegen sich zwischen den Linien, vier „Anker“ sichern ab und bauen auf.\n' +
      'Wer welche Rolle hat, darf wechseln – die Struktur bleibt.',
  })
}

export function lanes235(name: string): Drill {
  const b = builder(FULL)
  for (const y of [SIDE_L, SIDE_L + 11, SIDE_R - 11, SIDE_R]) mark(b, [[0, y], [PITCH.length, y]], 'dashed', TURQUOISE_LINE)
  for (const [label, y] of [
    ['FLÜGEL', SIDE_L / 2],
    ['HALBRAUM', SIDE_L + 5.5],
    ['ZENTRUM', 34],
    ['HALBRAUM', SIDE_R - 5.5],
    ['FLÜGEL', SIDE_R + SIDE_L / 2],
  ] as [string, number][]) {
    text(b, label, [92, y], 0.45)
  }
  team(b, TURQUOISE_LINE, [
    ['11', 80, 4],
    ['9', 84, 34],
    ['7', 80, 64],
    ['8', 72, 19.3],
    ['10', 72, 48.7],
    ['3', 60, 16],
    ['6', 58, 34],
    ['2', 60, 52],
    ['5', 46, 26],
    ['4', 46, 42],
    ['1', 8, 34],
  ])
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    pitch: NAVY_PITCH,
    description:
      'Angriffsformation 2-3-5 in fünf Korridoren: Flügelspieler geben die Breite, die Achter besetzen die Halbräume, der Stürmer bindet die Innenverteidiger (oder lässt sich als falsche Neun fallen).\n' +
      'Dahinter drei Spieler für Unterstützung und Absicherung, ganz hinten zwei Innenverteidiger.',
  })
}

export function threeOneSix(name: string): Drill {
  const b = builder(FULL)
  rect(b, 46, 12, 66, 56, { color: RED, fillColor: RED, fillOpacity: 0.2, alpha: 0.9 })
  team(b, BLUE, [
    ['TW', 102, 34],
    ['', 90, 8],
    ['', 90, 20],
    ['', 90, 34],
    ['', 90, 48],
    ['', 90, 60],
    ['', 80, 14],
    ['', 80, 28],
    ['', 80, 40],
    ['', 80, 54],
    ['', 68, 34],
  ], 180)
  team(b, RED, [
    ['TW', 5, 34],
    ['IV', 52, 18],
    ['IV', 50, 34],
    ['IV', 52, 50],
    ['6', 62, 34],
    ['', 86, 3],
    ['', 85, 15],
    ['', 85, 27],
    ['', 85, 41],
    ['', 85, 53],
    ['', 86, 65],
  ])
  addBall(b, 62, 36)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    pitch: { color: 'blue', lineWidth: 'thin', mowing: 'none' },
    description:
      '3-1-6 gegen einen tiefen Block (5-4-1): sechs Spieler binden die gesamte gegnerische Kette, dahinter sichern drei Innenverteidiger und ein Sechser ab (markierte Restverteidigung).\n' +
      'Die Absicherung verhindert Konter, die sechs vorne suchen Lücken in der Kette.',
  })
}

/** 4-4-2 opponent pressing high against the own build-up (goal at the bottom). */
export function buildUpRole(name: string, role: 'cdm' | 'fullback'): Drill {
  const b = builder(FULL)
  const at = (px: number, py: number): Pt => [(667 - py) / 4.54, (px - 950) / 5.88]
  if (role === 'cdm') {
    rect(b, 24.2, 15.3, 35.7, 52.7, { color: WHITE, fillColor: WHITE, fillOpacity: 0.15 })
    text(b, 'POSITIONIEREN', [33.5, 22], 0.45)
    text(b, 'TASCHEN', [33.5, 47], 0.45)
  } else {
    rect(b, 30, 0, 40, 68, { color: WHITE, fillColor: WHITE, fillOpacity: 0.15 })
    text(b, 'POSITIONIEREN', [37, 34], 0.5)
  }
  player(b, BLACK, '1', at(1150, 655))
  team(b, BLUE, [
    ['5', ...at(1060, 652)],
    ['4', ...at(1237, 652)],
    ['3', ...(role === 'fullback' ? ([34, 4] as Pt) : at(971, 557))],
    ['2', ...(role === 'fullback' ? ([34, 64] as Pt) : at(1330, 555))],
    ['6', ...at(1150, 530)],
    ['8', ...at(1097, 440)],
    ['10', ...at(1212, 440)],
    ['9', ...at(1150, 415)],
    ['11', ...at(1001, 431)],
    ['7', ...at(1294, 428)],
  ])
  team(b, RED, [
    ['9', ...at(1150, 583)],
    ['11', ...at(1025, 569)],
    ['7', ...at(1275, 569)],
    ['8', ...at(1083, 467)],
    ['6', ...at(1218, 467)],
    ['10', ...at(1150, 490)],
    ['4', ...at(1117, 400)],
    ['5', ...at(1183, 400)],
    ['2', ...at(1033, 405)],
    ['3', ...at(1267, 405)],
    ['TW', ...at(1150, 258)],
  ], 180)
  if (role === 'fullback') {
    run(b, [[34, 4], [44, 4]], 'dashed')
    run(b, [[34, 64], [44, 64]], 'dashed')
  } else {
    run(b, [at(1150, 530), [30, 28]], 'dashed')
  }
  addBall(b, 2.5, 35.5)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    description:
      role === 'cdm'
        ? 'Der Sechser im Spielaufbau gegen ein 4-4-2-Pressing: Er sucht die Taschen zwischen den gegnerischen Stürmern und Mittelfeldspielern (markierte Zone) und bietet sich mit offener Körperstellung an.\nSo kann der Ball durch die erste Pressinglinie gespielt werden.'
        : 'Die Außenverteidiger im Spielaufbau: Ihre Position (hoch oder tief, breit oder eingerückt) zieht die gegnerischen Flügelspieler mit und öffnet Passwege nach innen.\nMarkierte Zone: Hier positionieren sie sich je nach Pressing des Gegners.',
  })
}

export function oneUnitThirds(name: string): Drill {
  const b = builder(FULL)
  for (const x of [35, 70]) mark(b, [[x, 0], [x, PITCH.width]], 'dashed', CYAN_TEAM)
  rect(b, 7, 1, 54, 67, { color: CYAN_TEAM, dashed: true, pattern: 'dashed' })
  text(b, 'EINE EINHEIT', [55.5, 60], 0.5)
  text(b, 'ABWEHRDRITTEL', [17.5, -2.5], 0.45)
  text(b, 'MITTELDRITTEL', [52.5, -2.5], 0.45)
  text(b, 'ANGRIFFSDRITTEL', [87.5, -2.5], 0.45)
  team(b, CYAN_TEAM, [
    ['11', 46.2, 5.7],
    ['9', 48.1, 33.7],
    ['7', 46.2, 61.8],
    ['8', 33.9, 22],
    ['10', 33.9, 46.1],
    ['3', 21.9, 5.7],
    ['6', 21.9, 33.7],
    ['2', 21.9, 61.8],
    ['5', 12.3, 23.9],
    ['4', 12.3, 44.1],
  ])
  team(b, WHITE, [
    ['1', 100.3, 33.7],
    ['2', 60.1, 15.7],
    ['4', 61.1, 27.8],
    ['5', 61.1, 40],
    ['3', 60.1, 51.8],
    ['7', 44.4, 13.7],
    ['6', 45.2, 26.7],
    ['8', 45.2, 40.8],
    ['11', 44.4, 53.9],
    ['9', 30.1, 27.8],
    ['10', 30.1, 40],
  ], 180)
  addBall(b, 13.5, 24.7)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 21,
    pitch: DARK_PITCH,
    description:
      'Positionsspiel: Die Mannschaft bewegt sich als eine Einheit durch die Drittel – kompakt, mit kurzen Abständen zwischen den Linien.\n' +
      'Rückt der Ball ein Drittel weiter, rückt die ganze Einheit mit (gestrichelter Rahmen).',
  })
}

export function rotation325(name: string): Drill {
  const b = builder(FULL)
  const front: Pt[] = [
    [65, 4.2],
    [71.8, 18.1],
    [75.7, 33.8],
    [71.8, 49.8],
    [64.1, 64.7],
  ]
  const middle: Pt[] = [
    [54.6, 24.9],
    [54.6, 43],
  ]
  const back: Pt[] = [
    [37.4, 16],
    [34.7, 34],
    [37.2, 52.9],
  ]
  chain(b, front, ORANGE)
  chain(b, middle, ORANGE)
  chain(b, back, ORANGE)
  ;['11', '8', '9', '10', '7'].forEach((l, i) => player(b, ORANGE, l, front[i]))
  ;['6', '3'].forEach((l, i) => player(b, ORANGE, l, middle[i]))
  ;['5', '4', '2'].forEach((l, i) => player(b, ORANGE, l, back[i]))
  player(b, ORANGE, '1', [13.3, 34])
  text(b, 'ROTATION IN DIE 3-2-5-STRUKTUR', [62, 34], 0.6)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    pitch: DARK_PITCH,
    description:
      'Vom 4-3-3 in die 3-2-5-Struktur: zum Beispiel rückt ein Außenverteidiger neben den Sechser ein, der andere bildet mit den Innenverteidigern die Dreierkette; die Achter schieben in die Halbräume.\n' +
      'Es gibt nicht den einen Weg – wichtig ist, dass am Ende 3 hinten, 2 davor und 5 vorne stehen.',
  })
}

export function halfSpaceRuns(name: string): Drill {
  const b = builder(FULL)
  team(b, WHITE, [
    ['1', 4, 34],
    ['7', 77.5, 2.7],
    ['9', 79.8, 34],
    ['11', 77.5, 64.5],
    ['10', 72.2, 21.8],
    ['8', 72.2, 47.3],
    ['6', 65.6, 34.4],
    ['3', 58.6, 4.7],
    ['2', 58.6, 62.6],
    ['4', 52.5, 26],
    ['5', 52.5, 42.1],
  ])
  team(b, BLUE, [
    ['TW', 102, 34.7],
    ['', 81.2, 15.8],
    ['', 81.2, 28.5],
    ['', 81.2, 40],
    ['', 81.2, 52.9],
    ['', 74, 15.3],
    ['', 74, 28.5],
    ['', 74, 40],
    ['', 74, 52.9],
    ['', 63.3, 28.5],
    ['', 63.3, 40],
  ], 180)
  run(b, [[72.2, 21.8], [80, 22.5], [92, 21]], 'dashed')
  run(b, [[72.2, 47.3], [80, 46.5], [92, 47]], 'dashed')
  addBall(b, 59.5, 5.5)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    pitch: NAVY_PITCH,
    description:
      'Läufe in den Halbraum: Der Achter oder Zehner startet in die Lücke zwischen Außen- und Innenverteidiger. Hat der Flügelspieler den Außenverteidiger gebunden, ist der Raum frei.\n' +
      'Timing: Der Lauf beginnt, wenn der Pass vorbereitet wird – nicht erst, wenn er gespielt ist.',
  })
}

export function midBlock442(name: string): Drill {
  const b = builder(FULL)
  const back: Pt[] = [
    [41.8, 14.7],
    [41.8, 28.2],
    [41.8, 40.9],
    [41.8, 54.4],
  ]
  const mid: Pt[] = [
    [54.6, 14.7],
    [54.6, 28.1],
    [54.6, 40.8],
    [54.6, 54.4],
  ]
  const front: Pt[] = [
    [66, 28.1],
    [66, 40.3],
  ]
  poly(b, [mid[0], front[0], front[1], mid[3], back[3], back[0]], { color: WHITE, fillColor: WHITE, fillOpacity: 0.12, alpha: 0.9 })
  chain(b, back, YELLOW)
  chain(b, mid, YELLOW)
  chain(b, front, YELLOW)
  ;['2', '4', '5', '3'].forEach((l, i) => player(b, YELLOW, l, back[i]))
  ;['7', '6', '8', '11'].forEach((l, i) => player(b, YELLOW, l, mid[i]))
  ;['10', '9'].forEach((l, i) => player(b, YELLOW, l, front[i]))
  player(b, YELLOW, '1', [5.1, 34.2])
  team(b, BLUE, [
    ['', 97, 34.8],
    ['', 77.2, 23.7],
    ['', 77.2, 43.7],
    ['', 66.5, 3.9],
    ['', 67, 64.7],
    ['', 64.1, 34],
    ['', 54.6, 21.3],
    ['', 54.6, 47.9],
    ['', 44.6, 34.2],
    ['', 47, 3.9],
    ['', 47, 64.7],
  ], 180)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    pitch: NAVY_PITCH,
    description:
      'Der 4-4-2-Mittelfeldblock: zwei Viererketten und zwei Stürmer, kompakt um die Mittellinie (markierte Fläche).\n' +
      'Die Stürmer lenken das Spiel nach außen und schließen den Weg zum Sechser, die Ketten verschieben gemeinsam zur Ballseite. Abstand zwischen den Ketten 10–12 m.',
  })
}

/** Five lanes along the pitch between the penalty areas (dashed). */
const LANES_Y = [14.8, 25.6, 42.4, 53.3]

export function midBlock4231(name: string): Drill {
  const b = builder(FULL)
  for (const y of LANES_Y) mark(b, [[16.5, y], [88.5, y]], 'dashed', WHITE)
  const own: [string, number, number][] = [
    ['ST', 66.8, 38.8],
    ['OM', 61.7, 29.9],
    ['LF', 52.4, 16.9],
    ['RF', 53.6, 52.8],
    ['ZM', 48.2, 27.9],
    ['ZM', 50.6, 41.3],
    ['LV', 37, 16.9],
    ['IV', 35, 28.1],
    ['IV', 36.2, 40.7],
    ['RV', 38.5, 51.5],
  ]
  const at = (i: number): Pt => [own[i][1], own[i][2]]
  // The compact block: from the striker out to both wingers and back to the back four.
  poly(b, [at(0), at(3), at(9), at(8), at(7), at(6), at(2)], { color: YELLOW, fillColor: YELLOW, fillOpacity: 0.22, alpha: 0.9 })
  team(b, YELLOW, own)
  player(b, YELLOW, 'TW', [15, 33.7])
  team(b, BLUE, [
    ['', 75.2, 24.8],
    ['', 77.4, 42.2],
    ['', 62.1, 8.3],
    ['', 61.8, 63.7],
    ['', 56.2, 33.8],
    ['', 48, 47.9],
    ['', 44.6, 20.8],
    ['', 39.1, 4],
    ['', 38.8, 36.3],
    ['', 41.3, 65.3],
  ], 180)
  player(b, GREY, 'TW', [90.6, 33.9], { rotation: 180 })
  addBall(b, 73.3, 31.3)
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    pitch: { color: 'grass', lineWidth: 'thin' },
    description:
      'Verteidigen im 4-2-3-1-Mittelfeldblock: Die Mannschaft steht kompakt um die Mittellinie (gelbe Fläche), der Gegner baut in Ballbesitz um den Block herum auf.\n' +
      'Der Stürmer lenkt den Aufbau auf eine Seite, der offensive Mittelfeldspieler (OM) deckt den Sechser im Deckungsschatten, die Flügel bleiben eng an den Halbräumen. Die fünf Korridore helfen beim Verschieben: Die ballferne Seite rückt bis zum mittleren Korridor ein, Abstand zwischen den Ketten 10–12 m.',
  })
}
