// Perspective templates: training forms that open in the 3D view, with big texts painted on the
// grass, dimension arrows and text notes. Own layouts and drawings.

import { clampItemSize } from '../../items/palette'
import { DEFAULT_TILT } from '../../perspective/perspective'
import { addBall, addGoal, addItem, addLine, addOutline, addSizeLabel, type Builder, builder } from '../fieldTemplates'
import { areaDrill, coach, keeper, withScenes } from '../fangoTemplates/helpers'
import type { Drill, Item } from '../types'
import { BLUE, GREEN, mark, ORANGE, pass, player, type Pt, pts, RED, rect, run, WHITE, YELLOW } from './helpers'

const PINK = '#f472b6'
const DARK = '#111827'
const CAMERA = { on: true, tilt: DEFAULT_TILT, turn: 0 }

/** Big text painted flat on the grass, under everything else. */
function groundText(b: Builder, label: string, [x, y]: Pt, size: number, extra: Partial<Item> = {}): void {
  addItem(b, 'text', x, y, { label, color: WHITE, alpha: 0.25, textFlat: true, textFamily: 'heavy', textCaps: true, ...extra })
  b.items[b.items.length - 1].size = clampItemSize(size, 'text')
}

/** Dark note box with white text. */
function darkNote(b: Builder, label: string, [x, y]: Pt): void {
  addItem(b, 'textbox', x, y, { label, color: DARK, size: 1.2, box: { width: 'wide', textColor: WHITE } })
}

function dribble(b: Builder, list: Pt[], step: number | null = null): void {
  addLine(b, 'dribble', pts(list), { color: WHITE, step })
}

function shot(b: Builder, from: Pt, to: Pt, step: number | null = null): void {
  addLine(b, 'shot', pts([from, to]), { color: WHITE, step })
}

function ballNet(b: Builder, [x, y]: Pt): void {
  addItem(b, 'ballNet', x, y, { size: b.k })
}

function sizes(b: Builder, area: { length: number; width: number }): void {
  addSizeLabel(b, area, 'bottom', `${area.length} m`)
  addSizeLabel(b, area, 'left', `${area.width} m`, -90)
}

/** Penalty box, goal area, penalty spot and arc in front of a goal at x = 0 (y = middle of the area). */
function penaltyBox(b: Builder, midY: number, color: string): void {
  mark(b, [[0, midY - 20.16], [16.5, midY - 20.16], [16.5, midY + 20.16], [0, midY + 20.16]], 'solid', color)
  mark(b, [[0, midY - 9.16], [5.5, midY - 9.16], [5.5, midY + 9.16], [0, midY + 9.16]], 'solid', color)
  const arc: Pt[] = []
  const end = Math.acos(5.5 / 9.15)
  for (let i = 0; i <= 12; i++) {
    const a = -end + (2 * end * i) / 12
    arc.push([11 + Math.cos(a) * 9.15, midY + Math.sin(a) * 9.15])
  }
  mark(b, arc, 'solid', color)
  addItem(b, 'marker', 11, midY, { color, size: 0.4 })
}

const perspective = (drill: Drill): Drill => ({ ...drill, camera: CAMERA })

/** Finishing: set the ball, 1 against 1 towards the goal, finish; the defender counters on two mini goals. */
export function finishingPerspective(name: string): Drill {
  const area = { length: 35, width: 20 }
  const b = builder(area)
  groundText(b, 'Abschluss', [26, 16], 1.2)
  mark(b, [[17.5, 0], [17.5, 20]], 'dashed')
  addGoal(b, 'goal', 0, 10, 0)
  addGoal(b, 'minigoal', 17.5, 0, 90, 1.5)
  addGoal(b, 'minigoal', 17.5, 20, 270, 1.5)
  keeper(b, [1.4, 10])
  player(b, BLUE, '4', [6, 10.5])
  for (const [i, y] of [7, 10, 13].entries()) {
    player(b, RED, String(9 + i), [33.5, y], { rotation: 180 })
    addBall(b, 34.6, y + 0.6)
  }
  coach(b, [24, 21.5])
  ballNet(b, [26, 22.2])
  pass(b, [24, 21], [30, 12], 'solid', 1)
  run(b, [[6, 10.5], [14, 10.5]], 'dashed')
  dribble(b, [[30, 12], [24, 11], [18.5, 10]], 2)
  shot(b, [18.5, 10], [0.6, 8.4], 3)
  sizes(b, area)
  return perspective(
    areaDrill(name, area, b, {
      description:
        'Abschluss nach 1 gegen 1: Der Trainer spielt an, der Angreifer dribbelt auf das Tor und schließt ab. Der Verteidiger startet am Tor; gewinnt er den Ball, kontert er auf eines der beiden Minitore an der Mittellinie.',
      players: 6,
      area: 'drill',
      category: 'shooting',
      pitch: { color: 'grass' },
    }),
  )
}

