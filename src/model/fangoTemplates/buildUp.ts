import {
  BLACK,
  BLUE,
  FULL,
  GREEN,
  HALF,
  mark,
  pass,
  type Pt,
  RED,
  run,
  team,
  YELLOW,
} from '../extraTemplates'
import { addBall, addGoal, addItem, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { coach, dribble, flight, full, half, keeper, marker, MID_Y, note, shot, W } from './helpers'

// Build-up and team drills

const DUMMIES: Pt[] = [
  [20, 18],
  [20, 26],
  [20, 42],
  [20, 50],
  [31, 34],
]

function systemBase(b: Builder): void {
  addGoal(b, 'goal', 0, MID_Y, 0)
  keeper(b, [1.5, MID_Y], GREEN)
  for (const [x, y] of DUMMIES) addItem(b, 'dummy', x, y, { size: 1.5, rotation: 180 })
}

function systemDrill(name: string, b: Builder, description: string): Drill {
  return half(name, b, { area: 'drill', category: 'tactics', players: 8, description })
}

export function systemAction1(name: string): Drill {
  const b = builder(FULL)
  systemBase(b)
  team(b, BLUE, [
    ['6', 48, 34],
    ['LA', 38, 7],
    ['ST', 28, 34],
    ['RA', 36, 61],
    ['10', 38, 30],
  ])
  addBall(b, 47, 34)
  pass(b, [48, 34], [38.5, 8], 'solid', 1)
  dribble(b, [[38, 7], [16, 6]])
  flight(b, [[15, 6], [9, 20], [6, 30]])
  run(b, [[28, 34], [7, 29]], 'dashed')
  run(b, [[36, 61], [8, 41]], 'dashed')
  run(b, [[38, 30], [14, 34]], 'dashed')
  return systemDrill(
    name,
    b,
    'Systemübung Offensive, Aktion 1: Der Sechser spielt auf den linken Flügel, der dribbelt bis zur Grundlinie und flankt.\n' +
      'Stürmer an den kurzen Pfosten, rechter Flügel an den langen Pfosten, der Zehner in den Rückraum. Die Stangen sind die Abwehr. Danach Sprint zur Startposition.',
  )
}

export function systemAction2(name: string): Drill {
  const b = builder(FULL)
  systemBase(b)
  team(b, BLUE, [
    ['6', 48, 34],
    ['LA', 36, 7],
    ['ST', 26, 34],
    ['RA', 34, 60],
    ['10', 36, 28],
  ])
  addBall(b, 47, 34)
  pass(b, [48, 34], [27, 34], 'solid', 1)
  pass(b, [26, 34], [34, 29], 'solid', 2)
  pass(b, [35, 29], [12, 47], 'solid', 3)
  run(b, [[34, 60], [12, 48]], 'dashed')
  shot(b, [11, 47], [0.5, 37])
  run(b, [[36, 7], [10, 24]], 'dashed')
  return systemDrill(
    name,
    b,
    'Systemübung Offensive, Aktion 2: Vertikaler Pass auf den Stürmer, der klatschen lässt (Wandspiel) auf den Zehner.\n' +
      'Der Zehner spielt den Steilpass in den Lauf des rechten Flügels hinter die Abwehr, Abschluss. Der linke Flügel geht auf den Abpraller.',
  )
}

export function systemAction3(name: string): Drill {
  const b = builder(FULL)
  systemBase(b)
  team(b, BLUE, [
    ['6', 48, 34],
    ['RA', 32, 58],
    ['RV', 42, 65],
    ['ST', 26, 34],
    ['LA', 34, 9],
  ])
  addBall(b, 47, 34)
  pass(b, [48, 34], [33, 57], 'solid', 1)
  dribble(b, [[32, 58], [26, 50]])
  run(b, [[42, 65], [14, 63]], 'dashed')
  pass(b, [26, 50], [14, 62], 'solid', 2)
  flight(b, [[13, 62], [9, 50], [7, 38]])
  run(b, [[26, 34], [7, 37]], 'dashed')
  run(b, [[34, 9], [9, 28]], 'dashed')
  return systemDrill(
    name,
    b,
    'Systemübung Offensive, Aktion 3: Pass auf den rechten Flügel, der nach innen dribbelt und den Gegenspieler mitzieht.\n' +
      'Der Außenverteidiger hinterläuft und bekommt den Ball auf die Außenbahn, Flanke auf Stürmer und linken Flügel.',
  )
}

export function systemAction4(name: string): Drill {
  const b = builder(FULL)
  systemBase(b)
  team(b, BLUE, [
    ['6', 48, 34],
    ['LA', 34, 8],
    ['10', 34, 30],
    ['RA', 32, 60],
    ['ST', 26, 38],
  ])
  addBall(b, 47, 34)
  pass(b, [48, 34], [35, 9], 'solid', 1)
  pass(b, [34, 8], [34, 29], 'solid', 2)
  flight(b, [[34, 30], [36, 46], [28, 60]])
  run(b, [[32, 60], [27, 61]], 'dashed')
  flight(b, [[27, 61], [14, 52], [7, 36]])
  run(b, [[26, 38], [7, 35]], 'dashed')
  run(b, [[34, 8], [10, 26]], 'dashed')
  note(b, 'Sprint zur Startposition', [44, 56])
  return systemDrill(
    name,
    b,
    'Systemübung Offensive, Aktion 4: Über links und den Zehner verlagern – Seitenwechsel auf den rechten Flügel, der direkt flankt.\n' +
      'Stürmer und linker Flügel attackieren den Strafraum. Danach alle im Sprint zurück zur Startposition.',
  )
}

export function buildUp433(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['IV', 12, 22],
    ['IV', 12, 46],
    ['LV', 28, 4],
    ['RV', 28, 64],
    ['6', 22, 34],
    ['8', 38, 24],
    ['8', 38, 44],
    ['LA', 55, 6],
    ['ST', 58, 34],
    ['RA', 55, 62],
  ])
  keeper(b, [3, MID_Y])
  addBall(b, 4, 35)
  mark(b, [[35, 0], [35, W]], 'dashed', RED)
  pass(b, [3, 34], [11.5, 22], 'solid', 1)
  pass(b, [12, 22], [27.5, 4.5], 'solid', 2)
  pass(b, [28, 4], [37.5, 23.5], 'solid', 3)
  run(b, [[28, 4], [46, 3]], 'dashed')
  run(b, [[55, 6], [62, 16]], 'dashed')
  run(b, [[38, 44], [50, 42]], 'dashed')
  run(b, [[22, 34], [28, 30]], 'dashed')
  note(b, 'Gegenpressing-Linie', [36.8, 56])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Spieleröffnung im 4-3-3: Torspieler → Innenverteidiger → Außenverteidiger → Achter im Halbraum.\n' +
      'Die Außenverteidiger stehen hoch und breit, die Flügel ziehen nach innen, der Sechser bietet sich zwischen den Innenverteidigern an. Bei Ballverlust Gegenpressing bis zur roten Linie.',
  })
}

