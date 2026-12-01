import { PITCH } from '../../field/dimensions'
import {
  BLACK,
  BLUE,
  cone,
  FULL,
  GREEN,
  GREY,
  HALF,
  link,
  mark,
  ORANGE,
  PA_NEAR,
  pass,
  player,
  type Pt,
  pts,
  rect,
  RED,
  run,
  team,
  text,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addBall, addGoal, addItem, addLine, builder, type Builder } from '../fieldTemplates'
import type { Drill, Zone } from '../types'
import {
  areaDrill,
  coach,
  dribble,
  flight,
  full,
  GRASS,
  half,
  keeper,
  marker,
  MID_Y,
  note,
  shot,
  SKY_LINE,
  W,
} from './helpers'

// Training forms

export function tenVsFour(name: string): Drill {
  const area = { length: 40, width: 30 }
  const b = builder(area)
  rect(b, 15, 0, 25, 30, { color: SKY_LINE, fillColor: SKY_LINE, fillOpacity: 0.3, dashed: true })
  team(b, WHITE, [
    ['', 2, 5],
    ['', 3, 15],
    ['', 2, 25],
    ['', 9, 9],
    ['', 9, 21],
  ])
  team(b, RED, [
    ['', 38, 5],
    ['', 37, 15],
    ['', 38, 25],
    ['', 31, 9],
    ['', 31, 21],
  ])
  team(b, BLUE, [
    ['', 18, 9],
    ['', 18, 21],
    ['', 22, 13],
    ['', 22, 17],
  ])
  addBall(b, 3, 15)
  pass(b, [3, 15], [8.5, 9.5], 'solid', 1)
  pass(b, [9, 9], [30.5, 20.5], 'solid', 2)
  run(b, [[9, 21], [19, 24]], 'dashed')
  note(b, 'Durchbruch durchs Zentrum', [20, -2])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 14,
    pitch: GRASS,
    description:
      'Aus dem Ballbesitz angreifen – 10 gegen 4: Weiß und Rot (je 5) spielen sich den Ball durch das blaue Zentrum zu, die 4 Verteidiger in der Mitte versuchen ihn abzufangen.\n' +
      'Schneller Übergang! Ein Spieler darf nach dem Pass durchs Zentrum mitlaufen. Nach Ballgewinn spielen die Verteidiger schnell auf eine Seite, die verliert, geht in die Mitte.',
  })
}


export function parcours4x4(name: string): Drill {
  const area = { length: 50, width: 34 }
  const b = builder(area)
  addOutlineCones(b, area)
  for (let i = 0; i < 6; i++) cone(b, [8 + i * 3, i % 2 ? 4 : 7])
  for (let i = 0; i < 5; i++) addItem(b, 'pole', 44, 6 + i * 4, { size: b.k })
  for (let i = 0; i < 4; i++) addItem(b, 'hurdle', 18 + i * 4, 30, { size: b.k, rotation: 90 })
  addItem(b, 'ladder', 6, 20, { size: b.k, rotation: 90 })
  for (const [label, p] of [
    ['1', [8, 1.5]],
    ['2', [44, 1.5]],
    ['3', [32, 30]],
    ['4', [6, 12]],
  ] as const)
    marker(b, label, [p[0], p[1]], RED)
  run(b, [[25, 5], [41, 5]], 'dashed')
  run(b, [[46, 25], [40, 30]], 'dashed')
  run(b, [[14, 30], [6, 27]], 'dashed')
  run(b, [[6, 13], [6, 8]], 'dashed')
  team(b, YELLOW, [
    ['', 5, 5],
    ['', 44, 28],
    ['', 30, 31.5],
    ['', 6, 24],
  ])
  note(b, '4 × 4 Minuten Parcours, 3 Minuten Pause', [25, 17])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'warmup',
    players: 4,
    pitch: GRASS,
    description:
      '4×4-Parcours mit vier Stationen: (1) Slalom um die Hütchen, (2) Slalom durch die Stangen, (3) Hürdensprünge, (4) Koordinationsleiter. Dazwischen im Tempo laufen.\n' +
      '4 Minuten im Parcours (ca. 90–95 % der maximalen Herzfrequenz), 3 Minuten aktive Pause, 4 Durchgänge.',
  })
}

function addOutlineCones(b: Builder, area: { length: number; width: number }): void {
  for (const [x, y] of [
    [0, 0],
    [area.length, 0],
    [0, area.width],
    [area.length, area.width],
  ])
    cone(b, [x, y])
}

export function tabata(name: string): Drill {
  const area = { length: 40, width: 28 }
  const b = builder(area)
  marker(b, '1', [4, 3])
  team(b, YELLOW, [
    ['', 6, 7],
    ['', 9, 7],
    ['', 12, 7],
  ])
  marker(b, '2', [24, 3])
  cone(b, [26, 6])
  cone(b, [36, 6])
  run(b, [[27, 7.5], [35, 7.5]], 'solid', RED)
  run(b, [[35, 9], [27, 9]], 'solid', RED)
  team(b, BLUE, [
    ['', 26, 10.5],
    ['', 26, 13],
  ])
  marker(b, '3', [4, 16])
  addItem(b, 'ladder', 10, 22, { size: b.k })
  team(b, YELLOW, [['', 3, 22]])
  marker(b, '4', [24, 16])
  addItem(b, 'hurdle', 28, 22, { size: b.k, rotation: 90 })
  addItem(b, 'hurdle', 32, 22, { size: b.k, rotation: 90 })
  team(b, YELLOW, [['', 24, 22]])
  note(b, 'Burpees / Hochstrecksprung', [9, 11])
  note(b, 'Sprint 10 m hin und zurück', [31, 13.5])
  note(b, 'Koordinationsleiter', [10, 26])
  note(b, 'Hürden: beidbeinig', [30, 26])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'warmup',
    players: 7,
    pitch: GRASS,
    description:
      'Tabata-Stationen: An jeder Station 8 × 20 Sekunden Belastung, 10 Sekunden Pause (4 Minuten), dann Wechsel.\n' +
      '(1) Burpees mit Hochstrecksprung, (2) Sprint 10 m hin und zurück, (3) Koordinationsleiter, (4) beidbeinige Sprünge über die Hürden.',
  })
}

