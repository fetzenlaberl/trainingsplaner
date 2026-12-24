import { addBall, addCornerCones, addGoal, addItem, addOutline, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  areaDrill,
  BLACK,
  BLUE,
  cone,
  CYAN_TEAM,
  FULL,
  GREEN,
  HALF,
  mark,
  NAVY_TEAM,
  ORANGE,
  PA_NEAR,
  pass,
  pitchDrill,
  player,
  poly,
  type Pt,
  PURPLE,
  rect,
  RED,
  SKY,
  team,
  text,
  WHITE,
  YELLOW,
} from './helpers'

// Rondos and positional games

export function rotationRondo(name: string): Drill {
  const area = { length: 20, width: 15 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[10, 0], [10, 15]])
  mark(b, [[0, 7.5], [20, 7.5]])
  team(b, GREEN, [
    ['9', 21.5, 3.8],
    ['3', 11.3, -1.5],
    ['2', 1.8, 16.5],
    ['5', -1.5, 7.1],
  ])
  team(b, SKY, [
    ['8', 15.8, 10.3],
    ['10', 4.9, 2.6],
    ['6', 3.9, 11.7],
  ])
  team(b, BLACK, [
    ['6', 13.6, 7.5],
    ['8', 8.8, 6.5],
    ['10', 6.8, 11.2],
  ], 180)
  addBall(b, -0.6, 7.8)
  pass(b, [-1.5, 7.1], [3.9, 11.7], 'solid', 1)
  pass(b, [3.9, 11.7], [4.9, 2.6], 'solid', 2)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 10,
    orientation: 'portrait',
    description:
      'Rondo 3 gegen 3 plus 4 neutrale Außenspieler (Grün) auf 20 × 15 m, in vier Felder geteilt.\n' +
      'Das Team in Ballbesitz rotiert: Nach jedem Pass wechselt ein Spieler das Feld, damit immer in jedem Feld eine Anspielstation frei ist.\n' +
      'Coaching: Freilaufen in den freien Raum, offene Körperstellung, nach dem Pass sofort neu anbieten.',
  })
}

export function rondoEightTwo(name: string): Drill {
  const area = { length: 14, width: 14 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const t of [1 / 3, 2 / 3]) {
    player(b, RED, '', [t * 14, 0])
    player(b, RED, '', [t * 14, 14])
    player(b, RED, '', [0, t * 14])
    player(b, RED, '', [14, t * 14])
  }
  player(b, BLACK, '', [6, 6.5])
  player(b, BLACK, '', [8.5, 8])
  for (const p of [
    [-2.5, 2],
    [-2.5, 4],
    [16.5, 10],
    [16.5, 12],
  ] as Pt[]) {
    player(b, BLACK, '', p)
  }
  addBall(b, 4.7, -1)
  addBall(b, 15.5, 4)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'warmup',
    players: 14,
    description:
      'Rondo 8 gegen 2 mit hoher Intensität: zwei Rote auf jeder Seite, zwei Verteidiger in der Mitte. Draußen warten die nächsten Paare.\n' +
      'Kurze Belastung (z. B. 45 Sekunden), dann wechseln die Verteidiger. Ballverlust = sofort neuer Ball vom Rand.',
  })
}

export function fourFourFour(name: string): Drill {
  const area = { length: 24, width: 24 }
  const b = builder(area)
  addOutline(b, area, true)
  addCornerCones(b, area)
  rect(b, 6, 6, 18, 18, { color: WHITE, fillColor: '#d97706', fillOpacity: 0.25 })
  team(b, YELLOW, [
    ['', 12, 0.5],
    ['', 0.5, 9],
    ['', 23.5, 16],
    ['', 12, 23.5],
  ])
  team(b, BLUE, [
    ['', 7, 7],
    ['', 17, 7],
    ['', 7, 17],
    ['', 17, 17],
  ])
  team(b, RED, [
    ['', 10.5, 12],
    ['', 13.5, 12],
    ['', 3, 18],
    ['', 21, 5],
  ])
  addBall(b, 6.2, 6.2)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 12,
    description:
      '4 gegen 4 gegen 4: Ein Team spielt außen (Gelb), eines an den Ecken des inneren Quadrats (Blau); beide halten zusammen den Ball gegen Rot.\n' +
      'Das Team, das den Ball verliert, wird zum Jäger. Im inneren Quadrat nur ein Kontakt.',
  })
}

