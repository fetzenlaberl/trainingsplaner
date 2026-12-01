import { PITCH } from '../../field/dimensions'
import { addBall, addCornerCones, addGoal, addItem, addOutline, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  areaDrill,
  BLACK,
  BLUE,
  cone,
  FULL,
  GREEN,
  HALF,
  mark,
  ORANGE,
  pass,
  pitchDrill,
  player,
  type Pt,
  PURPLE,
  rect,
  RED,
  run,
  team,
  WHITE,
  YELLOW,
} from './helpers'

// Small-sided games

export function squareOutside(name: string): Drill {
  const area = { length: 20, width: 20 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  team(b, BLUE, [
    ['2', 5, 6],
    ['3', 15, 5],
    ['4', 6, 15],
    ['5', 15, 14],
  ])
  team(b, ORANGE, [
    ['2', 10, 8],
    ['3', 7, 11],
    ['4', 13, 11],
    ['5', 10, 15],
  ])
  team(b, YELLOW, [
    ['N', 10, -2],
    ['N', 22, 10],
    ['N', 10, 22],
    ['N', -2, 10],
  ])
  addBall(b, 5.8, 7)
  pass(b, [5, 6], [15, 5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 12,
    description:
      'Ballbesitz 4 gegen 4 im Quadrat mit 4 neutralen Außenspielern (Gelb), die immer mit dem Team in Ballbesitz spielen.\n' +
      'Varianten: Kontakte der Außenspieler begrenzen, Punkt für 8 Pässe in Folge, nach Ballverlust sofort Gegenpressing.',
  })
}

export function squareFive(name: string): Drill {
  const area = { length: 22, width: 22 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  team(b, BLUE, [
    ['2', 5, 5],
    ['3', 17, 6],
    ['4', 11, 11],
    ['5', 5, 17],
    ['6', 17, 16],
  ])
  team(b, ORANGE, [
    ['2', 11, 4],
    ['3', 7, 10],
    ['4', 15, 11],
    ['5', 11, 18],
    ['6', 13, 15],
  ])
  addBall(b, 11.8, 11.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 10,
    description: 'Ballbesitz 5 gegen 5 im Quadrat ohne Tore. Punkt für 10 Pässe in Folge.\nSchwerpunkte: Freilaufen, Körperstellung, Spiel unter Druck.',
  })
}

export function squareTwoPlusTwo(name: string): Drill {
  const area = { length: 20, width: 20 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  team(b, BLUE, [
    ['2', 7, 7],
    ['3', 13, 13],
    ['4', -2, 10],
    ['5', 22, 10],
  ])
  team(b, RED, [
    ['2', 13, 7],
    ['3', 7, 13],
    ['4', 10, -2],
    ['5', 10, 22],
  ])
  addBall(b, 7.8, 7.8)
  pass(b, [-2, 10], [7, 7])
  pass(b, [7, 7], [13, 13])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 8,
    description:
      'Je Team 2 Spieler im Quadrat und 2 Außenspieler an gegenüberliegenden Seiten (Blau links/rechts, Rot oben/unten).\n' +
      'Punkt, wenn der Ball von einem Außenspieler über die Innenspieler zum anderen Außenspieler kommt.',
  })
}

export function twoHalves(name: string): Drill {
  const area = { length: 30, width: 20 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[0, 10], [30, 10]], 'solid')
  team(b, RED, [
    ['2', 6, 3],
    ['3', 23, 4],
  ])
  team(b, BLUE, [
    ['2', 5, 16],
    ['3', 24, 16],
  ])
  team(b, YELLOW, [
    ['A', 14, 6],
    ['A', 16, 14],
  ])
  addBall(b, 5.2, 15)
  pass(b, [5, 16], [24, 16])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'passing',
    players: 6,
    description:
      'In jeder Hälfte 2 gegen 1: Rot und Blau bekommen einen Punkt für 5 Pässe in Folge. Die Gelben verteidigen; erobern sie den Ball und dribbeln hinaus, bekommen sie den Punkt.\n' +
      'Coaching: Ist der Pass gut genug, damit der Mitspieler direkt spielen kann? Wann langsam, wann schnell?',
  })
}