export function murderball(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, MID_Y, 0)
  addGoal(b, 'goal', PITCH.length, MID_Y, 180)
  team(b, GREEN, [
    ['LV', 18, 10],
    ['IV', 15, 26],
    ['IV', 15, 42],
    ['RV', 18, 58],
    ['6', 28, 34],
    ['8', 38, 24],
    ['8', 38, 44],
    ['LA', 50, 8],
    ['ST', 54, 34],
    ['RA', 50, 60],
  ])
  keeper(b, [2, MID_Y])
  team(b, BLUE, [
    ['', 87, 10],
    ['', 90, 26],
    ['', 90, 42],
    ['', 87, 58],
    ['', 77, 28],
    ['', 77, 40],
    ['', 64, 10],
    ['', 66, 34],
    ['', 64, 58],
    ['', 58, 30],
  ], 180)
  keeper(b, [103, MID_Y])
  coach(b, [HALF, -2.5])
  coach(b, [HALF, W + 2.5])
  addBall(b, HALF + 1.5, -2.5)
  addBall(b, HALF + 1.5, W + 2.5)
  note(b, 'Vollgas! Ball aus → Trainer bringt sofort einen neuen Ball', [HALF, 18])
  return full(name, b, {
    area: 'drill',
    category: 'game',
    players: 22,
    description:
      '„Mörderball“: 4-3-3 gegen 4-2-3-1 auf dem Großfeld, 4–6 × 5 Minuten oder 1 × 20 Minuten. Von 5 gegen 5 bis 11 gegen 11 möglich.\n' +
      'Vollgas, keine Unterbrechung, kein Foul, kein Elfer: Geht der Ball aus, bringt der Trainer sofort einen neuen. Jeder bleibt in seiner Position, Vollsprint in den Angriff, sofort Gegenpressing.',
  })
}

export function hexagon(name: string): Drill {
  const area = { length: 30, width: 30 }
  const b = builder(area)
  const corners: Pt[] = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i
    return [15 + 11 * Math.cos(a), 15 + 11 * Math.sin(a)]
  })
  for (const p of corners) cone(b, p)
  for (const [i, [x, y]] of corners.entries()) player(b, i % 2 ? RED : YELLOW, '', [x + (x - 15) * 0.15, y + (y - 15) * 0.15])
  player(b, BLUE, '', [15, 15])
  addBall(b, 28, 15)
  for (let i = 0; i < 3; i++) {
    const from = corners[i * 2]
    pass(b, from, [15, 15], 'solid', i * 2 + 1)
    pass(b, [15, 15], corners[i * 2 + 1], 'solid', i * 2 + 2)
  }
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 13,
    pitch: GRASS,
    description:
      'Hexagon-Passform: Sechs Hütchen im Sechseck (11 m vom Mittelpunkt), an jedem Hütchen ein Spieler, in der Mitte ein Wandspieler.\n' +
      'Ablauf: Pass in die Mitte, Wandspieler prallen lassen auf das nächste Hütchen, dem Pass nachlaufen. Varianten: direkt, mit Aufdrehen, gegen einen Gegenspieler (5 gegen 3 / 3 gegen 2).',
  })
}

export function transitionRondo4v1(name: string): Drill {
  const area = { length: 24, width: 24 }
  const b = builder(area)
  mark(b, [[12, 0], [12, 24]], 'dashed')
  mark(b, [[0, 12], [24, 12]], 'dashed')
  const fields: [string, number, number][] = [
    [GREEN, 0, 0],
    [RED, 12, 0],
    [WHITE, 0, 12],
    [BLUE, 12, 12],
  ]
  for (const [color, x0, y0] of fields) {
    team(b, color, [
      ['', x0 + 1.5, y0 + 1.5],
      ['', x0 + 10.5, y0 + 1.5],
      ['', x0 + 1.5, y0 + 10.5],
      ['', x0 + 10.5, y0 + 10.5],
    ])
  }
  player(b, BLACK, '', [6, 6])
  player(b, BLACK, '', [18, 18])
  addBall(b, 2.5, 1.5)
  pass(b, [1.5, 1.5], [10, 1.5], 'solid', 1)
  pass(b, [10.5, 2], [10.5, 10], 'solid', 2)
  pass(b, [10, 10.5], [2, 10.5], 'solid', 3)
  pass(b, [2, 10], [9.5, 2.5], 'solid', 4)
  run(b, [[6, 6], [17, 6]], 'dashed', BLACK)
  note(b, '4 Pässe, dann Übergang ins nächste Feld', [12, -1.5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 18,
    pitch: GRASS,
    description:
      'Übergangsrondo 4 gegen 1 (oder 4 gegen 2) auf vier Feldern: In jedem Feld spielen vier Spieler gegen einen Verteidiger.\n' +
      'Nach 4 Pässen wechselt der Verteidiger ins nächste Feld (Übergang). Bei Ballgewinn tauscht er mit dem Spieler, der den Ball verloren hat. 16 Minuten, alle 2 Minuten Wechsel.',
  })
}

