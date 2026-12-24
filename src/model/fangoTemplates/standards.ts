import {
  BLUE,
  FULL,
  GREEN,
  HALF,
  mark,
  pass,
  player,
  type Pt,
  rect,
  RED,
  run,
  team,
  text,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addBall, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { corner, flight, full, half, keeper, MID_Y, note, shot } from './helpers'

// Set pieces

export function kickOff(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['2', 33, 60],
    ['4', 30, 42],
    ['5', 30, 26],
    ['3', 33, 8],
    ['6', 42, 34],
    ['8', 47, 24],
    ['10', 47, 44],
    ['11', 51, 5],
    ['7', 51, 63],
    ['9', 52, 34.8],
  ])
  keeper(b, [4, 34])
  team(b, RED, [
    ['9', 61, 30],
    ['10', 61, 40],
    ['7', 66, 8],
    ['8', 66, 26],
    ['6', 66, 42],
    ['11', 66, 60],
    ['2', 79, 9],
    ['5', 78, 27],
    ['4', 78, 41],
    ['3', 79, 59],
  ], 180)
  keeper(b, [101, 34], GREEN)
  addBall(b, HALF, MID_Y)
  pass(b, [52.5, 34], [43, 34], 'solid', 1)
  flight(b, [[42, 34], [62, 16], [76, 7]], YELLOW, 2)
  run(b, [[51, 5], [74, 6]], 'dashed')
  run(b, [[52, 35], [72, 29]], 'dashed')
  run(b, [[51, 63], [70, 52]], 'dashed')
  run(b, [[47, 24], [60, 20]], 'dashed')
  note(b, 'Anstoß zurück, dann langer Ball hinter die Kette', [90, 34])
  return full(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 22,
    description:
      'Anstoß-Variante: Der Stürmer legt zurück auf den Sechser, der spielt sofort den langen Ball diagonal hinter die Abwehrkette.\n' +
      'Linker Flügel, Stürmer und rechter Flügel starten mit dem Anstoß in die Tiefe, der Achter rückt für den zweiten Ball nach.',
  })
}

export function cornerDefZone(name: string): Drill {
  const b = builder(FULL)
  rect(b, 2, 22, 9, 46, { color: GREEN, fillColor: GREEN, fillOpacity: 0.25, label: 'Raumdeckung' })
  team(b, BLUE, [
    ['', 5.5, 25],
    ['', 5.5, 30],
    ['', 5.5, 35],
    ['', 5.5, 40],
    ['', 5.5, 44.5],
    ['', 1.5, 41.5],
    ['', 9.5, 31],
    ['', 10.5, 38],
    ['', 18, 34],
  ])
  keeper(b, [1.2, 34])
  player(b, BLUE, '', [38, 44])
  team(b, RED, [
    ['', 11, 29],
    ['', 12, 36.5],
    ['', 8, 47],
    ['', 14, 42],
    ['', 20, 30],
  ], 180)
  player(b, RED, '', [0, 67.5])
  addBall(b, 0.6, 66.8)
  flight(b, [[0.6, 66.5], [9, 52], [6, 36]])
  text(b, 'Manndeckung', [12, 24], 0.55)
  note(b, 'Entlastungs- bzw. Umschaltspieler', [22, 40])
  text(b, 'Konter', [42, 44], 0.5)
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 17,
    description:
      'Defensiver Eckball gemischt: Fünf Spieler decken den Raum auf der Höhe des Fünfmeterraums (grüne Zone), einer steht am kurzen Pfosten.\n' +
      'Zwei Manndecker übernehmen die kopfballstärksten Gegner. Ein Spieler sichert den Rückraum am Strafraum, einer bleibt für den Konter vorne.',
  })
}