export function wallPlayersRondo(name: string): Drill {
  const area = { length: 36, width: 28 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  rect(b, 6, 6, 30, 22)
  team(b, RED, [
    ['', 12, 10],
    ['', 22, 9],
    ['', 15, 17],
    ['', 25, 16],
    ['', 12, 2.5],
    ['', 24, 2.5],
    ['', 12, 25.5],
    ['', 24, 25.5],
  ])
  team(b, BLUE, [
    ['', 17, 11],
    ['', 27, 11],
    ['', 10, 14],
    ['', 20, 19],
    ['', 2.5, 9],
    ['', 2.5, 19],
    ['', 33.5, 9],
    ['', 33.5, 19],
  ], 180)
  player(b, YELLOW, 'J', [18, 14])
  addBall(b, 12.8, 10.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 17,
    description:
      'Mittleres Feld mit Kanälen außen herum: Rot gegen Blau, je 4 innen und 4 außen als Wandspieler, dazu ein Joker (Gelb) für das Team in Ballbesitz.\n' +
      'Punkt, wenn der Ball von einem Wandspieler über die Innenspieler zu einem Wandspieler auf der anderen Seite kommt. Innen und außen regelmäßig tauschen.',
  })
}

export function pentagonRondo(name: string): Drill {
  const area = { length: 16, width: 16 }
  const b = builder(area)
  const r = 7 / (2 * Math.sin(Math.PI / 5))
  const corners: Pt[] = [0, 1, 2, 3, 4].map((i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180
    return [8 + Math.cos(a) * r, 8.4 + Math.sin(a) * r]
  })
  poly(b, corners, { color: SKY })
  corners.forEach((c, i) => {
    cone(b, c)
    player(b, RED, String(i + 1), [c[0] + (c[0] - 8) * 0.18, c[1] + (c[1] - 8.4) * 0.18])
  })
  team(b, YELLOW, [
    ['7', 9.8, 4.6],
    ['8', 10.4, 11.6],
  ])
  team(b, PURPLE, [
    ['9', 5.4, 7.2],
    ['10', 10.6, 8],
    ['6', 6.6, 11.6],
  ], 180)
  addBall(b, corners[3][0] - 1, corners[3][1] + 1.2)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 10,
    fieldSize: 'Fünfeck, 7 m zwischen den Hütchen',
    description:
      'Rondo 5 + 2 gegen 3: fünf Spieler auf den Ecken eines Fünfecks (7 m zwischen den Hütchen), zwei Spieler innen helfen dem Team in Ballbesitz, drei Verteidiger jagen den Ball.\n' +
      'Ziel: zentral durchspielen – Pässe zu den Innenspielern zählen doppelt. Kontakte begrenzen.',
  })
}

export function switchRondo(name: string): Drill {
  const area = { length: 25, width: 25 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[12.5, 0], [12.5, 25]])
  team(b, BLUE, [
    ['IV', -1.5, 4],
    ['IV', -1.5, 21],
    ['AV', 8, -1.5],
    ['AV', 8, 26.5],
    ['ST', 26.5, 4],
    ['ST', 26.5, 21],
    ['ZM', 7, 7],
    ['ZM', 8, 15],
  ])
  team(b, YELLOW, [
    ['', 9, 6],
    ['', 5, 18],
    ['', 17, 6],
    ['', 17, 15],
  ], 180)
  addBall(b, -0.5, 20)
  pass(b, [-1.5, 21], [7, 7], 'solid', 1)
  pass(b, [7, 7], [8, 15], 'solid', 2)
  pass(b, [8, 15], [26.5, 4], 'solid', 3)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 12,
    description:
      'Verlagerungs-Rondo: Blau will den Ball von den Innenverteidigern über die zwei Zentralen zu den Stürmern auf der anderen Seite bringen. Gelb verteidigt mit höchstens zwei Spielern je Hälfte.\n' +
      'Innenverteidiger spielen nur untereinander oder ins Zentrum, Zentrale haben einen Kontakt, Außenverteidiger zwei.\n' +
      'Punkte: über die Außenverteidiger = 1, direkt über die Zentralen = 3.',
  })
}