export function sixGoals(name: string): Drill {
  const area = { length: 45, width: 32 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const [x, size] of [
    [7.5, 2],
    [22.5, 2.5],
    [37.5, 2],
  ]) {
    addGoal(b, 'minigoal', x, 0, 90, size)
    addGoal(b, 'minigoal', x, area.width, -90, size)
  }
  team(b, RED, [
    ['2', 6, 7],
    ['3', 16, 8],
    ['4', 26, 9],
    ['5', 36, 7],
    ['6', 11, 15],
    ['7', 30, 15],
  ])
  team(b, BLUE, [
    ['2', 8, 25],
    ['3', 18, 24],
    ['4', 28, 25],
    ['5', 38, 24],
    ['6', 20, 18],
    ['7', 36, 18],
  ])
  team(b, ORANGE, [
    ['N', 15, -2.5],
    ['N', 30, -2.5],
    ['N', 15, 34.5],
    ['N', 30, 34.5],
    ['N', -2.5, 16],
    ['N', 47.5, 16],
  ])
  addBall(b, 22.5, 16)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 18,
    description:
      'Gerichteter Ballbesitz 6 gegen 6 plus 6 Neutrale (Orange) mit einem Kontakt. Rot spielt auf die drei Tore unten, Blau auf die drei oben.\n' +
      'Tor in der Mitte = 2 Punkte, außen = 1 Punkt.\n' +
      'Mit Ball: Ist ein Tor zu, ein anderes suchen – kurze Verlagerungen auf den richtigen Fuß.\n' +
      'Gegen den Ball: Räume kontrollieren, mit Deckungsschatten Passwege schließen.',
  })
}

export function nineVsSix(name: string): Drill {
  const b = builder(FULL)
  addGoal(b, 'goal', 0, 34, 0)
  // Mini goals just inside the halfway line (the half pitch ends there).
  addGoal(b, 'minigoal', HALF - 2, 20, 180, 2.5)
  addGoal(b, 'minigoal', HALF - 2, 48, 180, 2.5)
  mark(b, [[0, 34], [HALF, 34]])
  player(b, GREEN, 'TW', [2.5, 34])
  team(b, BLUE, [
    ['2', 10, 28],
    ['3', 10, 40],
    ['4', 18, 22],
    ['5', 18, 46],
    ['6', 28, 34],
    ['7', 38, 34],
  ])
  team(b, RED, [
    ['2', 38, 60],
    ['3', 38, 40],
    ['4', 46, 50],
    ['6', 30, 46],
    ['7', 22, 62],
    ['8', 32, 56],
    ['9', 14, 54],
    ['10', 24, 50],
    ['11', 44, 64],
  ], 180)
  addBall(b, 46, 52)
  pass(b, [46, 50], [32, 56])
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'game',
    players: 16,
    fieldSize: 'Halbfeld',
    description:
      'Rot spielt 9 gegen 6 in einer Längshälfte und braucht 5 Pässe, bevor in die andere Hälfte verlagert und aufs Tor gespielt werden darf. Nach 10 Pässen zählt ein Tor auch direkt aus der eigenen Hälfte.\n' +
      'Blau erobert den Ball und kontert auf die zwei Minitore an der Mittellinie.\n' +
      'Mit Ball: ständig anbieten, nach 5 Pässen schnell verlagern und abschließen, bevor der Gegner verschiebt.',
  })
}

export function fourRondos(name: string): Drill {
  const area = { length: 30, width: 30 }
  const b = builder(area)
  for (const [cx, cy] of [
    [8, 8],
    [22, 8],
    [8, 22],
    [22, 22],
  ]) {
    rect(b, cx - 6, cy - 6, cx + 6, cy + 6, { dashed: true, pattern: 'dashed' })
    player(b, RED, '', [cx - 4, cy - 4])
    player(b, RED, '', [cx + 4, cy - 4])
    player(b, RED, '', [cx, cy + 4.5])
    player(b, BLUE, '', [cx, cy])
  }
  addBall(b, 4.8, 4.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'warmup',
    players: 16,
    fieldSize: '4 × 12 × 12 m',
    description:
      '4 Rondos 3 gegen 1 nebeneinander, 3 × 2 Minuten, Verteidiger regelmäßig wechseln.\n' +
      'Coaching: Qualität der Ballannahme, Passschärfe, offene Körperstellung, Ball mit dem Körper schützen.',
  })
}

export function tenVsSix(name: string): Drill {
  const area = { length: 44, width: 32 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  team(b, BLUE, [
    ['1', 2.5, 16],
    ['2', 10, 3],
    ['5', 10, 29],
    ['3', 22, 3],
    ['4', 22, 29],
    ['6', 16, 16],
    ['8', 26, 10],
    ['10', 26, 22],
    ['7', 38, 5],
    ['11', 38, 27],
  ])
  team(b, RED, [
    ['', 14, 10],
    ['', 14, 22],
    ['', 22, 16],
    ['', 30, 13],
    ['', 30, 19],
    ['', 36, 16],
  ], 180)
  addBall(b, 3.4, 17)
  pass(b, [2.5, 16], [10, 3])
  pass(b, [10, 3], [26, 10])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 16,
    description:
      'Ballbesitz 10 gegen 6, 4 × 4 Minuten, die 6 Verteidiger wechseln. Das Team in Ballbesitz stellt sich in seiner Grundordnung auf (z. B. 4-3-3).\n' +
      'Coaching: um den Gegner herum und durch ihn hindurch spielen, Druck anlocken, Technik bei Annahme und Pass.',
  })
}

