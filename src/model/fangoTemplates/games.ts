import {
  BLACK,
  BLUE,
  FULL,
  GREEN,
  GREY,
  mark,
  pass,
  player,
  poly,
  type Pt,
  rect,
  RED,
  run,
  team,
  text,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addBall, addGoal, addItem, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  dribble, areaDrill, coach, full, GRASS, keeper, note, numbered, shot, withScenes } from './helpers'

// Game forms and transition games (split from the training forms)

const ZONE_GREEN = '#86efac'

export function sixfoldFinish(name: string): Drill {
  const area = { length: 36, width: 38 }
  const b = builder(area)
  rect(b, 3, 6, 33, 33, { dashed: true })
  for (const x of [3, 33]) for (const y of [6, 33]) addItem(b, 'cone', x, y, { color: RED, size: 0.8 })
  mark(b, [[18, 6], [18, 33]], 'dashed', GREY)
  addGoal(b, 'goal', 3, 19.5, 0)
  addGoal(b, 'goal', 33, 19.5, 180)
  const servers: Pt[] = [
    [1.4, 11],
    [1.4, 28.4],
    [34.6, 11.2],
    [34.6, 28.6],
    [11.6, 3.6],
    [25.8, 3.6],
    [12.6, 35],
    [25.7, 35],
  ]
  for (const [x, y] of servers) {
    player(b, WHITE, '', [x, y])
    addBall(b, x + (x < 18 ? 0.9 : -0.9), y + (y < 19.5 ? 1.1 : -1.1))
  }
  team(b, RED, [
    ['', 16.6, 1.4],
    ['', 18.6, 1.4],
    ['', 20.6, 1.4],
  ])
  player(b, RED, '', [14.6, 14.6])
  numbered(b, 'run', [[20.6, 2.6], [19.8, 12]], 8, RED)
  numbered(b, 'pass', [[2.4, 11.4], [13.8, 14.4]], 1)
  numbered(b, 'dribble', [[15, 15.6], [11.6, 18.2]], 2)
  numbered(b, 'shot', [[11, 18.2], [3.4, 17]], 3)
  numbered(b, 'run', [[12.2, 18.8], [26.8, 17.4]], 3, RED)
  numbered(b, 'pass', [[33.8, 12.8], [27.6, 16.4]], 4)
  numbered(b, 'dribble', [[26.8, 16.8], [16.6, 22]], 5)
  numbered(b, 'shot', [[15.8, 22.2], [3.4, 21.6]], 6)
  numbered(b, 'run', [[17, 22.6], [25, 26.4]], 6, RED)
  numbered(b, 'pass', [[33.8, 27.8], [25.8, 26.2]], 7)
  numbered(b, 'shot', [[25.8, 25.4], [32.6, 21.6]], 8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'shooting',
    players: 12,
    pitch: GRASS,
    fieldSize: '30 × 27 m mit zwei Toren',
    description:
      '6-fach-Abschluss: Zwei Tore stehen sich gegenüber, rundherum warten acht Anspieler mit Bällen. Ein Spieler (Rot) startet aus der Gruppe ins Feld.\n' +
      'Er bekommt nacheinander Bälle von den Anspielern, nimmt sie mit und schließt ab – dreimal auf jedes Tor, abwechselnd. Dann kommt der Nächste.\n' +
      'Coaching: erster Kontakt Richtung Tor, schnell drehen, platziert abschließen. Varianten: nur direkt, mit Torhütern, mit einem Verteidiger.',
  })
}