export function rondoToFinish(name: string): Drill {
  const b = builder(FULL)
  const c: Pt = [HALF, 34]
  for (const [dx, dy] of [
    [7, 0],
    [0, -7],
    [0, 7],
    [-7, 0],
  ]) {
    player(b, RED, '', [c[0] + dx, c[1] + dy])
  }
  player(b, WHITE, '', [c[0] + 2, c[1] - 1.5], { rotation: 180 })
  player(b, WHITE, '', [c[0] - 2, c[1] + 1.5], { rotation: 180 })
  team(b, RED, [
    ['9', 80, 34],
    ['11', 84, 4],
    ['7', 84, 64],
    ['3', 70, 4],
    ['2', 70, 64],
  ])
  player(b, WHITE, 'TW', [103, 34], { rotation: 180 })
  addBall(b, c[0] + 7.5, c[1] + 1)
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'shooting',
    players: 12,
    description:
      'Rondo 4 gegen 2 im Mittelkreis. Nach 6 Pässen (oder einem Pass durch die Mitte) bricht der Ballbesitzer aus und spielt die Angreifer an – Abschluss ohne Gegenspieler gegen den Torwart.\n' +
      'Coaching: Tempo beim Ausbrechen, Timing der Läufe, sauberer erster Kontakt vor dem Abschluss.',
  })
}

export function rondoIntoAttack(name: string): Drill {
  const b = builder(FULL)
  rect(b, 52, 18, 76, 50, { dashed: true, pattern: 'dashed' })
  team(b, RED, [
    ['8', 72, 22],
    ['10', 64, 24],
    ['6', 57, 30],
    ['7', 66, 46],
  ])
  team(b, WHITE, [
    ['5', 66, 32],
    ['6', 62, 40],
    ['8', 60, 22],
  ], 180)
  team(b, RED, [
    ['16', 58, 6],
    ['14', 82, 6],
    ['17', 82, 62],
  ])
  addGoal(b, 'minigoal', 50, 18, 0, 2)
  addGoal(b, 'minigoal', 50, 50, 0, 2)
  player(b, WHITE, 'TW', [103, 34], { rotation: 180 })
  addItem(b, 'coach', 50, 34, { label: 'TR', size: 1.3 })
  addBall(b, 49, 36)
  addBall(b, 61, 33)
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'shooting',
    players: 11,
    description:
      'Rondo 4 gegen 3 im Feld vor dem Strafraum. Nach 8 Pässen wird ein Flügelspieler angespielt, der flankt; die Innenspieler laufen in den Strafraum ein.\n' +
      'Erobern die Weißen den Ball, kontern sie auf die zwei Minitore. Der Trainer spielt neue Bälle ein.',
  })
}