export function possessionThreeVsTwo(name: string): Drill {
  const area = { length: 50, width: 35 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[34, 0], [34, 35]], 'dashed')
  addGoal(b, 'goal', 50, 17.5, 180, 0.7)
  player(b, RED, 'TW', [48.5, 17.5], { rotation: 180 })
  team(b, BLUE, [
    ['2', 6, 6],
    ['3', 6, 29],
    ['4', 14, 17.5],
    ['5', 22, 5],
    ['6', 22, 30],
    ['7', 28, 17.5],
    ['9', 42, 17.5],
  ], 0)
  team(b, RED, [
    ['', 12, 11],
    ['', 12, 24],
    ['', 22, 14],
    ['', 22, 21],
    ['', 39, 12],
    ['', 39, 23],
  ], 180)
  addBall(b, 6.8, 7)
  pass(b, [6, 6], [22, 5])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 14,
    orientation: 'portrait',
    description:
      'Ballbesitz 6 gegen 4 in der großen Zone; nach mindestens 5 Pässen darf in die Angriffszone gespielt werden. Zwei Spieler laufen nach – 3 gegen 2 aufs Tor.\n' +
      '2 × 8 Minuten. Coaching: Spiel unter Druck, Linien überspielen.',
  })
}

export function buildUpTwoGoals(name: string): Drill {
  const b = builder(FULL)
  // Top line a little in front of the halfway line, so the coach behind it stays on the half pitch.
  const top = 46
  mark(b, [[top, 0], [top, PITCH.width]], 'solid')
  for (const y of [10.4, 34, 57.6]) mark(b, [[0, y], [top, y]])
  for (const x of [19.5, 39]) mark(b, [[x, 0], [x, PITCH.width]])
  addGoal(b, 'minigoal', top, 10, 180, 2.5)
  addGoal(b, 'minigoal', top, 58, 180, 2.5)
  team(b, RED, [
    ['1', 5, 29],
    ['5', 20, 13],
    ['6', 19, 40],
    ['4', 34, 21],
    ['2', 28, 59],
    ['8', 39, 39],
    ['3', 36, 1],
  ])
  addItem(b, 'coach', top + 3, 34, { label: 'TR', size: 1.3 })
  addItem(b, 'coach', -1.5, 17, { label: 'TR', size: 1.3 })
  for (const p of [
    [top + 3, 37],
    [top + 2, 38.5],
    [-2.5, 19],
    [-1.5, 20.5],
    [-3, 21],
  ] as Pt[]) {
    addBall(b, p[0], p[1])
  }
  addBall(b, 31, 17)
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'tactics',
    players: 7,
    fieldSize: '46 m × Feldbreite',
    description:
      'Spielaufbau aus dem 4-2-3-1: Torwart, Viererkette, Doppelsechs. Die Trainer spielen Bälle ein (vom Tor oder von der Seite).\n' +
      'Ziel: über die Zonen herausspielen und eines der zwei Minitore treffen. Später Gegenspieler dazu.',
  })
}

export function channels231(name: string): Drill {
  const area = { length: 50, width: 40 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const y of [12, 28]) mark(b, [[0, y], [50, y]])
  addGoal(b, 'goal', 0, 20, 0, 0.6)
  addGoal(b, 'goal', 50, 20, 180, 0.6)
  player(b, YELLOW, 'TW', [2, 20])
  player(b, BLUE, 'TW', [48, 20], { rotation: 180 })
  team(b, YELLOW, [
    ['2', 11.4, 5.5],
    ['3', 10.2, 31.2],
    ['4', 25.7, 2.3],
    ['6', 23.6, 24.1],
    ['5', 25.7, 37.7],
    ['9', 39.4, 20],
  ])
  team(b, BLUE, [
    ['2', 38.9, 15.3],
    ['3', 40.5, 27.9],
    ['4', 25.4, 13.9],
    ['6', 25.8, 22.5],
    ['5', 26.8, 32.3],
    ['9', 13.4, 20.6],
  ], 180)
  addBall(b, 3.5, 21)
  pass(b, [2, 20], [25.7, 2.3])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 14,
    orientation: 'portrait',
    fieldSize: '50–60 × 30–40 m',
    description:
      'Spielform, beide Teams im 2-3-1, drei Längskorridore. Gegen den Ball darf ein Team nur zwei der drei Korridore besetzen, mit Ball muss es alle drei besetzen.\n' +
      'So lohnt sich die Verlagerung um den Gegner herum. Coaching: Anbieten, Abstände, hohes Balltempo, erkennen wann und wie verlagert wird.',
  })
}