export function buildUp4231(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['LV', 26, 4],
    ['IV', 12, 22],
    ['IV', 12, 46],
    ['RV', 26, 64],
    ['6', 22, 30],
    ['6', 30, 40],
    ['LM', 46, 8],
    ['10', 46, 34],
    ['RM', 46, 60],
    ['ST', 62, 34],
  ])
  keeper(b, [3, MID_Y])
  team(b, RED, [
    ['', 22, 26],
    ['', 22, 42],
    ['', 34, 12],
    ['', 34, 28],
    ['', 34, 44],
    ['', 34, 56],
  ], 180)
  addBall(b, 13, 23)
  run(b, [[22, 30], [16, 34]], 'dashed', BLACK)
  pass(b, [12, 22], [25.5, 4.5], 'solid', 2)
  run(b, [[46, 8], [40, 18]], 'dashed', BLUE)
  run(b, [[46, 34], [54, 24]], 'dashed', BLUE)
  marker(b, '1', [18, 38], BLACK)
  marker(b, '2', [18, 10], BLUE)
  marker(b, '3', [44, 22], BLUE)
  note(b, '1 Laufweg vor der Spieleröffnung · 2 Passweg · 3 Laufweg neue Situation', [80, 34])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 17,
    description:
      'Spieleröffnung aus dem 4-2-3-1 gegen ein 4-4-2-Pressing: (1) Ein Sechser kippt zwischen die Innenverteidiger ab, (2) der Pass geht auf den Außenverteidiger, (3) Flügel und Zehner reagieren mit neuen Laufwegen.\n' +
      'Die Nummern auf dem Feld zeigen die Reihenfolge.',
  })
}