export function fiveFivePlusOne(name: string): Drill {
  const area = { length: 30, width: 18 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[15, 0], [15, 18]])
  addGoal(b, 'goal', 0, 9, 0, 0.45)
  addGoal(b, 'goal', 30, 9, 180, 0.45)
  player(b, PURPLE, 'TW', [1.4, 9])
  player(b, PURPLE, 'TW', [28.6, 9], { rotation: 180 })
  team(b, RED, [
    ['2', 6.2, 2.4],
    ['4', 11.6, 8.9],
    ['3', 6.2, 15.5],
    ['5', 20.6, 10.9],
  ])
  team(b, BLUE, [
    ['2', 9.5, 5.9],
    ['4', 6.5, 8.9],
    ['3', 9.5, 12.5],
    ['5', 24.3, 9.9],
  ], 180)
  player(b, YELLOW, 'N', [13.1, 3.9])
  addBall(b, 2.6, 9.6)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 11,
    description:
      'Positionsspiel 5 gegen 5 (je 4 + Torwart) plus 1 Neutraler auf 30 × 18 m mit zwei Toren.\n' +
      'Aufbau vom Torwart, der Neutrale spielt immer mit dem Team in Ballbesitz. Tor zählt erst nach mindestens 5 Pässen.',
  })
}

export function squareBeforeBox(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, 34, 0)
  player(b, PURPLE, 'TW', [1.5, 34])
  const x0 = PA_NEAR + 5
  rect(b, x0, 24, x0 + 20, 44, { color: SKY, fillColor: SKY, fillOpacity: 0.12 })
  for (const p of [
    [x0, 24],
    [x0 + 20, 24],
    [x0, 44],
    [x0 + 20, 44],
  ] as Pt[]) {
    cone(b, p)
  }
  team(b, WHITE, [
    ['9', x0 + 4, 29],
    ['10', x0 + 10, 37],
    ['11', x0 + 16, 27],
    ['7', x0 + 15, 41],
  ])
  team(b, BLUE, [
    ['2', x0 + 7, 32],
    ['3', x0 + 13, 30],
    ['4', x0 + 5, 40],
    ['5', x0 + 12, 42],
  ], 180)
  player(b, YELLOW, 'N', [x0 + 10, 33])
  addBall(b, x0 + 10.8, 37.6)
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'shooting',
    players: 10,
    fieldSize: '20 × 20 m, 5 m vor dem Strafraum',
    description:
      'Quadrat 20 × 20 m, 5 m vor dem Strafraum: Weiß hält mit dem Neutralen den Ball gegen Blau (4 + 1 gegen 4).\n' +
      'Stufe 1: 5 Pässe in Folge = Punkt. Stufe 2: Danach darf ein Spieler mit Ball aus dem Quadrat und aufs Tor abschließen. Stufe 3: Zwei Verteidiger sichern das Tor – um sie herum oder über den Neutralen durchspielen.',
  })
}

export function nineNinePlusFive(name: string): Drill {
  const area = { length: 70, width: 45 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const x of [15, 35, 55]) mark(b, [[x, 0], [x, 45]], x === 35 ? 'dashed' : 'solid')
  text(b, 'ABSCHLUSSZONE', [7.5, 22.5], 0.5)
  text(b, 'ABSCHLUSSZONE', [62.5, 22.5], 0.5)
  addGoal(b, 'goal', 0, 22.5, 0, 0.7)
  addGoal(b, 'goal', 70, 22.5, 180, 0.7)
  player(b, CYAN_TEAM, 'TW', [1.5, 22.5])
  player(b, BLACK, 'TW', [68.5, 22.5], { rotation: 180 })
  team(b, CYAN_TEAM, [
    ['2', 20, 4],
    ['5', 19, 17],
    ['4', 19, 28],
    ['3', 20, 41],
    ['6', 28, 22],
    ['8', 40, 14],
    ['10', 40, 31],
    ['11', 48, 5],
    ['7', 48, 40],
  ])
  team(b, BLACK, [
    ['2', 50, 40],
    ['5', 51, 28],
    ['4', 51, 17],
    ['3', 50, 4],
    ['6', 42, 22],
    ['8', 30, 31],
    ['10', 30, 14],
    ['9', 23, 22],
  ], 180)
  team(b, YELLOW, [
    ['N', 35, -2.5],
    ['N', 35, 47.5],
    ['N', 35, 22.5],
    ['N', 12, -2.5],
    ['N', 58, 47.5],
  ])
  addBall(b, 2.5, 23.5)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 25,
    orientation: 'portrait',
    description:
      'Positionsspiel 9 gegen 9 plus 5 Neutrale (Gelb) in Zonen: Aufbau aus der eigenen Hälfte, Abschluss nur aus den Abschlusszonen.\n' +
      'Schwerpunkt dritter Mann: Der Ball kommt über einen Spieler zu einem zweiten, der schon in Richtung Tor läuft (Klatschen und Steil). Ein Tor nach Kombination über den dritten Mann zählt doppelt.',
  })
}