export function eightPlusTwo(name: string): Drill {
  const area = { length: 40, width: 30 }
  const b = builder(area)
  mark(b, [[20, 0], [20, 30]], 'dashed')
  mark(b, [[0, 15], [40, 15]], 'dashed')
  team(b, BLUE, [
    ['', 3, 3],
    ['', 15, 5],
    ['', 8, 12],
    ['', 25, 3],
    ['', 36, 10],
    ['', 5, 25],
    ['', 30, 20],
    ['', 36, 27],
  ])
  team(b, RED, [
    ['', 7, 6],
    ['', 13, 10],
    ['', 26, 8],
    ['', 32, 5],
    ['', 10, 20],
    ['', 15, 26],
    ['', 27, 24],
    ['', 33, 18],
  ])
  team(b, BLACK, [
    ['', 20, 9],
    ['', 20, 22],
  ])
  addBall(b, 4, 3.5)
  pass(b, [3, 3], [14.5, 5], 'solid', 1)
  pass(b, [15, 5], [19.5, 8.5], 'solid', 2)
  pass(b, [20, 9], [24.5, 3.5], 'solid', 3)
  note(b, 'maximal 4 gegen 4 in einem Feld', [20, -1.5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 18,
    pitch: GRASS,
    description:
      'Übergangsform 8 + 2 gegen 8 auf vier Feldern: Blau mit den zwei schwarzen Jokern hält den Ball gegen Rot.\n' +
      'Nach 4 Pässen in einem Feld muss der Ball ins nächste Feld (Übergang). In einem Feld höchstens 4 gegen 4. 16 Minuten, alle 2 Minuten Wechsel.',
  })
}

export function positionalFormats(name: string): Drill {
  const area = { length: 86, width: 34 }
  const b = builder(area)
  const fields: { x0: number; l: number; w: number; label: string; a: Pt[]; c: Pt[]; n: Pt[] }[] = [
    {
      x0: 1,
      l: 17,
      w: 13,
      label: '4:4 + 3 · 17 × 13 m',
      a: [[3, 3], [16, 3], [3, 10], [16, 10]],
      c: [[7, 5], [12, 5], [7, 8], [12, 8]],
      n: [[1, 6.5], [18, 6.5], [9.5, 6.5]],
    },
    {
      x0: 22,
      l: 25,
      w: 20,
      label: '5:5 + 1 · 25 × 20 m',
      a: [[25, 3], [44, 3], [25, 17], [44, 17], [34.5, 6]],
      c: [[29, 7], [40, 7], [29, 13], [40, 13], [34.5, 14]],
      n: [[34.5, 10]],
    },
    {
      x0: 50,
      l: 35,
      w: 30,
      label: '8:8 + 3 · 35 × 30 m',
      a: [[53, 3], [66, 3], [80, 3], [53, 15], [80, 15], [53, 27], [66, 27], [80, 27]],
      c: [[58, 8], [66, 8], [75, 8], [58, 15], [75, 15], [58, 22], [66, 22], [75, 22]],
      n: [[50, 15], [85, 15], [67.5, 15]],
    },
  ]
  for (const f of fields) {
    rect(b, f.x0, 0, f.x0 + f.l, f.w, { dashed: true })
    note(b, f.label, [f.x0 + f.l / 2, f.w + 2])
    team(b, BLUE, f.a.map(([x, y]) => ['', x, y]))
    team(b, WHITE, f.c.map(([x, y]) => ['', x, y]))
    team(b, YELLOW, f.n.map(([x, y]) => ['', x, y]))
  }
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: null,
    fieldSize: '17 × 13, 25 × 20 und 35 × 30 m',
    outline: false,
    pitch: GRASS,
    description:
      'Positionsspiel-Formate nebeneinander: 4 gegen 4 + 3 Neutrale (17 × 13 m), 5 gegen 5 + 1 (25 × 20 m) und 8 gegen 8 + 3 (35 × 30 m).\n' +
      'Die Neutralen (gelb) spielen immer mit der ballbesitzenden Mannschaft. Ziel: Ball halten, Dreiecke bilden, den freien Mann finden.',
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

export function intervalRuns(name: string): Drill {
  const area = { length: 90, width: 24 }
  const b = builder(area)
  for (const x of [0, 30, 60, 90]) for (const y of [2, 12, 22]) cone(b, [x, y])
  team(b, BLUE, [
    ['', -2, 4],
    ['', -2, 7],
  ])
  team(b, YELLOW, [
    ['', -2, 14],
    ['', -2, 17],
  ])
  team(b, RED, [
    ['', -2, 24],
    ['', -2, 21],
  ])
  run(b, [[1, 5.5], [29, 5.5]], 'solid', BLUE)
  run(b, [[1, 15.5], [59, 15.5]], 'solid', YELLOW)
  run(b, [[1, 20], [89, 20]], 'solid', RED)
  run(b, [[89, 23], [1, 23]], 'dashed', GREY)
  text(b, '30 m', [15, 9], 0.5)
  text(b, '60 m', [45, 13], 0.5)
  text(b, '90 m', [75, 18], 0.5)
  note(b, '70–85 % · zurück traben = Pause', [45, -2])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: null,
    players: 6,
    pitch: GRASS,
    description:
      'Intervallläufe auf drei Bahnen mit Hütchen alle 30 m: Läufe über 30, 60 und 90 m mit 70–85 % Tempo, zurück traben als aktive Pause.\n' +
      'Beispiel: 3 Serien zu je 6 Läufen, zwischen den Serien 3 Minuten Pause. Gut als Ausweichprogramm bei schlechtem Wetter.',
  })
}

