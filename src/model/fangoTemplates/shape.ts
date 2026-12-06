import { PITCH } from '../../field/dimensions'
import {
  BLUE,
  FULL,
  GREEN,
  GREY,
  HALF,
  mark,
  PA_NEAR,
  player,
  PURPLE,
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
} from '../extraTemplates'
import { addBall, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { full, half, keeper, marker, MID_Y, note, type Pos, W, withScenes } from './helpers'

// Team shapes and match plans

const BACK_FOUR: Pos[] = [
  ['LV', 17, 9],
  ['IV', 15, 26],
  ['IV', 15, 42],
  ['RV', 17, 59],
]
const BACK_THREE: Pos[] = [
  ['IV', 15, 18],
  ['IV', 14, 34],
  ['IV', 15, 50],
]

const SHAPES: Record<string, { label: string; positions: Pos[] }> = {
  '4231': {
    label: '4-2-3-1',
    positions: [...BACK_FOUR, ['6', 26, 27], ['6', 26, 41], ['LM', 34, 10], ['10', 36, 34], ['RM', 34, 58], ['ST', 46, 34]],
  },
  '442': {
    label: '4-4-2',
    positions: [...BACK_FOUR, ['LM', 29, 10], ['ZM', 28, 27], ['ZM', 28, 41], ['RM', 29, 58], ['ST', 42, 28], ['ST', 42, 40]],
  },
  '4141': {
    label: '4-1-4-1',
    positions: [...BACK_FOUR, ['6', 24, 34], ['LM', 33, 10], ['8', 32, 26], ['8', 32, 42], ['RM', 33, 58], ['ST', 45, 34]],
  },
  '433': {
    label: '4-3-3',
    positions: [...BACK_FOUR, ['6', 24, 34], ['8', 32, 24], ['8', 32, 44], ['LA', 42, 9], ['ST', 46, 34], ['RA', 42, 59]],
  },
  '343': {
    label: '3-4-3',
    positions: [...BACK_THREE, ['LM', 27, 6], ['ZM', 26, 27], ['ZM', 26, 41], ['RM', 27, 62], ['LA', 40, 14], ['ST', 45, 34], ['RA', 40, 54]],
  },
  '3412': {
    label: '3-4-1-2',
    positions: [...BACK_THREE, ['LM', 27, 6], ['ZM', 26, 27], ['ZM', 26, 41], ['RM', 27, 62], ['10', 36, 34], ['ST', 45, 28], ['ST', 45, 40]],
  },
  '442d': {
    label: '4-4-2 Raute',
    positions: [...BACK_FOUR, ['6', 24, 34], ['8', 30, 18], ['8', 30, 50], ['10', 37, 34], ['ST', 45, 28], ['ST', 45, 40]],
  },
}

/** Team shape in the own half with the defensive funnel and the step-up / waiting lines. */
export function teamShape(key: keyof typeof SHAPES) {
  return (name: string): Drill => {
    const b = builder(FULL)
    const { label, positions } = SHAPES[key]
    mark(b, [[5.5, 24.84], [HALF, 1]], 'dashed', GREY)
    mark(b, [[5.5, 43.16], [HALF, 67]], 'dashed', GREY)
    mark(b, [[44, 0], [44, W]], 'dashed', RED)
    mark(b, [[22, 0], [22, W]], 'dashed', BLUE)
    run(b, [[24, -2], [43, -2]], 'solid', RED)
    run(b, [[43, 70], [24, 70]], 'solid', BLUE)
    note(b, 'vorrücken bis hier', [46.5, 8])
    note(b, 'Warteposition: zurückweichen bis hier', [24.5, 52])
    note(b, 'defensiver Trichter: je näher am eigenen Tor, desto enger', [8, 58])
    team(b, BLUE, positions)
    keeper(b, [3, MID_Y])
    text(b, label, [50, 34], 1)
    return half(name, b, {
      area: 'tactic',
      category: 'tactics',
      players: 11,
      description:
        `Grundordnung ${label} gegen den Ball: Die Mannschaft rückt im Verbund bis zur roten Linie vor und weicht bei Ballverlust höchstens bis zur blauen Linie (Warteposition) zurück.\n` +
        'Defensiver Trichter (graue Linien): Je näher am eigenen Tor, desto enger steht die Mannschaft zusammen. Namen und Nummern direkt bei den Spielern eintragen.',
    })
  }
}

export function midfieldBlock(name: string): Drill {
  const b = builder(FULL)
  rect(b, 30, 3, 62, W - 3, { color: WHITE, fillColor: WHITE, fillOpacity: 0.18, dashed: true, label: 'MF-Pressing-Block' })
  mark(b, [[HALF, 0], [HALF, W]], 'dashed', RED)
  team(b, BLUE, [
    ['LV', 33, 10],
    ['IV', 32, 27],
    ['IV', 32, 41],
    ['RV', 33, 58],
    ['LM', 44, 9],
    ['ZM', 43, 26],
    ['ZM', 43, 42],
    ['RM', 44, 59],
    ['ST', 56, 28],
    ['ST', 56, 40],
  ])
  keeper(b, [12, MID_Y])
  team(b, RED, [
    ['', 18, 22],
    ['', 18, 46],
    ['', 28, 6],
    ['', 28, 62],
    ['', 36, 34],
  ], 0)
  addBall(b, 19, 23)
  note(b, 'Abstand der Ketten 8–10 m', [66, 52])
  text(b, 'Pressinglinie', [55, 63], 0.5)
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 16,
    description:
      'Mittelfeld-Pressing im 4-4-2: Die Mannschaft steht kompakt in einem Block (markierte Fläche), die Stürmer warten an der Mittellinie.\n' +
      'Gepresst wird erst, wenn der Gegner über die Pressinglinie spielt oder ein Auslöser kommt (schlechter Pass, Ball zum Außenverteidiger, Rückpass).',
  })
}