export function overloadHalves(name: string): Drill {
  const area = { length: 40, width: 25 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[20, 0], [20, 25]])
  for (const x of [10, 30]) {
    addGoal(b, 'minigoal', x, 0, 90, 2)
    addGoal(b, 'minigoal', x, 25, -90, 2)
  }
  team(b, YELLOW, [
    ['', 10, 2.2],
    ['', 2, 11.6],
    ['', 17.8, 12.3],
    ['', 10, 22.8],
    ['', 35, 14.9],
  ])
  team(b, BLUE, [
    ['', 10.9, 8.6],
    ['', 8.3, 16.7],
    ['', 36.9, 13],
  ], 180)
  player(b, GREEN, 'S', [-2.7, 12.3])
  player(b, GREEN, 'S', [42.8, 8.3])
  addBall(b, 4, 15)
  run(b, [[10, 2.2], [22, 2.2]], 'solid')
  run(b, [[10, 22.8], [22, 22.8]], 'solid')
  pass(b, [17.8, 12.3], [35, 14.9])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 10,
    description:
      'Überladen, um zu isolieren: Gelb (5) hält den Ball in einer Hälfte für 5 Pässe, verlagert dann in die andere Hälfte und schießt auf eines der Minitore.\n' +
      'Blau (3) schickt zwei ins Pressing, einer bleibt in der anderen Hälfte. Nach Ballgewinn auf die Minitore. Zwei Unterstützer (Grün) helfen dem Team in Ballbesitz.',
  })
}

export function fivePlusKeeperVsSix(name: string): Drill {
  const area = { length: 40, width: 40 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[20, 0], [20, 40]], 'solid')
  for (const y of [10.6, 28.9]) mark(b, [[0, y], [40, y]])
  addGoal(b, 'goal', 0, 20, 0, 0.7)
  for (const y of [6.5, 20, 33.5]) addGoal(b, 'minigoal', 40, y, 180, 2)
  team(b, BLACK, [
    ['IV', 36, 20],
    ['6', 29.8, 8.7],
    ['6', 26.7, 35.8],
    ['10', 18.3, 9.2],
    ['10', 18.9, 33.6],
    ['ST', 15.4, 20.4],
  ], 180)
  team(b, RED, [
    ['TW', 1.8, 22],
    ['6', 11.6, 15.1],
    ['6', 13.6, 27.1],
    ['10', 21.4, 15.1],
    ['10', 22.1, 27.4],
    ['ST', 31.4, 22.6],
  ])
  addBall(b, 35, 23)
  pass(b, [36, 20], [29.8, 8.7])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 12,
    orientation: 'portrait',
    description:
      'Positionsspiel 5 + Torwart gegen 6: Schwarz beginnt mit Ball und will aufs große Tor treffen. Rot verteidigt in Unterzahl kompakt im 2-2-1 und hat nach Ballgewinn 8 Sekunden, um eines der 3 Minitore zu treffen.\n' +
      'Größer: 8 + TW gegen 11 im 3-2-2-1, 10 Sekunden zum Kontern.\n' +
      'Coaching: Abstand zwischen den Linien 8–12 m, Zentrum schützen, auf die Flügel lenken, als Einheit verschieben.',
  })
}

export function eightVsEight(name: string): Drill {
  const area = { length: 45, width: 32 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  for (const y of [4.3, 16, 27.7]) {
    addGoal(b, 'minigoal', 45, y, 180, 2)
    addGoal(b, 'minigoal', 0, y, 0, 2)
  }
  team(b, BLACK, [
    ['IV', 39.8, 16],
    ['IV', 35.3, 7.2],
    ['IV', 35.3, 25.2],
    ['6', 24, 12.8],
    ['6', 24, 21.5],
    ['10', 19, 5.8],
    ['10', 13.3, 21.7],
    ['ST', 12.3, 10],
  ], 180)
  team(b, RED, [
    ['ST', 35.2, 14.4],
    ['10', 29.4, 4.9],
    ['10', 28.2, 26.2],
    ['6', 20, 10.8],
    ['6', 20, 19],
    ['IV', 11.1, 5.2],
    ['IV', 9.8, 27.1],
    ['IV', 5.8, 16.7],
  ])
  addBall(b, 30.5, 6.5)
  pass(b, [5.8, 16.7], [11.1, 5.2])
  pass(b, [11.1, 5.2], [20, 10.8])
  pass(b, [20, 19], [35.2, 14.4])
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 16,
    orientation: 'portrait',
    description:
      'Spielform 8 gegen 8, beide Teams im 3-2-3, je drei Minitore. Abseits ab der gegnerischen Hälfte.\n' +
      'Ziel: Zusammenspiel von Dreierkette, Doppelsechs, Zehnern und Stürmer, zentral gegen den Mittelfeldblock vorankommen.\n' +
      'Coaching: den dritten Mann finden, Druck anlocken, vertikal spielen, Läufe hinter die Kette.',
  })
}