export function passCircuit3(name: string): Drill {
  const area = { length: 30, width: 20 }
  const b = builder(area)
  const group = (dx: number, color: string): void => {
    const a: Pt = [dx + 2, 17]
    const c: Pt = [dx + 7, 3]
    const d: Pt = [dx + 12, 17]
    for (const p of [a, c, d]) cone(b, p)
    player(b, color, 'A', [a[0], a[1] + 1.5])
    player(b, color, 'B', [c[0], c[1] - 1.5])
    player(b, color, 'C', [d[0], d[1] + 1.5])
    pass(b, a, c, 'solid', 1)
    pass(b, c, d, 'solid', 2)
    pass(b, d, a, 'solid', 3)
    run(b, [[a[0] + 1, a[1] - 1], [c[0] - 0.5, c[1] + 1.5]], 'dashed')
  }
  group(0, YELLOW)
  group(15, RED)
  addBall(b, 2, 15.5)
  addBall(b, 17, 15.5)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 6,
    pitch: GRASS,
    description:
      'Passrundlauf in 3er-Gruppen: Pass A → B → C → A, jeder läuft seinem Pass nach auf die nächste Position.\n' +
      'Steigerung: nur direkt, mit dem schwachen Fuß, mit Ballannahme in die Laufrichtung, zwei Bälle gleichzeitig.',
  })
}

export function rondo3v3v3(name: string): Drill {
  const area = { length: 15, width: 13 }
  const b = builder(area)
  team(b, YELLOW, [
    ['', 2, 2],
    ['', 13, 2],
    ['', 7.5, 6.5],
  ])
  team(b, RED, [
    ['', 2, 11],
    ['', 13, 11],
    ['', 7.5, 12.5],
  ])
  team(b, BLUE, [
    ['', 5, 5],
    ['', 10, 5],
    ['', 7.5, 9],
  ])
  addBall(b, 3, 2.5)
  pass(b, [2, 2], [12.5, 2], 'solid', 1)
  pass(b, [13, 2.5], [13, 10.5], 'solid', 2)
  run(b, [[10, 5], [12, 4]], 'dashed', BLUE)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 9,
    pitch: GRASS,
    description:
      'Rondo 3 + 3 gegen 3: Zwei Teams halten zusammen den Ball gegen drei Verteidiger (15 × 13 m).\n' +
      'Das Team, das den Ball verliert, wird sofort zu Verteidigern und muss in Gegenpressing gehen: Ballgewinn innerhalb von 5 Sekunden ist das Ziel.',
  })
}

