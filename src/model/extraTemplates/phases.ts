import { PITCH } from '../../field/dimensions'
import { addGoal, builder, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  BLUE,
  cone,
  FULL,
  GREEN,
  GREY,
  HALF,
  LANE_L,
  LANE_R,
  mark,
  pitchDrill,
  player,
  type Pt,
  rect,
  RED,
  SIDE_L,
  SIDE_R,
  team,
  text,
  WHITE,
  YELLOW,
} from './helpers'

// Phase of Play: pitch layouts for game situations with real positions (fields only, so
// teams can be lined up with the formations). Common set-ups from coaching sessions.

/** Outline of the playing area on the big pitch (from the own goal line to `end`). */
function playArea(b: Builder, end: number, y0 = 0, y1: number = PITCH.width): void {
  rect(b, 0, y0, end, y1, { locked: true })
}

function keeper(b: Builder, [x, y]: Pt, rotation = 0): void {
  player(b, YELLOW, 'TW', [x, y], { rotation })
}

const PHASE_MINI_GOALS = [14, 34, 54]

export function phaseTwoThirds(name: string): Drill {
  const b = builder(FULL)
  const end = 70
  playArea(b, end)
  mark(b, [[35, 0], [35, PITCH.width]])
  for (const y of PHASE_MINI_GOALS) addGoal(b, 'minigoal', end, y, 180, 2.5)
  keeper(b, [3, 34])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: '70 m × Feldbreite (2/3)',
    description:
      'Phase of Play auf zwei Dritteln des Feldes: großes Tor mit Torwart gegen drei Minitore an der 70-m-Linie.\n' +
      'Das Team am großen Tor baut aus dem Torwart auf und trifft in eines der Minitore; der Gegner presst und kontert aufs große Tor.\n' +
      'Mannschaften über „Aufstellen“ in ihre Formationen stellen.',
  })
}

export function phaseFiveLanes(name: string): Drill {
  const b = builder(FULL)
  const end = 60
  playArea(b, end)
  for (const y of [SIDE_L, LANE_L, LANE_R, SIDE_R]) mark(b, [[0, y], [end, y]])
  for (const y of PHASE_MINI_GOALS) addGoal(b, 'minigoal', end, y, 180, 2.5)
  keeper(b, [3, 34])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: '60 m × Feldbreite',
    description:
      'Etwas mehr als ein Halbfeld: großes Tor an einem Ende, drei Minitore am anderen, fünf Korridore der Länge nach (Flügel, Halbräume, Zentrum).\n' +
      'Für Spielaufbau mit Breite und Tiefe: Regeln je Korridor möglich (z. B. höchstens zwei Spieler in einem Korridor).',
  })
}

export function phaseEndZones(name: string): Drill {
  const b = builder(FULL)
  const start = 22.5
  const end = 82.5
  const zone = 9
  rect(b, start, 0, end, PITCH.width, { locked: true })
  for (const [x0, x1] of [
    [start, start + zone],
    [end - zone, end],
  ]) {
    rect(b, x0, 0, x1, PITCH.width, { fillColor: YELLOW, fillOpacity: 0.15, dashed: true, locked: true })
  }
  for (const y of PHASE_MINI_GOALS) {
    addGoal(b, 'minigoal', start, y, 0, 2.5)
    addGoal(b, 'minigoal', end, y, 180, 2.5)
  }
  keeper(b, [start + 4, 34])
  keeper(b, [end - 4, 34], 180)
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: '60 m × Feldbreite, Endzonen 9 m',
    description:
      'Etwas mehr als ein Halbfeld mit 9 m tiefen Endzonen und je drei Minitoren an beiden Enden. In jeder Endzone ein Torwart, der alle drei Tore schützt.\n' +
      'Die Linie zur Endzone ist die Abseitslinie. Zwei Teams in Grundordnung; z. B. erst nach 8 Pässen auf die Tore spielen.',
  })
}

export function phaseThreeQuarterNarrow(name: string): Drill {
  const b = builder(FULL)
  const end = 79
  playArea(b, end, SIDE_L, SIDE_R)
  for (const x of [20, 45, 65]) mark(b, [[x, SIDE_L], [x, SIDE_R]])
  addGoal(b, 'goal', end, 34, 180)
  keeper(b, [3, 34])
  keeper(b, [end - 3, 34], 180)
  const zoneLabels: [number, string][] = [
    [10, '20 m'],
    [32.5, '25 m'],
    [55, '20 m'],
  ]
  for (const [x, label] of zoneLabels) text(b, label, [x, SIDE_L - 2])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: '79 m × 40 m (Strafraumbreite)',
    description:
      'Drei Viertel der Feldlänge, aber nur so breit wie der Strafraum (40 m); Zonen nach 20 m, 25 m und 20 m. Tor mit Torwart an beiden Enden.\n' +
      'Für Spielaufbau über Torwart und Abwehr durch ein enges Zentrum; die Zonen legen fest, wer wo anfangs steht.',
  })
}