export function rondoSevenOutThreeIn(name: string): Drill {
  const area = { length: 44, width: 32 }
  const b = builder(area)
  const outer: Pt[] = [
    [12, 6.5],
    [32.3, 6.9],
    [41.3, 16.6],
    [36.3, 24.8],
    [22.1, 29],
    [9.1, 25],
    [3.8, 16.5],
  ]
  poly(b, outer, { color: GREEN, dashed: true })
  for (const p of outer.slice(0, 2)) player(b, RED, '', p)
  for (const p of outer.slice(2)) player(b, GREEN, '', p)
  team(b, GREEN, [
    ['', 22.3, 12.9],
    ['', 15.9, 17.5],
    ['', 29, 17.8],
  ])
  team(b, BLACK, [
    ['', 16.5, 3.1],
    ['', 29.6, 3.5],
    ['', 6, 8.8],
    ['', 22, 9.8],
    ['', 10, 15.6],
    ['', 36.9, 16],
    ['', 22.3, 20],
    ['', 16.3, 24],
    ['', 29, 24.4],
  ])
  addBall(b, 22.1, 27.6)
  pass(b, [22.4, 27.8], [28.5, 19], 'solid', 1)
  pass(b, [29.8, 19], [35.4, 23.8], 'solid', 2)
  pass(b, [36, 23.6], [32.6, 8.1], 'solid', 3)
  pass(b, [31.3, 7.6], [23.4, 12.4], 'solid', 4)
  pass(b, [21.2, 12.6], [13.1, 7.1], 'solid', 5)
  pass(b, [12.4, 7.7], [15.6, 16.3], 'solid', 6)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 19,
    pitch: GRASS,
    fieldSize: 'ca. 40 × 25 m',
    description:
      'Rondo „7 außen, 3 innen“: Sieben Spieler stehen außen (zwei davon in Rot als Anspieler), drei Mitspieler bewegen sich innen zwischen den neun Gegenspielern (Schwarz).\n' +
      'Spielprinzip: außen – innen – außen. Der Ball soll möglichst oft durch die Mitte auf einen Innenspieler und wieder nach außen auf die andere Seite.\n' +
      'Coaching: Innenspieler offen stehen und sich zwischen den Linien anbieten, außen schnell verlagern, wenn innen zu ist. Ballgewinn Schwarz: Aufgaben tauschen.',
  })
}

export function sixVsSixThreeGoals(name: string): Drill {
  const area = { length: 45, width: 35 }
  const b = builder(area)
  for (const y of [7, 17.5, 28]) addGoal(b, 'minigoal', 0, y, 0, 1.3)
  mark(b, [[area.length - 5, 0], [area.length - 5, area.width]], 'dashed', YELLOW)
  team(b, RED, [
    ['', 8, 10],
    ['', 8, 25],
    ['', 18, 6],
    ['', 18, 17.5],
    ['', 18, 29],
    ['', 28, 17.5],
  ])
  team(b, WHITE, [
    ['', 14, 12],
    ['', 14, 23],
    ['', 25, 9],
    ['', 25, 26],
    ['', 34, 14],
    ['', 34, 22],
  ])
  addBall(b, 34, 15)
  text(b, 'Endzone', [42.5, 17.5], 0.45, 90)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 12,
    pitch: GRASS,
    description:
      '6 gegen 6 auf 3 Kleintore: Rot verteidigt die drei Kleintore, Weiß greift sie an und soll die Seite wechseln, wo es frei ist.\n' +
      'Rot punktet nach Ballgewinn, indem ein Spieler mit Ball in die Endzone (gelbe Linie) dribbelt. Nach 4 Minuten Aufgaben tauschen.',
  })
}

export function sevenVsSevenStepUp(name: string): Drill {
  const area = { length: 60, width: 44 }
  const b = builder(area)
  addGoal(b, 'goal', 0, 22, 0, 0.8)
  addGoal(b, 'goal', area.length, 22, 180, 0.8)
  rect(b, 25, 0, 35, 44, { color: BLUE, fillColor: BLUE, fillOpacity: 0.25, label: 'Mittelzone' })
  keeper(b, [1.5, 22])
  keeper(b, [58.5, 22], GREEN)
  team(b, RED, [
    ['', 10, 12],
    ['', 10, 32],
    ['', 20, 6],
    ['', 20, 22],
    ['', 20, 38],
    ['', 38, 16],
    ['', 40, 28],
  ])
  team(b, YELLOW, [
    ['', 50, 12],
    ['', 50, 32],
    ['', 42, 6],
    ['', 30, 22],
    ['', 42, 38],
    ['', 26, 12],
    ['', 24, 34],
  ], 180)
  addBall(b, 20, 23.5)
  run(b, [[10, 12], [28, 16]], 'dashed', RED)
  run(b, [[10, 32], [28, 28]], 'dashed', RED)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 16,
    pitch: GRASS,
    description:
      'Spielform 7 gegen 7 mit Aufrücken: Ein Tor zählt nur, wenn alle Feldspieler der angreifenden Mannschaft mindestens in der Mittelzone stehen.\n' +
      'Das Tor zählt doppelt, wenn die verteidigende Mannschaft nicht alle Spieler hinter der Mittelzone hat. So lernen alle, gemeinsam aufzurücken und zurückzuarbeiten.',
  })
}