export function multiFinish(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, MID_Y, 0)
  keeper(b, [1.5, MID_Y], GREEN)
  addGoal(b, 'minigoal', HALF - 2, 20, 180, 1.5)
  addGoal(b, 'minigoal', HALF - 2, 48, 180, 1.5)
  for (const [label, p] of [
    ['A', [30, 12]],
    ['B', [34, 26]],
    ['C', [34, 42]],
    ['D', [30, 56]],
  ] as const) {
    marker(b, label, [p[0], p[1]], BLACK)
    player(b, RED, '', [p[0] + 2.5, p[1]])
  }
  team(b, BLUE, [
    ['', 12, 22],
    ['', 12, 46],
    ['', 18, 34],
    ['', 22, 10],
  ])
  addBall(b, 31, 15)
  shot(b, [30, 14], [0.5, 31])
  shot(b, [33, 27], [0.5, 36])
  coach(b, [44, 34])
  note(b, 'Nach 4 Abschlüssen: 4 gegen 4, Blau kontert auf die Kleintore', [47, 34])
  return half(name, b, {
    area: 'drill',
    category: 'shooting',
    players: 9,
    fieldSize: 'Halbfeld',
    description:
      'Mehrfachabschluss und Umschalten 4 gegen 4: Die roten Angreifer schließen nacheinander von den Positionen A–D ab.\n' +
      'Nach dem vierten Abschluss bringt der Trainer einen Ball: 4 gegen 4. Rot greift das Großtor an, Blau kontert nach Ballgewinn auf die zwei Kleintore.',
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
  run(b, [[10, 12], [26, 12]], 'dashed', RED)
  run(b, [[10, 32], [26, 32]], 'dashed', RED)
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



const LIME = '#a3e635'
const ZONE_GREEN = '#86efac'
const ORANGE_RED = '#ef4444'

/** Ellipse zone around a point (e.g. pressing area or a start zone). */
function oval(b: Builder, [x, y]: Pt, width: number, height: number, style: Partial<Zone> = {}): void {
  b.zones.push({
    id: `zone-tpl-z${b.zones.length + 1}`,
    shape: 'ellipse',
    x,
    y,
    width,
    height,
    rotation: 0,
    color: WHITE,
    fillColor: LIME,
    fillOpacity: 0.35,
    dashed: false,
    label: '',
    goals: 0,
    corners: null,
    ...style,
  })
}

/** Line in a chosen color (e.g. passes numbered in two rounds). */
function colored(
  b: Builder,
  type: 'pass' | 'run',
  from: Pt,
  to: Pt,
  color: string,
  step: number | null = null,
  pattern: 'solid' | 'dashed' = 'solid',
): void {
  addLine(b, type, pts([from, to]), { color, step, pattern })
}

export function doubleBox(name: string): Drill {
  const b = builder(FULL)
  const left = MID_Y - 21
  const right = MID_Y + 21
  addGoal(b, 'goal', 0, MID_Y, 0)
  addGoal(b, 'goal', 36, MID_Y, 180)
  mark(b, [[0, left], [PA_NEAR, left]], 'solid')
  mark(b, [[0, right], [PA_NEAR, right]], 'solid')
  mark(b, [[PA_NEAR, left], [PA_NEAR, right]], 'dashed')
  mark(b, [[PA_NEAR, left], [34.5, left]], 'dashed')
  mark(b, [[PA_NEAR, right], [34.5, right]], 'dashed')
  mark(b, [[34.5, left], [34.5, right]], 'dashed')
  for (const y of [left, right]) {
    addItem(b, 'cone', 0.5, y, { color: YELLOW, size: 1 })
    addItem(b, 'cone', PA_NEAR, y, { color: RED, size: 1 })
    addItem(b, 'cone', 34.5, y, { color: YELLOW, size: 1 })
  }
  keeper(b, [1.5, MID_Y])
  keeper(b, [34.5, MID_Y], GREEN)
  note(b, 'Box 1: Strafraum, 42 m breit', [8, MID_Y + 12])
  note(b, 'Box 2: bis ca. 35 m, Tor gegen Tor', [26, MID_Y + 12])
  return half(name, b, {
    area: 'drill',
    category: 'game',
    players: null,
    fieldSize: '42 × 35 m (zwei Boxen)',
    description:
      'Doppelbox: Der Strafraum wird mit Hütchen auf ca. 42 m Breite verlängert (Box 1 bis zur Strafraumlinie), davor liegt Box 2 bis ca. 35 m mit einem zweiten Tor, das zum ersten Tor schaut.\n' +
      'Für Spielformen mit Abschluss und Umschalten auf engem Raum: z. B. Überzahl in Box 1, nach Ballgewinn schnell über Box 2 auf das Gegentor. Spielerzahl und Regeln je nach Trainingsziel.',
  })
}

export function murderball4141(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, MID_Y, 0)
  addGoal(b, 'goal', PITCH.length, MID_Y, 180)
  // Variants: narrowed field (diamond) and play in one half only.
  for (const [a, c] of [
    [[HALF, 0], [0, 10]],
    [[HALF, W], [0, W - 10]],
    [[HALF, 0], [PITCH.length, 10]],
    [[HALF, W], [PITCH.length, W - 10]],
  ] as [Pt, Pt][])
    mark(b, [a, c], 'dashed', BLACK)
  rect(b, HALF + 1, 1, PITCH.length - 1, W - 1, { color: BLUE, fillColor: BLUE, fillOpacity: 0, dashed: true, pattern: 'dashed', weight: 'medium' })
  team(b, RED, [
    ['LV', 16, 10],
    ['IV', 13, 26],
    ['IV', 13, 42],
    ['RV', 16, 58],
    ['6', 27, 34],
    ['8', 37, 24],
    ['8', 37, 44],
    ['LA', 48, 9],
    ['ST', 50, 34],
    ['RA', 48, 59],
  ])
  keeper(b, [2, MID_Y])
  team(b, YELLOW, [
    ['', 89, 10],
    ['', 92, 26],
    ['', 92, 42],
    ['', 89, 58],
    ['', 80, 34],
    ['', 68, 10],
    ['', 70, 26],
    ['', 70, 42],
    ['', 68, 58],
    ['', 58, 34],
  ], 180)
  keeper(b, [103, MID_Y], GREEN)
  const stations: [string, Pt][] = [
    ['A', [8, 4]],
    ['H', [38, 2]],
    ['D', [67, 2]],
    ['G', [97, 4]],
    ['F', [8, 64]],
    ['C', [38, 66]],
    ['E', [67, 66]],
    ['B', [97, 64]],
  ]
  for (const [label, [x, y]] of stations) {
    coach(b, [x, y])
    marker(b, label, [x + 2.5, y], BLUE)
  }
  oval(b, [74, 36], 9, 9, { color: RED, fillColor: YELLOW, fillOpacity: 0.3, dashed: true, pattern: 'dashed' })
  addBall(b, 74, 36)
  run(b, [[68, 30], [72, 34]], 'dashed', RED)
  run(b, [[80, 30], [76, 34]], 'dashed', RED)
  flight(b, [[14, 36], [40, 28], [72, 36]], RED)
  note(b, 'Vollgas! Ball aus → neuer Ball vom Trainer', [HALF, 20])
  note(b, 'Vollsprint ins Pressing!', [82, 46])
  return full(name, b, {
    area: 'drill',
    category: 'game',
    players: 22,
    description:
      '„Mörderball“: 4-3-3 (Rot) gegen 4-1-4-1 (Gelb) auf dem Großfeld, 4 × 5 Minuten oder 1 × 45 Minuten. Rund ums Feld stehen 8 Trainer mit Bällen (A–H).\n' +
      'Fixe Positionen, Vollsprint im Angriff und ins Pressing, kein Foul, keine Unterbrechung, kein Elfer. Ball raus → sofort neuer Ball rein.\n' +
      'VAR 1: Ball im Aus → alle zurück auf die Position, egal von wo – neuer Ball kommt. VAR 2: Trainerpfiff → alle zur Position und zurück, ein Trainer bringt den neuen Ball dorthin zurück.\n' +
      'Varianten: Spielfeld beschneiden (schwarze Linien) oder nur in einer Hälfte spielen (blau).',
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
  run(b, [[44, 8], [44, 15]], 'solid', WHITE)
  run(b, [[35.5, 12.5], [43, 15]], 'dashed', WHITE)
  shot(b, [44.5, 15], [54, 11])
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

export function fieldSizes(name: string): Drill {
  const b = builder(FULL)
  rect(b, 0, MID_Y - 20, 80, MID_Y + 20, { color: BLUE, fillColor: YELLOW, fillOpacity: 0.2, dashed: true, pattern: 'dotted', weight: 'thick' })
  rect(b, 28.5, MID_Y - 15, 88.5, MID_Y + 15, { color: ORANGE_RED, fillColor: YELLOW, fillOpacity: 0.12, dashed: true, pattern: 'dotted', weight: 'thick' })
  rect(b, 37.5, MID_Y - 15, HALF, MID_Y + 15, { color: BLACK, fillColor: GREEN, fillOpacity: 0.3, dashed: true, pattern: 'dotted', weight: 'thick' })
  note(b, '8:8 (11:11) · 80 × 40 m · 4 × 8–10 min', [12, MID_Y])
  note(b, '7:7 / 5:5 · 60 × 30 m · 6 × 3–4 min', [75, MID_Y])
  note(b, '4:4 / 3:3 · 30 × 15 m · 10 × 1–2 min', [45, MID_Y])
  return full(name, b, {
    area: 'drill',
    category: 'game',
    players: null,
    description:
      'Feldgrößen für Spielformen nach dem fußballkonditionellen Ansatz: Je kleiner das Feld und je weniger Spieler, desto kürzer und intensiver die Belastung.\n' +
      '8 gegen 8 (bis 11 gegen 11) auf 80 × 40 m: 4 × 8–10 Minuten. 7 gegen 7 / 5 gegen 5 auf 60 × 30 m: 6 × 3–4 Minuten. 4 gegen 4 / 3 gegen 3 auf 30 × 15 m: 10 × 1–2 Minuten.',
  })
}

export function transitionPressing(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'minigoal', HALF, 0, 90, 1.5)
  addGoal(b, 'minigoal', HALF, W, 270, 1.5)
  rect(b, 28.5, 16, 77, 52, { color: YELLOW, fillColor: YELLOW, fillOpacity: 0.2, dashed: true, pattern: 'dashed', weight: 'medium' })
  rect(b, 18, 23.5, 88, 44.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.15, dashed: true, pattern: 'dashed', weight: 'medium' })
  for (const [x, y] of [[28.5, 16], [77, 16], [28.5, 52], [77, 52]] as Pt[]) addItem(b, 'cone', x, y, { color: ORANGE, size: 1 })
  for (const [x, y] of [[18, 23.5], [88, 23.5], [18, 44.5], [88, 44.5]] as Pt[]) addItem(b, 'cone', x, y, { color: WHITE, size: 1 })
  for (const [a, c] of [
    [[HALF - 3, 2], [18, 23.5]],
    [[HALF + 3, 2], [88, 23.5]],
    [[HALF - 3, W - 2], [18, 44.5]],
    [[HALF + 3, W - 2], [88, 44.5]],
  ] as [Pt, Pt][])
    mark(b, [a, c], 'dashed', GREY)
  team(b, YELLOW, [
    ['', 50.5, 15.5],
    ['', 50.5, 53],
    ['', 45.5, 27.5],
    ['', 59.5, 27.5],
    ['', 43.5, 35],
    ['', 68.5, 35.5],
    ['', 58.5, 46.5],
  ])
  team(b, WHITE, [
    ['', 34.5, 26.5],
    ['', 16.5, 34],
    ['', 37, 41],
    ['', 52, 33.5],
    ['', 68.5, 28],
    ['', 70, 42.5],
    ['', 90, 34],
  ])
  addBall(b, 87.5, 33.5)
  pass(b, [89, 34], [69.5, 28.5], 'solid', 1)
  pass(b, [52.5, 34.5], [69, 41.5], 'solid')
  pass(b, [36, 40.5], [18, 34.5], 'solid')
  for (const [from, to] of [
    [[46, 28.5], [50.5, 32]],
    [[59, 28.5], [53.5, 32]],
    [[44.5, 35], [50.5, 34]],
    [[68.5, 34.5], [68.5, 29.5]],
  ] as [Pt, Pt][])
    run(b, [from, to], 'dashed', RED)
  addBall(b, 82, 49.5)
  run(b, [[59.5, 47], [81, 49.5]], 'dashed', YELLOW)
  note(b, 'Gelb spielt vertikal, Weiß horizontal', [10, 12])
  note(b, 'Pressing/Gegenpressing nach Übergangsspiel', [80, 18])
  note(b, 'Coaching: hohes Pressing, kompakt, Vorwärtspässe verhindern, beim Umschalten orientieren', [10, 56])
  return full(name, b, {
    area: 'drill',
    category: 'tactics',
    players: 14,
    description:
      'Pressing im Übergangsspiel: Gelb spielt vertikal im gelben Feld, Weiß horizontal im weißen Feld. Nach jedem Übergang (Ballverlust oder Pass ins andere Feld) sofort Pressing bzw. Gegenpressing auf den Ballführenden.\n' +
      'Coachingpunkte: hohes Pressing, kompakt stehen, Vorwärtspässe verhindern, beim Umschalten orientieren.\n' +
      'VAR 1: mit Toren. VAR 2: diagonale Begrenzung (graue Linien). VAR 3: Spieleröffnung mit Pass in das Eckfeld.',
  })
}

export function triangleRondo(name: string): Drill {
  const area = { length: 15, width: 15 }
  const b = builder(area)
  rect(b, 4.2, 6.5, 10.9, 10.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.25 })
  player(b, BLUE, 'C', [7.9, 1.2])
  player(b, BLUE, 'A', [2.8, 12.6])
  player(b, BLUE, 'B', [13.1, 13.3])
  player(b, RED, 'B', [2.4, 4.8])
  player(b, RED, 'A', [12.6, 5.1])
  player(b, RED, 'C', [8.9, 13.6])
  player(b, BLACK, 'B', [5.5, 7.1])
  player(b, BLACK, 'A', [9.6, 7.1])
  player(b, BLACK, 'C', [8.1, 9.8])
  link(b, [5.5, 7.1], [9.6, 7.1], WHITE, 'dashed')
  link(b, [5.5, 7.1], [8.1, 9.8], WHITE, 'dashed')
  link(b, [9.6, 7.1], [8.1, 9.8], WHITE, 'dashed')
  oval(b, [8.1, 11.6], 3.4, 4.6, { color: RED, fillColor: LIME, fillOpacity: 0.35, dashed: true, pattern: 'dashed' })
  addBall(b, 8, 13.1)
  run(b, [[8.1, 10.4], [8.1, 12.2]], 'solid', RED)
  run(b, [[4.6, 7.8], [3, 10.4]], 'dashed', RED)
  run(b, [[10.6, 7.8], [12.2, 10.2]], 'dashed', RED)
  note(b, 'Ballnächster: maximaler Druck! Die anderen zwei sichern die Räume', [7.5, -1.6])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 9,
    pitch: GRASS,
    description:
      'Rondo 3 + 3 gegen 3 – Pressing/Gegenpressing im Dreieck (15 × 15 m): Blau und Rot halten zusammen den Ball, Schwarz verteidigt in der Mitte.\n' +
      'Der ballnächste Spieler übt intensiven, aggressiven, maximalen Druck aus. Wir verteidigen im Dreieck: Die beiden anderen kontrollieren die Räume um den Ball und antizipieren.\n' +
      'Leitsatz: Gegenpressing ist Pflicht, kein Vorschlag.',
  })
}