export function centralBuildUp(name: string): Drill {
  const area = { length: 55, width: 40 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[50, 0], [50, 40]], 'solid')
  mark(b, [[15.6, 0], [15.6, 40]], 'solid')
  mark(b, [[10.4, 0], [0, 11]], 'solid')
  mark(b, [[10.4, 40], [0, 29]], 'solid')
  for (const y of [11, 29]) mark(b, [[0, y], [50, y]])
  mark(b, [[32.7, 0], [32.7, 40]])
  addGoal(b, 'goal', 0, 20, 0, 0.7)
  for (const y of [5.4, 15.3, 24.6, 34.6]) addGoal(b, 'minigoal', 50, y, 180, 2)
  team(b, ORANGE, [
    ['1', 2.4, 20.3],
    ['5', 10.2, 7.4],
    ['4', 10.2, 33.9],
    ['6', 18.6, 19.7],
    ['8', 21.3, 6.6],
    ['10', 21.8, 31.7],
    ['11', 35.4, 3.8],
    ['9', 37.7, 19.9],
    ['7', 35.2, 36.3],
  ])
  team(b, BLACK, [
    ['4', 43.1, 22.2],
    ['5', 41, 11],
    ['6', 36.8, 29.3],
    ['7', 27, 8.6],
    ['8', 28.2, 21.7],
    ['10', 26.6, 33.7],
    ['11', 16.1, 24.6],
    ['9', 11.6, 16.3],
  ], 180)
  addBall(b, 4, 19)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 17,
    orientation: 'portrait',
    description:
      'Zentraler Spielaufbau 8 + Torwart gegen 8: Orange baut vom Torwart auf und will über das Zentrum eines der 4 Minitore treffen. Schwarz presst und kontert nach Ballgewinn aufs große Tor.\n' +
      'Die schrägen Linien begrenzen den Raum neben dem Tor, damit der Aufbau zentral beginnt.',
  })
}

// ---------------------------------------------------------------------------------------
// More small-sided games

export function thirdManAttackDefence(name: string): Drill {
  const area = { length: 35, width: 35 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  rect(b, 29, 10, 35, 25)
  addGoal(b, 'goal', 35, 17.5, 180, 0.7)
  addGoal(b, 'minigoal', 0, 9, 0, 2)
  addGoal(b, 'minigoal', 0, 26, 0, 2)
  player(b, YELLOW, 'TW', [33.5, 17.5], { rotation: 180 })
  team(b, RED, [
    ['', 5, 4],
    ['', 4, 23],
  ])
  team(b, BLUE, [
    ['', 3, 13],
    ['', 17, 8],
    ['', 9, 33],
  ])
  player(b, GREEN, 'N', [-2, 17.5])
  player(b, GREEN, 'N', [17, 17.5])
  team(b, YELLOW, [
    ['', 16, 4],
    ['', 21, 10],
    ['', 17, 14],
    ['', 22, 19],
    ['', 18, 24],
    ['', 25, 13],
  ], 180)
  addBall(b, 3.8, 13.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 14,
    fieldSize: 'ca. 35 × 35 m',
    description:
      '8 Angreifer (Rot, Blau, Grün) gegen 6 Verteidiger und einen Torwart (Gelb). Rot spielt nur zu Blau, Blau nur zu Rot, Grün (einer innen, einer außen) zu allen.\n' +
      'Die Angreifer wollen aufs große Tor treffen, Gelb kontert nach Ballgewinn auf die zwei Minitore.\n' +
      'Punkte: Tor = 1, nach Vorlage oder Direktabschluss = 2, beides = 3. Coaching: Bewegung des dritten Mannes, den nächsten Pass erkennen, Timing.',
  })
}

export function pressingThirds(name: string): Drill {
  const area = { length: 45, width: 25 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[5, 0], [5, 25]], 'solid')
  mark(b, [[40, 0], [40, 25]], 'solid')
  mark(b, [[16.8, 0], [16.8, 25]])
  mark(b, [[28.5, 0], [28.5, 25]])
  addGoal(b, 'goal', 0, 12.5, 0, 0.5)
  addGoal(b, 'goal', 45, 12.5, 180, 0.5)
  player(b, GREEN, 'TW', [1.5, 12.5])
  player(b, GREEN, 'TW', [43.5, 12.5], { rotation: 180 })
  const at = (px: number, py: number): [number, number] => [(px - 963) / 7.87, (py - 1272) / 8.12]
  team(b, BLUE, [
    ['', ...at(1047, 1325)],
    ['', ...at(1083, 1378)],
    ['', ...at(1023, 1407)],
    ['', ...at(1047, 1443)],
  ])
  team(b, RED, [
    ['', ...at(1039, 1397)],
    ['', ...at(1081, 1413)],
    ['', ...at(1159, 1360)],
    ['', ...at(1157, 1408)],
  ], 180)
  team(b, YELLOW, [
    ['', ...at(1213, 1329)],
    ['', ...at(1244, 1352)],
    ['', ...at(1203, 1389)],
    ['', ...at(1240, 1444)],
  ], 180)
  addBall(b, 11.5, 16)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 14,
    fieldSize: 'ca. 45 × 25 m',
    description:
      'Feld in drei Drittel, dazu je ein Torraum mit Torwart. Blau und Gelb halten den Ball in ihrem Drittel und verlagern übers Mitteldrittel zum anderen Team. Rot presst mit zwei Spielern im Ballbesitz-Drittel, zwei warten in der Mitte.\n' +
      'Erobert Rot den Ball, greift es das Tor an, auf das es schaut (4 gegen 4 gegen das Team, das den Ball verloren hat).\n' +
      'Punkte: gelungene Verlagerung = 1, Ballgewinn und Tor = 3.',
  })
}