export function buildUpVsMidPress(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, MID_Y, 0)
  keeper(b, [1.5, MID_Y])
  team(b, BLUE, [
    ['', 12, 18],
    ['', 12, 50],
    ['', 22, 34],
    ['', 30, 8],
    ['', 30, 60],
    ['', 42, 34],
  ])
  team(b, RED, [
    ['', 20, 24],
    ['', 20, 44],
    ['', 33, 16],
    ['', 33, 52],
    ['', 36, 34],
    ['', 48, 30],
  ], 180)
  mark(b, [[HALF, 0], [HALF, W]], 'dashed', RED)
  mark(b, [[15, 0], [15, W]], 'dashed', BLUE)
  coach(b, [60, 14])
  coach(b, [60, 54])
  addBall(b, 3, 36)
  pass(b, [12, 50], [29.5, 59.5], 'solid', 1)
  pass(b, [30, 60], [59, 54], 'solid', 2)
  note(b, 'Flachpass zum Trainer: 3 Punkte · Dribbling über die Mittellinie: 1 Punkt', [70, 34])
  note(b, 'Pressingbegrenzung', [16.6, 60])
  return full(name, b, {
    area: 'drill',
    category: 'game',
    players: 13,
    fieldSize: 'Halbfeld mit Großtor',
    description:
      'Spielaufbau 6 + TW gegen 6 gegen Mittelfeldpressing: Blau baut von hinten auf und spielt einen Flachpass zu einem der Trainer an der Mittellinie (3 Punkte) oder dribbelt über die Mittellinie (1 Punkt).\n' +
      'Rot presst erst ab der blauen Linie. Nach Ballgewinn hat Rot 10–15 Sekunden für den Torabschluss.',
  })
}

export function sidelineDiagonal(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, MID_Y, 0)
  keeper(b, [1.5, MID_Y], GREEN)
  team(b, BLUE, [
    ['AV', 36, 4],
    ['LA', 28, 8],
    ['10', 27, 32],
    ['ST', 18, 30],
    ['RA', 24, 56],
  ])
  team(b, RED, [
    ['', 24, 10],
    ['', 14, 26],
    ['', 14, 40],
    ['', 20, 48],
    ['', 30, 26],
  ], 180)
  addBall(b, 35, 5)
  flight(b, [[35, 5], [24, 2], [14, 7]])
  run(b, [[28, 8], [14, 6]], 'dashed')
  run(b, [[36, 4], [24, 1]], 'dashed', YELLOW)
  run(b, [[18, 30], [8, 28]], 'dashed')
  note(b, 'Option 1: Chipball hinter die Kette', [10, 16])
  note(b, 'Option 2: Hinterlaufen', [40, 12])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 12,
    description:
      'Ausnutzen der 2:1-Situation an der Seitenlinie: Außenverteidiger und Flügel gegen einen Gegenspieler.\n' +
      'Option 1: Der Flügel startet in die Tiefe, der Außenverteidiger chippt den Ball diagonal hinter die Kette. Option 2: Der Außenverteidiger hinterläuft und bekommt den Ball. Stürmer greift den kurzen Pfosten an.',
  })
}