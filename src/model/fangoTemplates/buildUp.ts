import {
  BLACK,
  BLUE,
  FULL,
  GREEN,
  GREY,
  HALF,
  mark,
  pass,
  player,
  pts,
  type Pt,
  RED,
  run,
  team,
  text,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addBall, addGoal, addItem, addLine, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { areaDrill, coach, dribble, flight, full, GRASS, half, keeper, marker, MID_Y, note, numbered, shot, SKY_LINE, W } from './helpers'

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
  dribble(b, [[38, 7], [16, 6]], 2)
  flight(b, [[15, 6], [9, 20], [6, 30]], YELLOW, 3)
  run(b, [[28, 34], [7, 29]], 'dashed', WHITE, 3)
  run(b, [[36, 61], [8, 41]], 'dashed', WHITE, 3)
  run(b, [[38, 30], [14, 34]], 'dashed', WHITE, 3)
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
  run(b, [[34, 60], [12, 48]], 'dashed', WHITE, 3)
  shot(b, [11, 47], [0.5, 37], 4)
  run(b, [[36, 7], [10, 24]], 'dashed', WHITE, 4)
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
  numbered(b, 'dribble', [[32, 58], [26, 50]], 2)
  numbered(b, 'run', [[42, 65], [14, 63]], 2)
  pass(b, [26, 50], [14, 62], 'solid', 3)
  addLine(b, 'pass', pts([[13, 62], [9, 50], [7, 38]]), { color: YELLOW, pattern: 'dashed', smooth: true, step: 4 })
  numbered(b, 'run', [[26, 34], [7, 37]], 4)
  numbered(b, 'run', [[34, 9], [9, 28]], 4)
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
  flight(b, [[34, 30], [36, 46], [28, 60]], YELLOW, 3)
  run(b, [[32, 60], [27, 61]], 'dashed', WHITE, 3)
  flight(b, [[27, 61], [14, 52], [7, 36]], YELLOW, 4)
  run(b, [[26, 38], [7, 35]], 'dashed', WHITE, 4)
  run(b, [[34, 8], [10, 26]], 'dashed', WHITE, 4)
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
  pass(b, [3.4, 36.6], [11.2, 48.8], 'solid', 1)
  pass(b, [12, 50], [29.5, 59.5], 'solid', 2)
  pass(b, [30, 60], [59, 54], 'solid', 3)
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
// Passing patterns ("Passformen")

const DARK_RED = '#991b1b'
const PINK = '#ff2bd6'

export function yCircuit(name: string): Drill {
  const area = { length: 48, width: 40 }
  const b = builder(area)
  addGoal(b, 'goal', 35.4, 4, 90)
  addGoal(b, 'goal', 10.9, 36.2, 270)
  for (const [x, y, color] of [
    [28.2, 10.8, RED],
    [14.7, 11.4, RED],
    [21.3, 16.8, RED],
    [21.8, 27.8, RED],
    [31.5, 20.9, PINK],
    [11, 20.6, PINK],
  ] as const)
    addItem(b, 'cone', x, y, { color, size: 0.9 })
  player(b, BLUE, 'ZIV', [22, 29.4], { highlight: true })
  team(b, BLUE, [
    ['', 19.6, 31.4],
    ['', 21.4, 33.2],
    ['', 23.6, 32.6],
  ])
  player(b, YELLOW, 'RF', [30.4, 21.6])
  player(b, GREEN, 'ST', [27.5, 12])
  team(b, BLUE, [
    ['6', 22.9, 16.6],
    ['10', 14.7, 9.1],
    ['ST', 10.3, 18.7],
  ])
  addBall(b, 23.4, 27.3)
  // for the variant with the RF
  addBall(b, 28.6, 19.3)
  numbered(b, 'pass', [[23.4, 26.9], [29.7, 22.3]], 1, WHITE)
  numbered(b, 'run', [[22.4, 27.9], [25.6, 20.9]], 2)
  numbered(b, 'pass', [[29.6, 21.6], [27.1, 21.7]], 2, WHITE)
  numbered(b, 'pass', [[27.3, 20.3], [28.6, 12.3]], 3, WHITE)
  numbered(b, 'pass', [[27.8, 19.7], [33.5, 16.3]], 3, WHITE)
  addLine(b, 'run', pts([[32, 21.8], [33.5, 20.3], [34.2, 16.8]]), { color: WHITE, pattern: 'dashed', smooth: true, step: 3 })
  numbered(b, 'dribble', [[34.5, 15.8], [34.8, 10.1]], 4)
  numbered(b, 'shot', [[34.9, 9.8], [37.8, 4.3]], 5)
  numbered(b, 'pass', [[27.5, 13.6], [25.9, 21]], 4, WHITE)
  numbered(b, 'pass', [[25.3, 20.9], [24.2, 17.5]], 5, WHITE)
  numbered(b, 'pass', [[23.7, 15.5], [26.5, 12.5]], 6, WHITE)
  numbered(b, 'pass', [[26.1, 10.8], [16.1, 9.9]], 7, WHITE)
  numbered(b, 'pass', [[15.8, 10.4], [20.9, 14.9]], 8, WHITE)
  numbered(b, 'pass', [[20.9, 15.8], [11.6, 18.7]], 9, WHITE)
  numbered(b, 'run', [[13.6, 10.1], [10.9, 16.8]], 10)
  numbered(b, 'dribble', [[9.8, 20.3], [11.7, 25.9]], 10)
  numbered(b, 'pass', [[12.7, 26.9], [19.3, 29.1]], 11, WHITE)
  numbered(b, 'run', [[12, 26.9], [13.6, 30.7]], 11)
  numbered(b, 'pass', [[19, 29.7], [14.2, 30.9]], 12, WHITE)
  numbered(b, 'shot', [[13.6, 31], [9.6, 35.4]], 13)
  note(b, 'Linienbrecher vom ZIV auf den ST (3) – Variante: auf den RF', [40.5, 25.3])
  // Players a bit smaller than usual, as in the drawing (many stations close together).
  for (const item of b.items) if (item.type === 'player') item.size = 1.1
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 9,
    pitch: GRASS,
    outline: false,
    description:
      'Kreisel aus der Y-Passform mit zwei Toren: Der Innenverteidiger (ZIV) spielt den Rechtsaußen (RF) an (1) und startet in den Halbraum, RF legt ab (2). ZIV spielt den „Linienbrecher“ auf den Stürmer (ST, 3) – Variante: in den Lauf des RF, der andribbelt und aufs obere Tor abschließt.\n' +
      'Der Stürmer lässt klatschen (4), über den Sechser (5, 6) zurück zum Stürmer, weiter auf den Zehner (7), wieder zum Sechser (8) und links raus (9). Der Zehner rückt auf die linke Position nach.\n' +
      'Links wird angedribbelt (10) und zurück zur Startgruppe gespielt (11); nach dem Rückpass (12) Abschluss aufs untere Tor (13). Jeder läuft seinem Pass nach auf die nächste Station. Coaching: offene Stellung, Passschärfe, Timing zwischen Andribbeln und Linienbrecher.',
  })
}