export function halfSpaceEndZones(name: string): Drill {
  const area = { length: 45, width: 35 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  rect(b, 0, 0, 10, 35, { color: RED, fillColor: RED, fillOpacity: 0.25 })
  rect(b, 35, 0, 45, 35, { color: RED, fillColor: RED, fillOpacity: 0.25 })
  for (const y of [6.7, 10.4, 24.6, 28.3]) mark(b, [[10, y], [35, y]])
  const at = (px: number, py: number): [number, number] => [(px - 1440) / 7.49, (py - 1222) / 7.49]
  team(b, BLUE, [
    ['', ...at(1580, 1250)],
    ['', ...at(1627, 1287)],
    ['', ...at(1540, 1350)],
    ['', ...at(1623, 1361)],
    ['', ...at(1675, 1358)],
    ['', ...at(1645, 1449)],
  ])
  team(b, YELLOW, [
    ['', ...at(1673, 1282)],
    ['', ...at(1642, 1318)],
    ['', ...at(1583, 1342)],
    ['', ...at(1681, 1326)],
    ['', ...at(1693, 1378)],
    ['', ...at(1642, 1395)],
  ], 180)
  addBall(b, ...([at(1627, 1287)[0] + 0.8, at(1627, 1287)[1] + 0.8] as [number, number]))
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 12,
    description:
      'Endzonen-Spiel: Jedes Team greift eine 10 m tiefe Endzone an. Die Halbräume sind im Mittelfeld markiert. Verteidiger dürfen erst in die Endzone, wenn der Pass gespielt ist.\n' +
      'Punkte: in die Endzone dribbeln = 1, Steilpass in die Endzone = 2, Steilpass aus einem Halbraum in die Endzone = 3.\n' +
      'Coaching: Timing und Winkel der Läufe, Läufe in den toten Winkel, Halbräume nutzen.',
  })
}

export function runsInBehind(name: string): Drill {
  const area = { length: 30, width: 20 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[15, 0], [15, 20]])
  const at = (px: number, py: number): [number, number] => [(px - 25) / 13.57, (py - 247) / 13]
  team(b, BLUE, [
    ['', ...at(182, 302)],
    ['', ...at(127, 336)],
    ['', ...at(58, 434)],
    ['', ...at(186, 459)],
  ])
  team(b, YELLOW, [
    ['', ...at(108, 319)],
    ['', ...at(156, 342)],
    ['', ...at(206, 386)],
    ['', ...at(168, 419)],
  ], 180)
  player(b, RED, 'N', at(154, 401))
  player(b, RED, 'N', [8.2, -1.8])
  player(b, RED, 'N', [8.2, 21.8])
  run(b, [at(182, 302), [19.5, 5]], 'dashed', WHITE)
  pass(b, at(154, 401), [19, 5.5], 'solid')
  addBall(b, ...at(132, 350))
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 11,
    description:
      '4 gegen 4 plus 3 Neutrale (Rot: einer innen, zwei außen auf den Längsseiten). Beide Teams spielen in einer Hälfte; das Team in Ballbesitz will mit einem Steilpass in die andere Hälfte verlagern, den ein Mitspieler hinter der Linie annimmt.\n' +
      'Danach wechseln alle in die neue Hälfte. Die Mittellinie gilt als Abseitslinie.\n' +
      'Coaching: gerade Pässe für diagonale Läufe und umgekehrt, Timing, Weg des Passes.',
  })
}