export function phaseEndZoneGates(name: string): Drill {
  const b = builder(FULL)
  const zone = 5.5
  for (const [x0, x1] of [
    [0, zone],
    [PITCH.length - zone, PITCH.length],
  ]) {
    rect(b, x0, 0, x1, PITCH.width, { fillColor: YELLOW, fillOpacity: 0.15, dashed: true, locked: true })
  }
  // Own end: one big gate as wide as the penalty area.
  cone(b, [zone, SIDE_L])
  cone(b, [zone, SIDE_R])
  // Far end: two small gates beside the penalty area.
  for (const y of [5, 11, 57, 63]) cone(b, [PITCH.length - zone, y])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: 'Großfeld, Endzonen 5,5 m',
    description:
      'Großfeld mit 5,5 m tiefen Endzonen an beiden Enden. Vorne führen zwei kleine Hütchentore neben dem Strafraum in die Endzone, hinten ein großes Tor so breit wie der Strafraum.\n' +
      'Gepunktet wird, wenn der Ball durch ein Tor gedribbelt oder gepasst und in der Endzone gestoppt wird. Die kleinen Tore belohnen Angriffe über außen, das große den Weg durchs Zentrum.',
  })
}

export function phaseRetreatLine(name: string): Drill {
  const b = builder(FULL)
  // A little in front of the halfway line, so the goals stay on the half pitch.
  const goalLine = 50
  for (const y of [17, 51]) addGoal(b, 'minigoal', goalLine, y, 180, 2.5)
  mark(b, [[goalLine - 4.5, 0], [goalLine - 4.5, PITCH.width]])
  text(b, 'Rückzugslinie', [goalLine - 6.5, 34])
  keeper(b, [3, 34])
  return pitchDrill(name, 'half', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: 'Halbfeld',
    description:
      'Halbfeld mit zwei Minitoren kurz vor der Mittellinie und einer Rückzugslinie etwa 4,5 m davor.\n' +
      'Das verteidigende Team (mit Torwart) spielt nach Ballgewinn aus der Abwehr heraus auf die Minitore; die Angreifer müssen sich nach Ballverlust erst hinter die Rückzugslinie zurückziehen, bevor sie wieder pressen.',
  })
}

export function phaseBackToBack(name: string): Drill {
  const b = builder(FULL)
  const start = 22.5
  const end = 82.5
  const third = PITCH.width / 3
  rect(b, start, 0, end, PITCH.width, { locked: true })
  // Middle channel for the neutral players.
  rect(b, start, third, end, 2 * third, { fillColor: WHITE, fillOpacity: 0.08, dashed: true, locked: true })
  // Two goals back to back on the halfway line: one opens to each half.
  addGoal(b, 'goal', HALF - 2, 34, 180)
  addGoal(b, 'goal', HALF + 2, 34, 0)
  keeper(b, [HALF, 28])
  player(b, GREY, 'N', [37, 34])
  player(b, GREY, 'N', [68, 34])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: null,
    fieldSize: '60 m × Feldbreite',
    description:
      'Zwei Tore Rücken an Rücken auf der Mittellinie, ein Torwart für beide. Zwei gleich große Teams, dazu zwei neutrale Spieler im mittleren Korridor.\n' +
      'Jedes Team greift das Tor an, das zu seiner Hälfte zeigt. Vor einem Tor muss der Ball über einen neutralen Spieler im Mittelkorridor laufen; das verteidigende Team muss drei Spieler in der Angriffshälfte lassen. Fördert Breite und Spielverlagerung.',
  })
}

export function phaseThreeTeams(name: string): Drill {
  const b = builder(FULL)
  keeper(b, [3, 34])
  team(b, BLUE, [
    ['', 12, 18],
    ['', 12, 50],
    ['', 22, 34],
    ['', 28, 8],
    ['', 28, 60],
    ['', 36, 34],
  ])
  team(b, RED, [
    ['', 19, 26],
    ['', 19, 42],
    ['', 30, 20],
    ['', 30, 48],
    ['', 41, 29],
    ['', 44, 40],
  ], 180)
  team(b, GREEN, [
    ['', 60, 14],
    ['', 60, 34],
    ['', 60, 54],
    ['', 72, 24],
    ['', 72, 44],
    ['', 84, 34],
  ], 180)
  text(b, 'Blau baut auf', [18, 66])
  text(b, 'Rot presst', [34, 2])
  text(b, 'Grün wartet', [72, 66])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'tactics',
    players: 19,
    fieldSize: 'Großfeld',
    description:
      'Ganzfeld mit drei Teams zu je sechs: Blau baut mit Torwart aus der eigenen Hälfte auf, Rot presst, Grün wartet in der anderen Hälfte.\n' +
      'Blau muss durch, um oder über Rot hinweg einen Spieler von Grün anspielen. Gelingt es, baut Grün von der anderen Seite gegen Rot auf; gewinnt Rot den Ball, wechselt Rot mit Blau die Rolle. Realistische Abstände und viele schnelle Läufe aus den echten Positionen.',
  })
}