export function eightEightMidBlock(name: string): Drill {
  const area = { length: 60, width: 45 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[40, 0], [40, 45]])
  for (const y of [6, 17, 28, 39]) addGoal(b, 'minigoal', 60, y, 180, 2)
  addGoal(b, 'goal', 0, 22.5, 0, 0.6)
  player(b, CYAN_TEAM, 'TW', [1.5, 22.5])
  team(b, CYAN_TEAM, [
    ['4', 10, 15],
    ['5', 10, 30],
    ['2', 24, 4],
    ['8', 26, 17],
    ['10', 26, 28],
    ['3', 24, 41],
    ['11', 38, 6],
    ['9', 38, 22.5],
  ])
  team(b, NAVY_TEAM, [
    ['', 34, 12],
    ['', 34, 22.5],
    ['', 34, 33],
    ['', 26, 8],
    ['', 28, 22],
    ['', 26, 37],
    ['', 20, 17],
    ['', 20, 28],
  ], 180)
  player(b, ORANGE, '6', [17, 18])
  player(b, ORANGE, '6', [17, 27])
  addBall(b, 11, 16)
  pass(b, [10, 15], [17, 18])
  pass(b, [17, 18], [26, 28])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 19,
    orientation: 'portrait',
    description:
      'Positionsspiel 8 gegen 8 plus 2 Neutrale (die Doppelsechs, Orange) gegen einen Mittelfeldblock. Das Team in Ballbesitz baut im 2-4-4 von den Innenverteidigern auf und will in die Abschlusszone eindringen und eines der 4 Minitore treffen.\n' +
      'Die Linie zwischen Aufbau- und Abschlusszone gilt als Abseitslinie.\n' +
      'Coaching: stabile 2 + 2-Basis hinter dem Ball, versetzte Sechser, Spieler zwischen den Linien, Läufe hinter die Kette im richtigen Moment.',
  })
}

export function eightEightFourGoals(name: string): Drill {
  const area = { length: 45, width: 35 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const y of [9, 26]) {
    addGoal(b, 'minigoal', 45, y, 180, 2)
    addGoal(b, 'minigoal', 0, y, 0, 2)
  }
  team(b, NAVY_TEAM, [
    ['', 6, 8],
    ['', 6, 27],
    ['', 15, 17],
    ['', 22, 5],
    ['', 22, 30],
    ['', 30, 13],
    ['', 30, 23],
    ['', 39, 17],
  ])
  team(b, SKY, [
    ['', 12, 10],
    ['', 12, 25],
    ['', 20, 17],
    ['', 27, 8],
    ['', 27, 27],
    ['', 35, 11],
    ['', 35, 24],
    ['', 40, 30],
  ], 180)
  player(b, ORANGE, 'N', [22.5, -2.5])
  player(b, ORANGE, 'N', [22.5, 37.5])
  addBall(b, 15.8, 17.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 18,
    orientation: 'portrait',
    description:
      'Ballbesitz 8 gegen 8 plus 2 Neutrale (Orange, höchstens zwei Kontakte) mit 4 Minitoren. Das Team in Ballbesitz braucht 5 Pässe in Folge, dann darf es auf eines der Tore schießen.\n' +
      'Das verteidigende Team darf nach Ballgewinn sofort schießen. Nach Ballverlust sofort Gegenpressing.',
  })
}