export function buildUpRedZone(name: string): Drill {
  const area = { length: 55, width: 45 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[0, 8], [6, 0]], 'solid')
  mark(b, [[0, 37], [6, 45]], 'solid')
  rect(b, 46, 13, 55, 32)
  rect(b, 8.5, 13.9, 28.2, 30.9, { color: RED, dashed: true, pattern: 'dashed' })
  addGoal(b, 'minigoal', 15.6, 13.9, -90, 1.6)
  addGoal(b, 'minigoal', 15.6, 30.9, 90, 1.6)
  addGoal(b, 'minigoal', 8.5, 22.3, 180, 1.6)
  addGoal(b, 'minigoal', 28.2, 22.3, 0, 1.6)
  addGoal(b, 'minigoal', 33.6, 0, 90, 2)
  addGoal(b, 'minigoal', 33.6, 45, -90, 2)
  addGoal(b, 'goal', 55, 22.5, 180, 0.7)
  player(b, BLUE, 'TW', [53.5, 22.5], { rotation: 180 })
  team(b, BLUE, [
    ['', 26.7, 3],
    ['', 24.7, 10],
    ['', 5.6, 19.6],
    ['', 12, 24],
    ['', 20, 26],
    ['', 33, 21],
    ['', 40, 12],
    ['', 40, 34],
    ['', 30, 42],
  ])
  team(b, YELLOW, [
    ['', 22, 6],
    ['', 6, 16],
    ['', 14, 18],
    ['', 23, 19],
    ['', 19, 31],
    ['', 31, 26],
    ['', 37, 28],
  ], 180)
  addBall(b, 25.5, 4)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 17,
    description:
      'Aufbauspiel 9 gegen 7: Blau beginnt mit Ball und greift die Minitore in der roten Zone an, die nach außen zeigen. Gelb erobert den Ball und greift die beiden Flügel-Minitore oder das große Tor mit Torwart an.\n' +
      'Blau darf sich frei bewegen, auch durch die rote Zone. Abseits gilt, wenn Gelb in Ballbesitz ist.\n' +
      'Punkte Blau: Tor = 1, nach Vorlage aus der roten Zone = 2. Punkte Gelb: Flügeltor = 1, großes Tor = 4.',
  })
}

export function centreBackGame(name: string): Drill {
  const area = { length: 55, width: 40 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[18, 0], [18, 40]], 'solid')
  mark(b, [[18, 20], [55, 20]])
  addGoal(b, 'goal', 0, 20, 0, 0.6)
  addGoal(b, 'goal', 55, 20, 180, 0.6)
  player(b, BLUE, 'TW', [1.5, 20])
  player(b, YELLOW, 'TW', [53.5, 20], { rotation: 180 })
  team(b, BLUE, [
    ['IV', 7, 6],
    ['IV', 7, 34],
    ['', 30, 8],
    ['', 34, 30],
    ['', 42, 14],
    ['', 46, 27],
    ['', 24, 18],
  ])
  team(b, YELLOW, [
    ['', 12, 13],
    ['', 14, 27],
    ['', 28, 26],
    ['', 34, 12],
    ['', 40, 22],
    ['', 47, 9],
    ['', 23, 33],
  ], 180)
  addBall(b, 7.8, 6.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'tactics',
    players: 16,
    orientation: 'portrait',
    description:
      'Spiel für Innenverteidiger, 8 gegen 8 mit Torhütern. Jedes Spiel beginnt im unteren Drittel: Torwart und zwei Innenverteidiger gegen zwei Gelbe (2 + TW gegen 2) – der Ball soll ins obere Feld.\n' +
      'Lässt sich ein blauer Mittelfeldspieler fallen, darf ihm ein Gelber folgen. Ist der Ball im oberen Feld, ist das Spiel frei.\n' +
      'Punkte Gelb: Ball im unteren Drittel erobert oder erster Spieler oben kann den Ball nicht halten = 1.',
  })
}

export function buildUpVsPress(name: string): Drill {
  const b = builder(FULL)
  rect(b, 38, 0, 50, 12, { dashed: true, pattern: 'dashed' })
  rect(b, 38, 56, 50, 68, { dashed: true, pattern: 'dashed' })
  player(b, BLUE, '1', [2.5, 34])
  team(b, BLUE, [
    ['4', 11, 23],
    ['5', 11, 45],
    ['3', 20, 5],
    ['2', 20, 63],
    ['6', 22, 34],
    ['8', 32, 26],
  ])
  team(b, YELLOW, [
    ['9', 16, 34],
    ['10', 24, 22],
    ['7', 28, 50],
    ['11', 44, 6],
    ['8', 44, 62],
  ], 180)
  addBall(b, 4, 35)
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'tactics',
    players: 12,
    description:
      'Spielaufbau gegen Pressing: Blau baut mit Torwart, Viererkette und Sechsern auf, Gelb presst mit drei Spielern; je ein Gelber wartet in den Seitenzonen.\n' +
      'Ziel Blau: einen Spieler in einer Seitenzone anspielen oder über die Mittellinie dribbeln. Gelb kontert nach Ballgewinn aufs Tor.',
  })
}