export function shapeZones(name: string): Drill {
  const b = builder(FULL)
  rect(b, 0, SIDE_L, PA_NEAR, SIDE_R, { color: GREEN, fillColor: GREEN, fillOpacity: 0.3, label: 'Box defensiv' })
  rect(b, PITCH.length - PA_NEAR, SIDE_L, PITCH.length, SIDE_R, { color: YELLOW, fillColor: YELLOW, fillOpacity: 0.3, label: 'Box offensiv' })
  b.zones.push({
    id: `zone-tpl-z${b.zones.length + 1}`,
    shape: 'ellipse',
    x: HALF,
    y: MID_Y,
    width: 46,
    height: 34,
    rotation: 0,
    color: RED,
    fillColor: RED,
    fillOpacity: 0.08,
    dashed: true,
    label: 'Zentrum',
    goals: 0,
    corners: null,
  })
  for (const y of [11, W - 11]) mark(b, [[PA_NEAR, y], [PITCH.length - PA_NEAR, y]], 'dashed')
  text(b, 'Außenzone', [70, 5], 0.55, -90)
  text(b, 'Außenzone', [70, W - 5], 0.55, 90)
  text(b, 'Halbfeld', [30, 18], 0.55)
  text(b, 'Halbfeld', [30, 50], 0.55)
  text(b, 'Halbfeld', [75, 18], 0.55)
  text(b, 'Halbfeld', [75, 50], 0.55)
  team(b, BLUE, [
    ['LV', 24, 9],
    ['IV', 20, 26],
    ['IV', 20, 42],
    ['RV', 24, 59],
    ['6', 38, 27],
    ['6', 38, 41],
    ['LM', 56, 10],
    ['10', 58, 34],
    ['RM', 56, 58],
    ['ST', 76, 34],
  ])
  keeper(b, [4, MID_Y])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Die Zonen der Grundordnung: Box defensiv und offensiv (Strafräume), Zentrum um den Mittelkreis, vier Halbfelder und die beiden Außenzonen.\n' +
      'Jeder Spieler kennt seine Zone mit und gegen den Ball. Grundlage für Besprechungen: Wer verteidigt welche Zone, wer besetzt sie im Ballbesitz?',
  })
}

/** Shirt numbers 2–11 per system (keeper separately); the same numbers move from scene to scene. */
const PRESSING_SYSTEMS: { caption: string; keeper: Pt; team: Pos[] }[] = [
  {
    caption: '1 · Grundordnung 4-3-3 – Angriffspressing',
    keeper: [12.8, 33.7],
    team: [
      ['2', 47.6, 59.5],
      ['3', 41.4, 45.6],
      ['4', 48.5, 8.2],
      ['5', 41.7, 22.4],
      ['6', 48, 33.7],
      ['8', 65, 42.8],
      ['10', 65, 24],
      ['7', 76.7, 58.7],
      ['9', 81.4, 33.7],
      ['11', 76, 9.3],
    ],
  },
  {
    caption: '2 · System Mittelfeldpressing 4-2-3-1',
    keeper: [7.5, 33.7],
    team: [
      ['2', 44.6, 52.2],
      ['3', 38.9, 41],
      ['4', 44.6, 16.2],
      ['5', 38.9, 26.6],
      ['6', 48, 28.3],
      ['8', 48, 38.6],
      ['10', 54.5, 33.7],
      ['7', 54.5, 47],
      ['9', 66, 33.7],
      ['11', 54.5, 21.6],
    ],
  },
  {
    caption: '3 · System ultra-defensiv: Abwehrpressing 4-5-1',
    keeper: [2.5, 33.7],
    team: [
      ['2', 31, 53.6],
      ['3', 25.4, 42.8],
      ['4', 31, 13.6],
      ['5', 25.4, 24.7],
      ['6', 31, 33.5],
      ['8', 34.2, 42.9],
      ['10', 34.2, 24.7],
      ['7', 39.9, 50.5],
      ['9', 42.7, 33.5],
      ['11', 39.9, 17.5],
    ],
  },
]