/** Preparation: dribbling through a cone grid, then 3 against 3 on four mini goals (two scenes). */
export function preparationPerspective(name: string): Drill {
  const area = { length: 45, width: 20 }
  const scene = (game: boolean) => {
    const b = builder(area)
    groundText(b, 'Vorbereitung', [15.5, 18.7], 0.8, { alpha: 0.3 })
    for (const x of [6, 11, 16, 21, 26]) for (const y of [4, 10, 16]) addItem(b, 'cone', x, y, { color: x % 10 === 6 ? YELLOW : ORANGE, size: 0.8 })
    rect(b, 31, 0.5, 44.5, 19.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.08, dashed: true })
    addGoal(b, 'minigoal', 31, 6, 0, 1.5)
    addGoal(b, 'minigoal', 31, 14, 0, 1.5)
    addGoal(b, 'minigoal', 44.5, 6, 180, 1.5)
    addGoal(b, 'minigoal', 44.5, 14, 180, 1.5)
    const blue: Pt[] = game ? [[34, 5], [35, 10], [34, 15]] : [[2, 4], [2, 10], [2, 16]]
    const red: Pt[] = game ? [[41, 6], [40, 11], [41, 15]] : [[38, 21.5], [40, 21.5], [42, 21.5]]
    blue.forEach((p, i) => player(b, BLUE, String(i + 1), p))
    red.forEach((p, i) => player(b, RED, String(i + 1), p, { rotation: 180 }))
    const balls: Pt[] = game ? [[36, 10.4], [28.5, 21], [29.5, 21]] : [[3, 4.4], [3, 10.4], [3, 16.4]]
    for (const [x, y] of balls) addBall(b, x, y)
    addItem(b, 'textbox', 15, -4, { label: '1  Dribbling durch die Hütchen', color: WHITE, size: b.k, box: { width: 'wide' } })
    addItem(b, 'textbox', 38, -4, { label: '2  3 gegen 3 auf vier Minitore', color: WHITE, size: b.k, box: { width: 'wide' } })
    if (game) {
      dribble(b, [[36, 10.4], [39, 9]])
      pass(b, [36, 10.4], [34, 15.2])
    } else {
      for (const y of [4, 10, 16]) dribble(b, [[3, y + 0.4], [8.5, y + 2], [13.5, y - 1.5], [18.5, y + 2], [23.5, y - 1.5], [28, y]])
    }
    sizes(b, area)
    return b
  }
  const first = scene(false)
  const drill = areaDrill(name, area, first, {
    description:
      'Vorbereitung in zwei Teilen: Zuerst dribbeln drei Spieler im Wechsel durch das Hütchenfeld (Ballkontakte, Richtungswechsel, am Ende Tempo). Danach 3 gegen 3 auf vier Minitore im Spielfeld daneben.',
    players: 6,
    area: 'drill',
    category: 'warmup',
    pitch: { color: 'grass' },
  })
  return perspective(withScenes(drill, [
    { b: first, caption: 'Dribbling durch das Hütchenfeld' },
    { b: scene(true), caption: '3 gegen 3 auf vier Minitore' },
  ]))
}

/** Pressure in front of the box: back four with keeper against striker and number 10, dark pitch with orange lines. */
export function pressureBeforeBox(name: string): Drill {
  const area = { length: 40, width: 45 }
  const mid = area.width / 2
  const b = builder(area)
  addOutline(b, area, false, { color: ORANGE })
  groundText(b, '03', [29, 38], 3.5, { alpha: 0.2 })
  penaltyBox(b, mid, ORANGE)
  addGoal(b, 'goal', 0, mid, 0)
  rect(b, 34, 14, 39.5, 31, { color: ORANGE, fillColor: ORANGE, fillOpacity: 0.12, dashed: true, label: 'Trainer' })
  keeper(b, [1.4, mid])
  for (const [label, y] of [['2', 6], ['4', 17], ['5', 28], ['3', 39]] as const) player(b, BLUE, label, [19, y])
  player(b, RED, '9', [23, 19], { rotation: 180 })
  player(b, RED, '10', [29, 27], { rotation: 180 })
  coach(b, [37, mid])
  ballNet(b, [36, 29])
  addBall(b, 35.6, mid - 1)
  pass(b, [36, mid], [29.5, 26.5], 'solid', 1)
  pass(b, [29, 27], [23.5, 19.8], 'solid', 2)
  run(b, [[19, 17], [22, 18.5]], 'dashed')
  run(b, [[19, 28], [24, 27]], 'dashed')
  shot(b, [22.5, 19.5], [0.6, 25.5], 3)
  sizes(b, area)
  return perspective(
    areaDrill(name, area, b, {
      description:
        'Verteidigen vor dem eigenen Strafraum: Der Trainer spielt den Zehner an, der den Stürmer sucht. Die Viererkette mit Torwart verschiebt, der nächste Innenverteidiger attackiert, der zweite sichert ab. Nach dem Abschluss oder Ballgewinn kommt der nächste Ball vom Trainer.',
      players: 7,
      area: 'drill',
      category: 'tactics',
      pitch: { color: 'anthracite' },
      outline: false,
    }),
  )
}