export function footballFitness(name: string): Drill {
  const area = { length: 40, width: 34 }
  const b = builder(area)
  const levels: [number, string][] = [
    [32, BLUE],
    [20, RED],
    [10, GREEN],
    [2, YELLOW],
  ]
  for (const [y, color] of levels) {
    mark(b, [[1, y], [39, y]], 'dashed', y === 32 ? WHITE : GREEN)
    addItem(b, 'cone', 1, y, { color, size: 1 })
    addItem(b, 'cone', 39, y, { color, size: 1 })
  }
  for (const x of [4, 10, 17, 24, 31, 37]) addItem(b, 'figure', x, 33, { color: RED, pose: x === 24 ? 'stand' : 'run', size: 0.8 })
  // 1: 80 % to the top, walk back
  colored(b, 'run', [3.5, 31], [3.5, 2.5], BLACK, null, 'dashed')
  colored(b, 'run', [5, 2.5], [5, 31], BLUE, null, 'dashed')
  // 2: full sprint to the red line, walk back
  colored(b, 'run', [9.5, 31], [9.5, 20.5], RED, null, 'dashed')
  colored(b, 'run', [11, 20.5], [11, 31], BLUE, null, 'dashed')
  // 3: 80 % to the green line and back
  colored(b, 'run', [16.5, 31], [16.5, 10.5], BLACK, null, 'dashed')
  colored(b, 'run', [18, 10.5], [18, 31], BLACK, null, 'dashed')
  // 4: jogging forth and back
  colored(b, 'run', [23.5, 31], [23.5, 2.5], GREY, null, 'dashed')
  colored(b, 'run', [25, 2.5], [25, 31], GREY, null, 'dashed')
  // 5: full sprint to the green line and back
  colored(b, 'run', [30.5, 31], [30.5, 10.5], RED, null, 'dashed')
  colored(b, 'run', [32, 10.5], [32, 31], RED, null, 'dashed')
  // 6: 80 % to the top, walk back
  colored(b, 'run', [36.5, 31], [36.5, 2.5], BLACK, null, 'dashed')
  colored(b, 'run', [38, 2.5], [38, 31], BLUE, null, 'dashed')
  oval(b, [10, 32], 4.5, 2.6)
  oval(b, [31, 32], 4.5, 2.6)
  oval(b, [31, 10], 4.5, 2.6)
  oval(b, [10, 20], 4.5, 2.6)
  note(b, 'Schwarz 80 % · Rot 100 % Vollsprint · Blau gehen · Grau 50 % joggen · Grün: Auftaktbewegung', [20, 36.5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: null,
    players: 6,
    pitch: GRASS,
    fieldSize: '40 × 30 m, Linien bei 12, 22 und 30 m',
    description:
      'Fußballspezifisches Konditionstraining: 2 × 15 Minuten, 3 Minuten Pause. Hütchenlinien bei 12, 22 und 30 m, sechs Bahnen nebeneinander.\n' +
      'Schwarz = 80 %, Rot = 100 % Vollsprint, Blau = gehen, Grau = 50 % joggen. In den grünen Feldern eine Auftaktbewegung vor dem Lauf (z. B. Kopfball, seitwärts, rückwärts).',
  })
}