export function pressingLines(name: string): Drill {
  const scenes = PRESSING_SYSTEMS.map((system) => {
    const b = builder(FULL)
    const lines: [number, string][] = [
      [83, 'Angriffspressing'],
      [62.5, 'MF-Pressinglinie 1'],
      [41, 'ABW-Pressinglinie 2'],
      [23, 'Rückzugslinie ca. 22 m'],
    ]
    for (const [x, label] of lines) {
      mark(b, [[x, 0], [x, W]], 'dashed', RED)
      note(b, label, [x + 1.8, 4])
    }
    rect(b, 37, 13.6, 63.5, 54, { color: GREEN, fillColor: YELLOW, fillOpacity: 0.25, dashed: true })
    mark(b, [[1, 25], [52, 1]], 'dashed', BLUE)
    mark(b, [[1, 43], [52, 67]], 'dashed', BLUE)
    keeper(b, system.keeper)
    team(b, BLUE, system.team)
    note(b, 'Grundordnung 4-3-3 → MF-Pressing 4-2-3-1 → ultra-defensiv 4-5-1', [94, 34])
    return { b, caption: system.caption }
  })
  const drill = full(name, scenes[0].b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Orientierung gegen den Ball mit vier Linien: Angriffspressing, Mittelfeld-Pressinglinie 1, Abwehr-Pressinglinie 2 und Rückzugslinie bei etwa 22 m.\n' +
      'Drei Szenen zeigen, wie die Mannschaft umstellt: aus der Grundordnung 4-3-3 (Angriffspressing) wird im Mittelfeldpressing ein 4-2-3-1, tief verteidigt ein 4-5-1 – und nach Ballgewinn wieder die Grundordnung.\n' +
      'Gelb: der Raum, den das Mittelfeldpressing zustellt. Der defensive Trichter (blau) wird zum eigenen Tor hin enger.',
  })
  return withScenes(drill, scenes)
}

export function thirdsFreedom(name: string): Drill {
  const b = builder(FULL)
  for (const x of [35, 70]) mark(b, [[x, 0], [x, W]], 'dashed', RED)
  for (const y of [SIDE_L, 27.9, 40.1, SIDE_R]) mark(b, [[0, y], [70, y]], 'dashed', BLUE)
  rect(b, 70, 0.5, PITCH.length - 0.5, W - 0.5, { color: YELLOW, fillColor: YELLOW, fillOpacity: 0.2 })
  for (const [x, label] of [
    [17, '1/3'],
    [52, '2/3'],
    [87, '3/3'],
  ] as const)
    marker(b, label, [x, -2], YELLOW)
  team(b, BLUE, [
    ['IV', 14, 24],
    ['IV', 14, 44],
    ['LV', 30, 1.5],
    ['RV', 30, 66.5],
    ['6', 28, 34],
    ['8', 46, 22],
    ['8', 46, 46],
    ['LA', 62, 1.5],
    ['RA', 62, 66.5],
    ['ST', 66, 34],
  ])
  keeper(b, [3, MID_Y])
  note(b, '„Freedom“ im letzten Drittel: alle Freiheiten', [88, 34])
  note(b, '1. und 2. Drittel: positionstreu im Ballbesitz', [30, 34])
  note(b, 'auf der Kalkposition (breit an der Linie)', [72, 10])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Ballbesitz in Dritteln: Im ersten und zweiten Drittel bleibt jeder auf seiner Position, die Außen stehen auf der Kalkposition (ganz breit an der Linie).\n' +
      'Im letzten Drittel gilt „Freedom“: alle Freiheiten (Kreuzen, Hinterlaufen, Dribbling). Die fünf Korridore helfen beim Besetzen der Räume.',
  })
}