/** Compact defending: square in a square, three defenders inside, three teams with balls outside. */
export function compactSquare(name: string): Drill {
  const area = { length: 30, width: 30 }
  const b = builder(area)
  groundText(b, 'Kompakt', [15, 3.5], 1, { alpha: 0.22 })
  rect(b, 9, 9, 21, 21, { color: YELLOW, fillColor: YELLOW, fillOpacity: 0.15 })
  const outside: [string, Pt][] = [
    [RED, [4, 6]], [RED, [26, 24]],
    [YELLOW, [26, 6]], [YELLOW, [4, 24]],
    [GREEN, [15, 26.5]], [GREEN, [15, 3]],
  ]
  outside.forEach(([color, p], i) => {
    player(b, color, String(Math.floor(i / 2) + 1), p)
    addBall(b, p[0] + 0.9, p[1] + 0.6)
  })
  for (const [label, p] of [['A', [13, 13]], ['B', [17.5, 14]], ['C', [15, 18]]] as [string, Pt][]) player(b, BLUE, label, p)
  pass(b, [4.9, 6.6], [25.1, 23.4], 'dashed')
  pass(b, [25.1, 6.6], [4.9, 23.4], 'dashed')
  run(b, [[13, 13], [11.5, 11.8]], 'dashed')
  run(b, [[17.5, 14], [17.5, 16]], 'dashed')
  darkNote(b, 'Innen: kompakt bleiben, Pässe durch das Quadrat abfangen. Außen: schnell und flach durchspielen.', [15, -5])
  sizes(b, area)
  return perspective(
    areaDrill(name, area, b, {
      description:
        'Quadrat im Quadrat: Drei Verteidiger im inneren Feld versuchen, Pässe der drei Teams außen abzufangen. Die Außenspieler passen nur zur eigenen Farbe und quer durch das innere Quadrat. Wechsel nach 90 Sekunden.',
      players: 9,
      area: 'drill',
      category: 'tactics',
      pitch: { color: 'grass' },
    }),
  )
}

/** From the wing into 1 against 1: the full back pushes the winger inside; with a title card. */
export function wingOneVsOne(name: string): Drill {
  const area = { length: 40, width: 50 }
  const mid = area.width / 2
  const b = builder(area)
  groundText(b, '1 gegen 1', [29, 41], 1.5, { alpha: 0.22 })
  penaltyBox(b, mid, WHITE)
  addGoal(b, 'goal', 0, mid, 0)
  b.zones.push({
    id: `zone-tpl-z${b.zones.length + 1}`,
    shape: 'ellipse',
    x: 21,
    y: 8,
    width: 12,
    height: 12,
    rotation: 0,
    color: PINK,
    fillColor: PINK,
    fillOpacity: 0.18,
    dashed: true,
    label: '',
    goals: 0,
    corners: null,
  })
  keeper(b, [1.4, mid])
  player(b, BLUE, '2', [19, 9.5])
  player(b, BLUE, '4', [10, 21])
  player(b, RED, '7', [26, 5.5], { rotation: 180 })
  player(b, RED, '9', [13, 27], { rotation: 180 })
  addBall(b, 25.2, 6.4)
  addItem(b, 'text', 21, 1, { label: 'AV zieht nach innen', color: PINK, size: 0.7, textCaps: true, textFamily: 'narrow' })
  dribble(b, [[25.2, 6.4], [22, 8], [18, 13], [15, 15]], 1)
  run(b, [[19, 9.5], [17, 12.5]], 'dashed')
  pass(b, [15, 15], [13.5, 26], 'solid', 2)
  shot(b, [13, 26.5], [0.6, 28], 3)
  sizes(b, area)
  const drill = areaDrill(name, area, b, {
    description:
      'Flügelspieler gegen Außenverteidiger: Der Außenverteidiger stellt die Linie zu und lenkt den Flügelspieler nach innen in den Kreis, wo der Innenverteidiger helfen kann. Der Flügelspieler sucht das 1 gegen 1, den Pass zur Neun oder den eigenen Abschluss.',
    players: 5,
    area: 'drill',
    category: 'tactics',
    pitch: { color: 'grass' },
  })
  return perspective({
    ...drill,
    titleCard: { kicker: 'Flügel · 1 gegen 1', accent: PINK },
    scenes: drill.scenes.map((s) => ({ ...s, caption: 'Außenverteidiger lenkt nach innen' })),
  })
}