export function cornerAttack(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['1', 99, 38],
    ['2', 98, 29],
    ['3', 93, 35],
    ['4', 88, 41],
    ['5', 101, 62],
    ['6', 84, 30],
  ])
  player(b, BLUE, '', [105, 68])
  team(b, WHITE, [
    ['', 100, 31],
    ['', 99.5, 36],
    ['', 99.5, 41],
    ['', 95, 31],
    ['', 94, 39],
    ['', 103.8, 40],
  ], 0)
  keeper(b, [104, 34], GREEN)
  addBall(b, 104.6, 67.5)
  flight(b, [[104.6, 67], [97, 52], [98, 31]])
  pass(b, [104.6, 67.5], [101.5, 62.5], 'solid')
  run(b, [[93, 39], [100, 38]], 'dashed')
  run(b, [[92, 26], [98, 29]], 'dashed')
  run(b, [[89, 34], [93, 35]], 'dashed')
  note(b, 'Variante 1: lang', [96, 22])
  note(b, 'Variante 2: kurz', [96, 58])
  return corner(name, 'cornerRight', b, {
    area: 'tactic',
    category: 'tactics',
    players: 14,
    description:
      'Offensive Ecke von rechts mit zwei Varianten auf Handzeichen:\n' +
      'Variante 1 (beide Hände): lang auf den zweiten Pfosten, Spieler 1 und 3 attackieren den kurzen Pfosten und den Elfmeterpunkt.\n' +
      'Variante 2 (eine Hand): kurz auf Spieler 5, der flankt aus dem Halbfeld nach. Spieler 6 sichert den Rückraum.',
  })
}

export function cornerCommand(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['1', 94, 33],
    ['2', 94.5, 35],
    ['3', 89, 26],
    ['4', 86, 38],
  ])
  player(b, BLUE, '', [105, 0])
  team(b, WHITE, [
    ['', 99.5, 27],
    ['', 99.5, 32],
    ['', 99.5, 37],
    ['', 96, 34],
    ['', 103.8, 28],
  ], 0)
  keeper(b, [104, 34], GREEN)
  addBall(b, 104.6, 0.5)
  run(b, [[94, 33], [100, 26]], 'dashed')
  run(b, [[94.5, 35], [100, 41]], 'dashed')
  run(b, [[89, 26], [93, 33]], 'dashed')
  flight(b, [[104.6, 1], [98, 14], [100, 26]])
  note(b, 'Kommando: beide Hände nach oben', [84, 8])
  note(b, 'je nach Zuspiel: Flanke 2. Pfosten, Dribbling oder Abschluss', [80, 50])
  return corner(name, 'cornerLeft', b, {
    area: 'tactic',
    category: 'tactics',
    players: 11,
    description:
      'Ecke von links mit Kommando: Spieler 1 und 2 starten zusammen am Elfmeterpunkt und laufen auseinander (kurzer und langer Pfosten).\n' +
      'Spieler 3 stößt in die Lücke nach, Spieler 4 sichert den Rückraum. Der Ball kommt scharf an den kurzen Pfosten.',
  })
}

export function freeKickBallLine(name: string): Drill {
  const b = builder(FULL)
  const group: Pt[] = [
    [20, 40],
    [20.5, 43],
    [21, 46],
    [21.5, 49],
    [22, 52],
  ]
  team(b, BLUE, group.map(([x, y], i) => [String(i + 1), x, y]))
  for (const [i, [x, y]] of group.entries()) run(b, [[x, y], [6 + i, 28 + i * 2.5]], 'dashed')
  team(b, BLUE, [
    ['', 25, 30],
    ['', 30, 22],
  ])
  player(b, BLUE, '', [30, 60])
  addBall(b, 29, 59)
  team(b, RED, [
    ['', 18.5, 30],
    ['', 18.5, 35],
    ['', 18.5, 40],
    ['', 18.5, 45],
    ['', 18.5, 50],
    ['', 22, 56],
    ['', 24, 57.5],
  ], 180)
  keeper(b, [1.5, 34], GREEN)
  flight(b, [[29, 59], [16, 50], [8, 33]])
  note(b, 'Gruppe: Lauf in die Ballinie – durchlaufen!', [28, 40])
  note(b, 'Abpraller 2. Reihe', [27, 22])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 16,
    description:
      'Freistoß aus dem rechten Halbfeld: Die Gruppe (1–5) steht auf der Abseitslinie und läuft mit dem Anlauf des Schützen in die Ballinie zum Tor – durchlaufen!\n' +
      'Zwei Spieler warten in der zweiten Reihe auf Abpraller und sichern gegen den Konter.',
  })
}