/** Start, middle and the four outer cones of the Y form on the big pitch, with the queue at the start. */
function yBase(b: Builder, rightMiniGoal = true): void {
  for (const [x, y, color] of [
    [30.5, 31, RED],
    [47, 30, RED],
    [74, 13.4, RED],
    [74, 43.6, RED],
    [41, 8.2, DARK_RED],
    [41, 48.8, DARK_RED],
  ] as const)
    addItem(b, 'cone', x, y, { color, size: 0.9 })
  addGoal(b, 'minigoal', 15, 17, 0, 1.3)
  if (rightMiniGoal) addGoal(b, 'minigoal', 15, 41, 0, 1.3)
  team(b, GREEN, [
    ['', 28, 30],
    ['', 27, 28.2],
    ['', 26, 26.4],
  ])
  addBall(b, 29, 29.2)
}

const yTops = (b: Builder) =>
  team(b, GREEN, [
    ['', 75.5, 12],
    ['', 75.5, 45],
  ])

function yDrill(name: string, b: Builder, description: string): Drill {
  return full(name, b, { area: 'drill', category: 'passing', players: null, fieldSize: 'Mittelfeld bis Strafraum', description })
}

export function yPassMini12(name: string): Drill {
  const b = builder(FULL)
  yBase(b)
  player(b, GREEN, '', [49, 31])
  yTops(b)
  // for the variant on the left
  addBall(b, 47.8, 28.8)
  numbered(b, 'pass', [[28.8, 30.4], [48, 30.8]], 1)
  numbered(b, 'pass', [[48.4, 31.8], [40.6, 32.8]], 2)
  run(b, [[28.6, 31], [39.4, 32.8]], 'dashed')
  numbered(b, 'pass', [[40.8, 33.4], [74.6, 44.6]], 3)
  numbered(b, 'dribble', [[75, 46], [21, 41.6]], 4)
  numbered(b, 'shot', [[20.4, 41.4], [15.8, 41]], 5)
  numbered(b, 'pass', [[48.4, 30], [40.6, 25.6]], 2, SKY_LINE)
  numbered(b, 'pass', [[40.8, 25], [74.6, 12.6]], 3, SKY_LINE)
  numbered(b, 'dribble', [[75, 11.2], [21, 16.6]], 4, SKY_LINE)
  numbered(b, 'shot', [[20.4, 16.8], [15.8, 17]], 5, SKY_LINE)
  text(b, 'Variante links', [58, 8])
  text(b, 'Variante rechts', [58, 58])
  return yDrill(
    name,
    b,
    'Y-Passform auf zwei Minitore, Variante 1 (rechts) und 2 (links, blau): Pass vom Start in die Mitte, der Mittelspieler legt für den nachstartenden Passgeber ab.\n' +
      'Der spielt diagonal auf einen der beiden vorderen Spieler, der dribbelt mit Tempo nach hinten und schließt aufs Minitor ab.\n' +
      'Rotation: jeder geht auf die Position, die er angespielt hat; der Schütze holt den Ball und stellt sich am Start an.',
  )
}