export function counterAttack(name: string): Drill {
  const area = { length: 56, width: 25 }
  const b = builder(area)
  mark(b, [[0, 0], [area.length, 0]], 'dashed')
  mark(b, [[0, area.width], [area.length, area.width]], 'dashed')
  rect(b, 17, 0, 37, area.width, { color: WHITE, fillColor: ZONE_GREEN, fillOpacity: 0.25, dashed: true, pattern: 'dashed' })
  addGoal(b, 'goal', 0, 11, 0)
  addGoal(b, 'goal', area.length, 11, 180)
  team(b, BLUE, [
    ['', 23, 3.5],
    ['', 35, 9.5],
    ['', 20, 18],
    ['', 34.5, 19],
  ])
  team(b, RED, [
    ['', 28.5, 7],
    ['', 35.5, 12.5],
    ['', 30.5, 14.5],
    ['', 26, 20],
  ])
  team(b, YELLOW, [
    ['', 29, 3],
    ['', 20.5, 14],
  ])
  keeper(b, [2.5, 11], GREEN)
  keeper(b, [53.5, 11], GREEN)
  team(b, RED, [
    ['', 7.5, 10.5],
    ['', 44, 7],
  ])
  team(b, BLUE, [
    ['', 10.5, 9.5],
    ['', 47, 9.5],
  ])
  addBall(b, 31.5, 7.2)
  pass(b, [31.5, 7.2], [43, 7], 'solid', 1)
  dribble(b, [[44, 8], [44, 15]], 2)
  run(b, [[35.5, 12.5], [45, 22]], 'dashed', WHITE, 2)
  shot(b, [44.5, 15], [54, 11], 3)
  note(b, 'Ballgewinn → sofort Konter!', [27, -2.5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 16,
    pitch: GRASS,
    outline: false,
    description:
      'Konter nach Ballgewinn: In der Mitte 4 gegen 4 + 2 neutrale (Gelb) auf Ballbesitz. Vor jedem Tor wartet ein Stürmer jedes Teams mit einem Gegenspieler, dazu ein Torwart.\n' +
      'Nach Ballgewinn sofort steil auf den eigenen Stürmer, ein Spieler aus der Mitte sprintet nach (2 gegen 1) und es wird schnell abgeschlossen. Danach neuer Ball in die Mitte.',
  })
}

const KEEPER_PINK = '#ff2bd6'

/** Positions of one scene of the transition game below (the players keep their order). */
interface DeepPassScene {
  caption: string
  a: Pt[]
  b: Pt[]
  iv: Pt[]
  switchers: Pt[]
  ball: Pt
  actions: (b: Builder) => void
}

/** The ten field players of A and B in the 7 v 7 zone at kick-off (A attacks goal 2 at the bottom). */
const DP_A: Pt[] = [[48, 20], [48, 48], [44, 34], [41, 10], [41, 58], [37, 26], [37, 42]]
const DP_B: Pt[] = [[33, 17], [33, 30], [33, 40], [33, 52], [40, 21], [40, 47], [45, 30]]

const DEEP_PASS_SCENES: DeepPassScene[] = [
  {
    caption: '1 · A gegen B: von Tor 1 auf Tor 2',
    a: DP_A,
    b: DP_B,
    iv: [[78, 26], [78, 42]],
    switchers: [[66, 14], [64, 54], [70, 34]],
    ball: [50, 34],
    actions: (b) => {
      numbered(b, 'pass', [[50, 33], [47.5, 21.5]], 1)
      numbered(b, 'pass', [[47, 19], [41.5, 11.5]], 2)
      numbered(b, 'dribble', [[40.5, 11], [36, 18]], 3)
      numbered(b, 'shot', [[35.5, 19], [30.5, 32]], 4)
      run(b, [[44, 34], [36, 34]], 'dashed', WHITE)
    },
  },
  {
    caption: '2 · Ballgewinn B – tiefer Pass auf die Umschaltspieler, Abschluss auf Tor 3',
    a: [[44, 20], [46, 46], [40, 32], [38, 14], [40, 56], [35, 24], [36, 40]],
    b: [[37, 19], [33, 30], [33, 40], [35, 50], [42, 25], [43, 47], [47, 33]],
    iv: [[80, 28], [79, 41]],
    switchers: [[68, 18], [66, 50], [72, 34]],
    ball: [37.5, 20.5],
    actions: (b) => {
      numbered(b, 'pass', [[38, 21], [67, 18.5]], 1)
      numbered(b, 'dribble', [[68.5, 19], [84, 26]], 2)
      numbered(b, 'pass', [[84.5, 27], [88, 40]], 3)
      numbered(b, 'shot', [[89, 40], [103.5, 35]], 4)
      run(b, [[72, 35], [88, 40]], 'dashed', WHITE)
      run(b, [[66, 49], [86, 46]], 'dashed', WHITE)
      note(b, 'Ballgewinn → tiefer Pass!', [30, 8])
    },
  },
  {
    caption: '3 · Ballgewinn IV von A – Tempodurchbruch („Linie brechen“)',
    a: [[44, 20], [48, 46], [47, 30], [42, 12], [42, 56], [38, 26], [38, 42]],
    b: [[34, 18], [34, 30], [34, 40], [34, 52], [41, 22], [41, 46], [45, 36]],
    iv: [[81, 31], [76, 44]],
    switchers: [[78, 22], [70, 52], [82, 36]],
    ball: [80.5, 32.5],
    actions: (b) => {
      numbered(b, 'dribble', [[80, 32], [66, 32]], 1)
      numbered(b, 'pass', [[65, 32], [48.5, 30.5]], 2)
      numbered(b, 'dribble', [[46.5, 29.5], [40, 30]], 3)
      numbered(b, 'shot', [[39, 30], [30.5, 34]], 4)
      run(b, [[76, 44], [58, 42]], 'dashed', WHITE)
      note(b, 'Linie brechen!', [62, 22])
    },
  },
]