export function freeKickCross(name: string): Drill {
  const b = builder(FULL)
  const group: [Pt, Pt][] = [
    [[20, 22], [6, 42]],
    [[20, 26], [8, 30]],
    [[20, 30], [6, 37]],
    [[20, 34], [9, 26]],
    [[20, 38], [10, 34]],
  ]
  for (const [i, [from, to]] of group.entries()) {
    player(b, BLUE, String(i + 1), from)
    run(b, [from, to], 'dashed')
  }
  player(b, BLUE, '', [26, 44])
  player(b, BLUE, '', [29, 8])
  addBall(b, 28, 9)
  team(b, RED, [
    ['', 18, 22],
    ['', 18, 27],
    ['', 18, 32],
    ['', 18, 37],
    ['', 18, 42],
    ['', 21, 11],
    ['', 23, 12.5],
  ], 180)
  keeper(b, [1.5, 34], GREEN)
  flight(b, [[28, 9], [16, 20], [8, 34]])
  note(b, 'Gruppe: Laufwege kreuzen', [27, 30])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 16,
    description:
      'Freistoß aus dem linken Halbfeld: Die Gruppe startet auf einer Linie und kreuzt die Laufwege – wer außen steht, geht zum ersten Pfosten, wer innen steht, zum zweiten.\n' +
      'So verlieren die Gegenspieler den Kontakt. Ein Spieler bleibt im Rückraum für den zweiten Ball.',
  })
}

export function freeKickTwo(name: string): Drill {
  const b = builder(FULL)
  const ball: Pt = [24, 40]
  const dx = -ball[0]
  const dy = MID_Y - ball[1]
  const len = Math.hypot(dx, dy)
  const wall: Pt = [ball[0] + (dx / len) * 9.15, ball[1] + (dy / len) * 9.15]
  const perp: Pt = [-dy / len, dx / len]
  for (const o of [-1.2, -0.4, 0.4, 1.2]) player(b, RED, '', [wall[0] + perp[0] * o, wall[1] + perp[1] * o], { rotation: 180 })
  player(b, BLUE, '', [wall[0] + perp[0] * 2, wall[1] + perp[1] * 2])
  player(b, BLUE, '1', [25.5, 41])
  player(b, BLUE, '2', [25, 44.5])
  team(b, BLUE, [
    ['', 18, 24],
    ['', 19, 29],
    ['', 30, 30],
  ])
  team(b, RED, [
    ['', 16, 25],
    ['', 17, 30],
    ['', 8, 44],
  ], 180)
  keeper(b, [1.5, 33], GREEN)
  addBall(b, ...ball)
  pass(b, ball, [24.5, 44], 'solid', 1)
  shot(b, [24.5, 44.5], [0.5, 37.5], 2)
  note(b, 'Kommando „Zwei“', [32, 44])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 14,
    description:
      'Freistoß zentral, etwa 24 m vor dem Tor, Kommando „Zwei“: Spieler 1 tippt den Ball kurz zur Seite, Spieler 2 schießt direkt an der Mauer vorbei.\n' +
      'Ein eigener Spieler stellt sich ans Ende der Mauer und nimmt dem Torwart die Sicht. Die anderen gehen auf Abpraller.',
  })
}