export function passDummies(name: string): Drill {
  const area = { length: 42, width: 24 }
  const b = builder(area)
  for (const [x, y] of [[28.8, 5.6], [28.8, 20.6], [14, 5.4], [14, 21.6]] as Pt[]) addItem(b, 'dummy', x, y, { color: YELLOW, size: 3, rotation: 90 })
  addItem(b, 'cone', 36, 13.4, { color: RED, size: 1 })
  addItem(b, 'cone', 2.8, 13.6, { color: RED, size: 1 })
  team(b, WHITE, [
    ['', 40.5, 10.5],
    ['', 40.5, 14],
    ['', 37.5, 10],
    ['', 34.5, 11],
  ], 270)
  team(b, WHITE, [
    ['', 4.5, 16.5],
    ['', 1.5, 18.5],
    ['', 1.5, 15],
    ['', 1.2, 11],
  ], 90)
  addBall(b, 5.4, 13.6)
  dribble(b, [[5.6, 13.6], [16, 13.6]])
  pass(b, [16.4, 14], [32, 14], 'solid', 1)
  dribble(b, [[32.8, 12], [23, 12]])
  pass(b, [22.6, 12], [4.8, 12], 'solid', 2)
  run(b, [[23, 11.5], [12.4, 0.6], [8.4, 5.6]], 'dashed', RED)
  run(b, [[16.4, 14.5], [24.8, 23.2], [28, 18]], 'dashed', RED)
  run(b, [[8.4, 6], [0.5, 9], [1.5, 12.5]], 'dashed', GREY)
  run(b, [[28.4, 18.5], [40.5, 18.6], [40.8, 15]], 'dashed', GREY)
  colored(b, 'pass', [33.8, 14.4], [30.8, 18], BLUE)
  colored(b, 'pass', [30.8, 18], [31, 13.4], BLUE)
  note(b, 'Sprint – Richtungswechsel MAX', [9, 1.5])
  note(b, 'Variante mit Doppler (blau)', [33, 19])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 8,
    pitch: GRASS,
    orientation: 'portrait',
    description:
      'Passübung mit Dummys: Tempodribbling, Spiel und Geh, Richtungswechsel diagonal und tief. Zwei Gruppen stehen sich gegenüber, vier Dummys (gelb) dazwischen.\n' +
      'Tempodribbling zur Mitte, Pass zur anderen Gruppe, dann Sprint mit maximalem Richtungswechsel um den Dummy und hinten anstellen.\n' +
      'Variante mit Doppler: Pass in den Lauf, Doppelpass am Dummy (blau).',
  })
}