export function buildUpToMidfield(name: string): Drill {
  const b = builder(FULL)
  rect(b, 20, 12, 44, 56, { dashed: true, pattern: 'dashed' })
  for (const p of [
    [20, 12],
    [44, 12],
    [20, 56],
    [44, 56],
  ] as Pt[]) {
    cone(b, p)
  }
  addGoal(b, 'minigoal', 46, 18, 180, 2)
  addGoal(b, 'minigoal', 46, 50, 180, 2)
  player(b, PURPLE, '1', [2.5, 34])
  team(b, BLUE, [
    ['2', 14, 60],
    ['3', 14, 8],
    ['4', 10, 26],
    ['5', 10, 42],
    ['6', 26, 32],
    ['7', 38, 48],
  ])
  team(b, RED, [
    ['11', 32, 40],
    ['12', 30, 24],
    ['13', 38, 30],
  ], 180)
  addItem(b, 'coach', 2, 52, { label: 'TR', size: 1.3 })
  addBall(b, 2.5, 54)
  addBall(b, 3.5, 54.5)
  addBall(b, 4, 35)
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'tactics',
    players: 10,
    description:
      'Verbindung vom Aufbau ins Mittelfeld: Torwart und Abwehr spielen in die Zone, in der der Sechser und ein Achter gegen drei Rote freie Räume suchen.\n' +
      'Ziel: aus der Zone heraus auf eines der zwei Minitore spielen. Rot kontert nach Ballgewinn aufs große Tor. Der Trainer spielt neue Bälle ein.',
  })
}

export function counterThreePhases(name: string): Drill {
  const area = { length: 50, width: 40 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  mark(b, [[25, 0], [25, 40]], 'solid')
  addGoal(b, 'goal', 0, 20, 0, 0.6)
  addGoal(b, 'goal', 50, 20, 180, 0.6)
  player(b, WHITE, 'TW', [1.5, 20])
  player(b, WHITE, 'TW', [48.5, 20], { rotation: 180 })
  team(b, BLUE, [
    ['10', 53, 6],
    ['7', 52, 34],
    ['9', 35, 28],
  ], 180)
  team(b, YELLOW, [
    ['7', -2, 10],
    ['10', -3, 14],
    ['9', -2, 30],
  ])
  addBall(b, 51.5, 8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 8,
    orientation: 'portrait',
    description:
      'Konter in 3 Phasen: Phase 1 – zwei Blaue starten von oben und greifen gegen einen Verteidiger an (2 gegen 1).\n' +
      'Phase 2 – nach Abschluss oder Ballgewinn kontern drei Gelbe sofort in die andere Richtung (3 gegen 2).\n' +
      'Phase 3 – der nächste Konter mit allen Spielern auf dem Feld. Schnell umschalten, mit wenigen Kontakten zum Tor.',
  })
}

export function waveTransitions(name: string): Drill {
  const area = { length: 36, width: 24 }
  const b = builder(area)
  addOutline(b, area)
  addCornerCones(b, area)
  addGoal(b, 'goal', 0, 12, 0, 0.5)
  addGoal(b, 'goal', 36, 12, 180, 0.5)
  player(b, YELLOW, 'TW', [1.5, 12])
  player(b, YELLOW, 'TW', [34.5, 12], { rotation: 180 })
  for (const x of [30, 33]) addItem(b, 'pole', x, -2.5, { size: 1 })
  team(b, ORANGE, [
    ['', 18, 6],
    ['', 15, 12],
    ['', 22, 15],
  ])
  team(b, BLUE, [
    ['', 13, 9],
    ['', 20, 9],
    ['', 23, 19],
  ], 180)
  addBall(b, 15.7, 12.8)
  return areaDrill(name, area, b, {
    area: 'drill',
    category: 'game',
    players: 8,
    orientation: 'portrait',
    description:
      'Wellen mit Umschalten: 2 gegen 0 → 2 gegen 2 → 2 gegen 3 → 3 gegen 3. Nach jedem Abschluss kommt sofort die nächste Welle ins Feld.\n' +
      'Variante: Ein Spieler dribbelt außen durch die Stangen und flankt, der andere schließt ab.',
  })
}

export function highPressFull(name: string): Drill {
  const b = builder(FULL)
  for (const y of [10, 34, 58]) addGoal(b, 'minigoal', 58, y, 180, 2.5)
  player(b, YELLOW, 'TW', [103, 34], { rotation: 180 })
  team(b, WHITE, [
    ['IV', 92, 24],
    ['IV', 92, 44],
    ['AV', 86, 6],
    ['AV', 86, 62],
    ['6', 80, 34],
    ['8', 72, 22],
    ['10', 72, 46],
  ], 180)
  team(b, RED, [
    ['9', 90, 34],
    ['11', 86, 16],
    ['7', 86, 52],
    ['10', 78, 40],
    ['8', 70, 30],
    ['6', 64, 38],
  ])
  addItem(b, 'coach', 54, 1, { label: 'TR', size: 1.3 })
  addItem(b, 'coach', 54, 67, { label: 'TR', size: 1.3 })
  addBall(b, 101.5, 35)
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: 14,
    description:
      'Hohes Pressing: Weiß baut vom Torwart auf und will durch ein Minitor in der eigenen Hälfte dribbeln oder passen. Rot presst früh, lenkt das Spiel auf eine Seite und schließt nach Ballgewinn schnell aufs große Tor ab.\n' +
      'Die Trainer an der Mittellinie spielen neue Bälle ein.',
  })
}