export function freeKickOffside(name: string): Drill {
  const b = builder(FULL)
  const line = 17.5
  for (const y of [18, 24, 29, 34, 39, 44, 49]) player(b, BLUE, '', [line, y])
  team(b, BLUE, [
    ['', 30.5, 47],
    ['', 31, 48.5],
  ])
  keeper(b, [3, 34])
  mark(b, [[line, 12], [line, 56]], 'dashed', YELLOW)
  team(b, RED, [
    ['', 19, 21],
    ['', 19.5, 27],
    ['', 19, 32],
    ['', 19.5, 37],
    ['', 19, 42],
    ['', 20, 47],
  ], 180)
  player(b, RED, '', [37, 55])
  addBall(b, 36, 54)
  run(b, [[line - 0.5, 18], [line + 6, 18]], 'dashed', YELLOW)
  run(b, [[line - 0.5, 49], [line + 6, 49]], 'dashed', YELLOW)
  note(b, 'auf Abseits stellen', [line - 2, 59])
  note(b, 'Mit dem Anlauf des Schützen: alle gleichzeitig raus', [44, 30])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 18,
    description:
      'Verteidigen eines Freistoßes aus dem Halbfeld: Die Kette steht auf einer Linie (gelb) und stellt die Gegner ins Abseits.\n' +
      'Wichtig: Alle Spieler müssen extrem aufmerksam sein. Mit dem Anlauf des Schützen sprinten alle auf ein Kommando gleichzeitig ein paar Meter heraus.',
  })
}

export function throwIn(name: string): Drill {
  const b = builder(FULL)
  player(b, BLUE, '', [32, -1])
  addBall(b, 32, -0.2)
  player(b, BLUE, 'A', [31, 6])
  player(b, BLUE, 'B', [27, 12])
  player(b, BLUE, 'C', [36, 15])
  player(b, BLUE, '', [22, 30])
  team(b, RED, [
    ['', 29, 7],
    ['', 24, 11],
    ['', 33, 17],
    ['', 18, 22],
  ], 180)
  pass(b, [32, 0.5], [31, 5], 'solid', 1)
  pass(b, [31, 6], [32.5, 1.5], 'solid', 2)
  flight(b, [[32.5, 1], [24, 2], [17, 5]], YELLOW, 3)
  run(b, [[27, 12], [18, 5]], 'dashed', WHITE, 3)
  run(b, [[36, 15], [26, 12]], 'dashed', WHITE, 3)
  note(b, 'A kommt kurz, B startet in den Rücken', [42, 10])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 9,
    description:
      'Einwurf-Variante in der gegnerischen Hälfte: A kommt kurz und lässt direkt zum Einwerfer zurückprallen.\n' +
      'Der Einwerfer spielt den Ball sofort hinter die Abwehr, wo B in den Rücken des Gegenspielers startet. C kreuzt nach innen und zieht einen Verteidiger mit.',
  })
}

export function setPieceCounter(name: string): Drill {
  const b = builder(FULL)
  team(b, BLUE, [
    ['', 5.5, 27],
    ['', 5.5, 32],
    ['', 5.5, 37],
    ['', 5.5, 42],
    ['', 1.5, 28],
    ['', 10, 30],
    ['', 11, 38],
    ['', 19, 34],
  ])
  keeper(b, [1.2, 34])
  team(b, BLUE, [
    ['', 42, 18],
    ['', 44, 50],
  ])
  run(b, [[42, 18], [52, 10]], 'dashed', YELLOW)
  run(b, [[44, 50], [52, 58]], 'dashed', YELLOW)
  team(b, RED, [
    ['', 9, 33],
    ['', 11, 41],
    ['', 8, 25],
    ['', 15, 30],
  ], 180)
  player(b, RED, '', [0, 0.5])
  addBall(b, 0.6, 1.2)
  note(b, 'Alle auf den Ball!', [24, 50])
  note(b, 'sofort umschalten auf Konter', [38, 34])
  return half(name, b, {
    area: 'tactic',
    category: 'tactics',
    players: 16,
    description:
      'Verhalten bei gegnerischen Ecken und Freistößen: Alle im Strafraum gehen auf den Ball, einer sichert den Rückraum.\n' +
      'Zwei schnelle Spieler bleiben an der Mittellinie auf den Flügeln. Nach Ballgewinn sofort umschalten: Ball in den Lauf der Konterspieler.',
  })
}