/** Transition game 7 v 7 on three goals (winning the ball, deep pass, breaking the line) as three scenes. */
export function transitionSevenVsSeven(name: string): Drill {
  const scenes = DEEP_PASS_SCENES.map((scene) => {
    const b = builder(FULL)
    rect(b, 30, 0.5, 52.5, 67.5, { color: RED, fillColor: ZONE_GREEN, fillOpacity: 0.15, dashed: true, pattern: 'dashed' })
    mark(b, [[52.5, 0], [52.5, 68]], 'dashed', RED)
    mark(b, [[30, 0], [30, 68]], 'dashed', RED)
    addGoal(b, 'goal', 105, 34, 180)
    addGoal(b, 'goal', 52.5, 34, 180)
    addGoal(b, 'goal', 30, 34, 0)
    text(b, 'Tor 3', [101, 45], 1.3)
    text(b, 'Tor 1', [55, 45], 1.3)
    text(b, 'Tor 2', [27, 45], 1.3)
    note(b, '7 gegen 7 (8 gegen 8)', [26.5, 58])
    note(b, '3 gegen 2 (4 gegen 3)', [95, 10])
    keeper(b, [103, 34], KEEPER_PINK)
    keeper(b, [50.8, 34], KEEPER_PINK)
    keeper(b, [31.7, 34], KEEPER_PINK)
    for (const p of scene.a) player(b, RED, '', p)
    for (const p of scene.b) player(b, BLACK, '', p)
    for (const p of scene.iv) player(b, RED, 'IV', p)
    for (const p of scene.switchers) player(b, YELLOW, 'U', p)
    coach(b, [56, 64])
    addBall(b, ...scene.ball)
    scene.actions(b)
    return { b, caption: scene.caption }
  })
  const drill = full(name, scenes[0].b, {
    area: 'drill',
    category: 'game',
    players: 23,
    description:
      'Umschaltspiel 7 gegen 7 auf 3 gegen 2, „Umschaltspiel Defensive → Offensive“: 7 gegen 7 zwischen den roten Linien, vorne 3 gegen 2 (4 gegen 3). Rot = A, Schwarz = B, Gelb = Umschaltspieler von B (U), Pink = Torhüter.\n' +
      'Phase 1: A spielt gegen B von Tor 1 auf Tor 2. Phase 2: Bei Ballgewinn B, Toraus oder Tor sofort über die Umschaltspieler auf Tor 3 (tiefer Pass); bei Torerfolg der Umschaltspieler Neustart von Tor 1. Phase 3: Ballgewinn eines Innenverteidigers von A gegen die Umschaltspieler – Tempodurchbruch („Linie brechen“).\n' +
      'Varianten: 2 Innenverteidiger und Sechser gegen LF, ST, RF – ein offensiver Mittelfeldspieler rückt nach zum 3 gegen 2 (4 gegen 3). Trainer 2 mit schneller Fortsetzung nach Toraus oder Tor.',
  })
  return withScenes(drill, scenes)
}