export function yPassMini3(name: string): Drill {
  const b = builder(FULL)
  yBase(b)
  player(b, GREEN, '10', [56.5, 31.5])
  yTops(b)
  // for the left side
  addBall(b, 40.4, 31.4)
  player(b, GREEN, '', [45, 9.6])
  player(b, GREY, '', [44.7, 50])
  numbered(b, 'pass', [[28.8, 30.6], [55.4, 31.3]], 1)
  numbered(b, 'pass', [[55.6, 32.4], [41, 33]], 2)
  run(b, [[28.6, 31.2], [40, 33.4]], 'dashed')
  numbered(b, 'pass', [[41.2, 33.8], [74.6, 44.6]], 3)
  numbered(b, 'dribble', [[75, 46], [21, 41.6]], 4)
  numbered(b, 'shot', [[20.4, 41.4], [15.8, 41]], 5)
  numbered(b, 'pass', [[41.2, 32.4], [74.6, 12.6]], 3, SKY_LINE)
  numbered(b, 'pass', [[74.6, 11.4], [46, 9.6]], 4, SKY_LINE)
  numbered(b, 'dribble', [[44, 8.8], [22, 8.4]], 5, SKY_LINE)
  numbered(b, 'shot', [[21.4, 9], [15.8, 16.2]], 6, SKY_LINE)
  return yDrill(
    name,
    b,
    'Y-Passform auf zwei Minitore, Variante 3: Der Zehner im Mittelkreis bekommt den ersten Pass und legt für den nachstartenden Passgeber ab.\n' +
      'Rechts: Diagonalpass auf den vorderen Spieler, Dribbling am Gegenspieler (grau) vorbei und Abschluss. Links (blau): über den vorderen Spieler auf den Außen, der außen herum dribbelt und abschließt.\n' +
      'Rotation: jeder rückt eine Position weiter, der Schütze stellt sich am Start an.',
  )
}

export function yPassMini5(name: string): Drill {
  const b = builder(FULL)
  yBase(b)
  player(b, GREEN, '', [49, 31])
  yTops(b)
  team(b, GREEN, [
    ['', 45, 9.6],
    ['', 44.7, 49.6],
  ])
  numbered(b, 'pass', [[28.8, 30.4], [48, 30.8]], 1)
  numbered(b, 'pass', [[49.6, 32], [45, 48.4]], 2)
  numbered(b, 'pass', [[45.8, 49.6], [74.6, 45.4]], 3)
  numbered(b, 'pass', [[75.2, 44], [75.2, 13.2]], 4)
  numbered(b, 'pass', [[74.6, 11.8], [46, 9.8]], 5)
  numbered(b, 'dribble', [[44, 10.2], [21, 16.2]], 6)
  numbered(b, 'shot', [[20.4, 16.4], [15.8, 17]], 7)
  return yDrill(
    name,
    b,
    'Y-Passform auf zwei Minitore, Variante 5: vom Start in die Mitte, weiter nach rechts außen und steil auf den rechten vorderen Spieler.\n' +
      'Der verlagert quer auf die linke Seite, Pass nach außen, Dribbling mit Tempo zum Minitor und Abschluss. Danach dieselbe Runde spiegelverkehrt (Abschluss rechts).\n' +
      'Rotation: jeder läuft seinem Pass nach.',
  )
}

