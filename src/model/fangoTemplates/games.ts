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
  PURPLE,
  rect,
  RED,
  run,
  team,
  text,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addBall, addGoal, addItem, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { areaDrill, coach, full, GRASS, keeper, note, numbered, shot } from './helpers'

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
  run(b, [[20.6, 3], [19.8, 12]], 'dashed', RED)
  numbered(b, 'pass', [[2.4, 11.4], [13.8, 14.4]], 1)
  numbered(b, 'dribble', [[15, 15.6], [11.6, 18.2]], null)
  numbered(b, 'shot', [[11, 18.2], [3.4, 17]], 2)
  numbered(b, 'pass', [[33.8, 12.8], [27.6, 16.4]], 3)
  numbered(b, 'dribble', [[26.8, 16.8], [16.6, 22]], null)
  numbered(b, 'shot', [[15.8, 22.2], [3.4, 21.6]], 4)
  numbered(b, 'pass', [[33.8, 27.8], [25.8, 26.2]], 5)
  numbered(b, 'shot', [[25.8, 25.4], [32.6, 21.6]], 6)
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

export function transitionSevenVsSeven(name: string): Drill {
  const b = builder(FULL)
  mark(b, [[52.5, 0], [52.5, 68]], 'dashed', RED)
  mark(b, [[22, 0], [22, 68]], 'dashed', RED)
  addGoal(b, 'goal', 52.5, 34, 180)
  addGoal(b, 'goal', 22, 34, 0)
  addGoal(b, 'goal', 105, 34, 180)
  for (const p of [[51, 34], [23.5, 34], [103.5, 34]] as Pt[]) player(b, PURPLE, 'T', p)
  team(b, RED, [
    ['', 44, 10],
    ['', 45, 25],
    ['', 45, 43],
    ['', 44, 58],
    ['', 35, 18],
    ['', 36, 34],
    ['', 33, 50],
  ])
  team(b, BLACK, [
    ['', 28, 12],
    ['', 27, 27],
    ['', 27, 41],
    ['', 28, 56],
    ['', 39, 26],
    ['', 40, 44],
    ['', 37, 62],
  ])
  team(b, BLACK, [
    ['', 62, 16],
    ['', 66, 34],
    ['', 62, 52],
  ])
  team(b, RED, [
    ['', 74, 26],
    ['', 74, 42],
  ])
  addBall(b, 29.4, 12.6)
  note(b, 'Ballgewinn', [24, 6])
  numbered(b, 'pass', [[29.6, 13], [61, 16]], 1, PURPLE)
  numbered(b, 'dribble', [[63, 16.6], [84, 24]], 2)
  run(b, [[66, 35], [84, 37]], 'dashed')
  run(b, [[62, 51], [82, 45]], 'dashed')
  numbered(b, 'shot', [[85, 25], [104.5, 32]], 3)
  text(b, 'Tor 1', [56, 41])
  text(b, 'Tor 2', [18.5, 41])
  text(b, 'Tor 3', [101, 41])
  coach(b, [52.5, 66])
  note(b, 'Phase 1: Rot (A) gegen Schwarz (B), von Tor 1 auf Tor 2', [12, 34])
  note(b, 'Ballgewinn B: sofort über die Umschaltspieler auf Tor 3', [92, 58])
  return full(name, b, {
    area: 'drill',
    category: 'game',
    players: 22,
    fieldSize: 'ganzes Feld, drei Tore',
    description:
      'Umschaltspiel 7 gegen 7 auf 3 gegen 2: Zwischen Tor 1 (auf der Mittellinie) und Tor 2 spielt Rot (A) gegen Schwarz (B), Rot greift Tor 2 an.\n' +
      'Phase 2: Gewinnt Schwarz den Ball, geht es sofort über die drei Umschaltspieler in der anderen Hälfte auf Tor 3 (3 gegen 2). Bei Toraus oder Tor startet der Trainer sofort mit neuem Ball.\n' +
      'Phase 3: Gewinnen die roten Verteidiger oben den Ball gegen die Umschaltspieler, brechen sie mit Tempo durch die Linie.\n' +
      'Variante: zwei Innenverteidiger und ein Sechser gegen drei Angreifer, ein offensiver Mittelfeldspieler rückt nach (4 gegen 3).',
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