export function shortPassing(name: string): Drill {
  const area = { length: 20, width: 26 }
  const b = builder(area)
  for (const [x, y] of [[4.6, 1.4], [15.7, 1.2], [1.8, 24.8], [17.7, 25.1], [9.8, 9.3], [9.7, 15.5]] as Pt[])
    addItem(b, 'cone', x, y, { color: YELLOW, size: 0.8 })
  rect(b, 1, 0.5, 19, 25.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.12, dashed: true, pattern: 'dotted', weight: 'medium' })
  team(b, RED, [
    ['', 3.6, 2.6],
    ['', 17.4, 1.6],
    ['', 18.6, 24],
    ['', 2.3, 26.8],
    ['', 17.6, 27.2],
  ])
  team(b, GREEN, [
    ['', 9.6, 10.4],
    ['', 9.6, 16.6],
  ])
  addBall(b, 17.6, 24.6)
  // Round 1 (black)
  colored(b, 'pass', [17.4, 23.6], [10.2, 16.8], BLACK, 1)
  colored(b, 'pass', [9.2, 17], [3, 22.4], BLACK, 2)
  colored(b, 'pass', [3.2, 21.8], [9.2, 11], BLACK, 3)
  colored(b, 'pass', [10.2, 10.8], [16.4, 14.8], BLACK, 4)
  colored(b, 'pass', [16.2, 14.2], [4.6, 3.2], BLACK, 5)
  colored(b, 'run', [17.2, 22.8], [16.8, 15.6], BLACK, null, 'dashed')
  // Round 2 (blue)
  colored(b, 'pass', [4.4, 3.6], [9.2, 9.6], BLUE, 6)
  colored(b, 'pass', [10.4, 9.8], [16.8, 2.4], BLUE, 7)
  colored(b, 'pass', [17.6, 2.6], [18.4, 23], BLUE, 8)
  colored(b, 'pass', [17.6, 24.2], [3.6, 25.6], BLUE, 9)
  colored(b, 'run', [3.6, 3.6], [3.6, 9.6], BLUE, null, 'dashed')
  note(b, 'Direktspiel oder 2 Kontakte', [10, -2])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 7,
    pitch: GRASS,
    description:
      'Schnelle Kurzpasszirkulation (Teil vom Warm-up): Dreieckspiel mit zwei Spielern in der Mitte (grün) und Spielern an den vier Ecken. Direktspiel oder 2 Kontakte, mit Richtungswechsel.\n' +
      'Schwarz = erste Runde, Blau = zweite Runde (Zahlen = Reihenfolge). Jeder läuft seinem Pass nach auf die nächste Position.',
  })
}