export function yPassGoal6(name: string): Drill {
  const b = builder(FULL)
  yBase(b, false)
  addGoal(b, 'goal', 11, 29.5, 0)
  keeper(b, [12.4, 29.5])
  player(b, GREEN, '10', [54, 26.5])
  yTops(b)
  // for the variant with the striker
  addBall(b, 43.2, 12.2)
  team(b, GREEN, [
    ['', 45, 9.6],
    ['', 44.7, 49.6],
  ])
  player(b, GREY, 'ST', [21.4, 34.8])
  numbered(b, 'pass', [[28.8, 31], [44, 48.4]], 1)
  numbered(b, 'pass', [[45.8, 49.6], [74.6, 45.4]], 2)
  numbered(b, 'pass', [[74.6, 44.2], [55, 27.4]], 3)
  numbered(b, 'pass', [[55, 25.6], [74.4, 12.8]], 4)
  numbered(b, 'pass', [[74.6, 11.8], [46, 9.8]], 5)
  numbered(b, 'dribble', [[44, 10.2], [21, 16.2]], 6)
  numbered(b, 'shot', [[20.4, 16.4], [15.8, 17]], 7)
  numbered(b, 'pass', [[44.2, 10.8], [22.4, 34]], 6, SKY_LINE)
  numbered(b, 'shot', [[20.6, 34], [11.4, 30.4]], 7, SKY_LINE)
  note(b, 'Variante mit Stürmer', [24, 46])
  return yDrill(
    name,
    b,
    'Y-Passform, Variante 6 mit Torabschluss: vom Start nach rechts außen, steil auf den rechten vorderen Spieler, zurück auf den Zehner im Mittelkreis und von dort auf links vorne.\n' +
      'Pass auf den linken Außen, der mit Tempo zum Minitor dribbelt und abschließt. Variante mit Stürmer (blau): der Außen spielt den Stürmer an, Abschluss aufs Großtor gegen den Torwart.\n' +
      'Rotation: jeder läuft seinem Pass nach.',
  )
}

export function systemOutMidOut(name: string): Drill {
  const area = { length: 50, width: 39 }
  const b = builder(area)
  // White group; the blue group runs the same pattern turned by 180° around the middle.
  const turn = ([x, y]: Pt): Pt => [area.length - x, area.width - y]
  const stations: Pt[] = [
    [15.9, 20],
    [12.9, 12],
    [21.6, 18.1],
    [26, 7.2],
  ]
  const queue: Pt[] = [
    [10.4, 28.2],
    [8.6, 29.6],
  ]
  for (const [color, map] of [
    [WHITE, (p: Pt) => p],
    [BLUE, turn],
  ] as const) {
    addItem(b, 'cone', ...map([9.4, 26.6]), { color: RED, size: 0.9 })
    addItem(b, 'cone', ...map([10.8, 11.6]), { color: RED, size: 0.9 })
    for (const [x, y] of stations.filter((_, i) => i !== 1)) addItem(b, 'cone', ...map([x - 1.4, y + 0.4]), { color: GREEN, size: 0.7 })
    for (const p of [...queue, ...stations]) player(b, color, '', map(p))
  }
  addBall(b, 11.4, 27.2)
  addBall(b, ...turn([11.4, 27.2]))
  const actions: { type: 'pass' | 'run'; list: Pt[]; step: number }[] = [
    { type: 'pass', list: [[11.2, 27.4], [15.2, 20.8]], step: 1 },
    { type: 'pass', list: [[15.2, 19.4], [13.4, 12.8]], step: 2 },
    { type: 'pass', list: [[13.8, 12.4], [20.8, 17.4]], step: 3 },
    { type: 'pass', list: [[20.6, 18.6], [17.2, 19.8]], step: 4 },
    { type: 'run', list: [[13.4, 11.2], [25.2, 7.6]], step: 5 },
    { type: 'pass', list: [[16.8, 19], [25.4, 8.4]], step: 6 },
    { type: 'pass', list: [[26.4, 8.2], [24.6, 30.8]], step: 7 },
    { type: 'pass', list: [[23.2, 31.4], [11.4, 28.6]], step: 8 },
  ]
  for (const { type, list, step } of actions) {
    numbered(b, type, list, step)
    numbered(b, type, list.map(turn), step, type === 'pass' ? SKY_LINE : BLUE)
  }
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 12,
    pitch: GRASS,
    description:
      'Systemübung Kombination Außen – Mitte – Außen: Zwei Gruppen (Weiß und Blau) spielen dasselbe Muster gleichzeitig und gegengleich.\n' +
      '1 Start auf die Mitte, 2 nach außen, 3 in die Mitte, 4 klatschen lassen auf den ersten Mitspieler, 5 der Außen startet nach vorne, 6 Steilpass in den Lauf, 7 Verlagerung auf die vordere Station der anderen Gruppe, 8 von dort zurück an den Start.\n' +
      'Jeder läuft seinem Pass nach. Coaching: Körperstellung offen, Pass in den richtigen Fuß, Timing des Laufs vor Pass 6.',
  })
}