export function lanesAndZones(name: string): Drill {
  const b = builder(FULL)
  for (const y of [SIDE_L, 27.9, 40.1, SIDE_R]) mark(b, [[0, y], [PITCH.length, y]], 'dashed', GREEN)
  for (const x of [PA_NEAR, 35, HALF, 70, PITCH.length - PA_NEAR]) mark(b, [[x, 0], [x, W]], 'dashed', RED)
  rect(b, 55, 3, 75, W - 3, { color: PURPLE, fillColor: PURPLE, fillOpacity: 0.25, label: 'Pressingbereich' })
  for (const [y, label] of [
    [7, 'AZ'],
    [20.9, 'HRZ'],
    [34, 'ZZ'],
    [47.1, 'HRZ'],
    [61, 'AZ'],
  ] as const)
    text(b, label, [PITCH.length + 2, y], 0.5)
  for (const [x, label] of [
    [8, 'Abschlusszone'],
    [26, 'Übergangszone'],
    [44, 'Mittelzone'],
    [61, 'Mittelzone'],
    [79, 'Übergangszone'],
    [97, 'Abschlusszone'],
  ] as const)
    text(b, label, [x, -2.5], 0.45)
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      'Spielfeldeinteilung für die Besprechung: 5 Längszonen (2 Außenzonen AZ, 2 Halbraumzonen HRZ, Zentrumszone ZZ) und 6 Querzonen (2 Abschluss-, 2 Übergangs-, 2 Mittelzonen).\n' +
      'Die violette Fläche zeigt den Pressingbereich, in dem die Mannschaft den Gegner stellt.',
  })
}

export function squadPlan(name: string): Drill {
  const b = builder(FULL)
  const positions: Pos[] = [
    ['1', 4, 34],
    ['3', 20, 10],
    ['4', 17, 26],
    ['5', 17, 42],
    ['2', 20, 58],
    ['6', 31, 34],
    ['8', 42, 24],
    ['10', 42, 44],
    ['11', 56, 10],
    ['9', 62, 34],
    ['7', 56, 58],
  ]
  for (const [label, x, y] of positions) {
    player(b, label === '1' ? YELLOW : BLUE, label, [x, y], { name: '…' })
  }
  note(b, 'Kaderplanung 4-3-3', [80, 34])
  text(b, 'Zugänge:', [74, 12], 0.55)
  text(b, 'Abgänge:', [74, 56], 0.55)
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Kaderplanung: Die Positionen 1–11 im 4-3-3 mit Namensschildern zum Ausfüllen (Spieler antippen → Name).\n' +
      'Neben die Positionen passen die Alternativen als Text; unten Zugänge und Abgänge. Mit „Mannschaft → Aufstellen“ lassen sich auch Spieler aus dem Kader setzen.',
  })
}

export function sevenOutThreeIn(name: string): Drill {
  const b = builder(FULL)
  b.zones.push({
    id: `zone-tpl-z${b.zones.length + 1}`,
    shape: 'ellipse',
    x: 38,
    y: MID_Y,
    width: 22,
    height: 22,
    rotation: 0,
    color: GREEN,
    fillColor: GREEN,
    fillOpacity: 0.15,
    dashed: true,
    label: '',
    goals: 0,
    corners: null,
  })
  team(b, BLUE, [
    ['LIV', 16, 20],
    ['ZIV', 14, 34],
    ['RIV', 16, 48],
    ['LV', 42, 2.5],
    ['RV', 42, 65.5],
    ['6', 32, 34],
    ['8', 40, 28],
    ['10', 40, 40],
    ['ST', 64, 26],
    ['ST', 64, 42],
  ])
  keeper(b, [3, MID_Y])
  run(b, [[32.5, 33], [39, 28.5]], 'dashed', GREEN)
  run(b, [[40, 29], [40, 39]], 'dashed', GREEN)
  run(b, [[39.5, 40.5], [33, 35]], 'dashed', GREEN)
  run(b, [[42, 65.5], [62, 65.5]], 'dashed', RED)
  note(b, 'Rotation der 3 im Zentrum (6-8-10)', [52, 34])
  note(b, '7 außen, 3 innen: Dreiecke mit und gegen den Ball', [80, 34])
  note(b, 'asymmetrisch auf den Rahmen', [52, 62])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Grundordnung 3-4-1-2 mit „7 außen, 3 innen“: Sieben Spieler halten die Breite und die Linien, drei Spieler im Zentrum (6-8-10) rotieren im grünen Kreis.\n' +
      'Über Dreiecksbildung mit und gegen den Ball bleibt das Zentrum besetzt. Ein Außenverteidiger schiebt asymmetrisch hoch, die Stürmer besetzen beide Halbräume.',
  })
}