// Perspective templates: training forms that open in the 3D view, with big texts painted on the
// grass, dimension arrows and text notes. Own layouts and drawings; the camera (tilt, distance,
// turn) is measured from reference pictures, the goal is at the top (portrait view).

import { clampItemSize } from '../../items/palette'
import { addBall, addGoal, addItem, addLine, addOutline, type Builder, builder } from '../fieldTemplates'
import { areaDrill, coach, keeper, withScenes } from '../fangoTemplates/helpers'
import type { Drill } from '../types'
import {
  BLUE,
  centreArc,
  GREEN,
  groundText,
  inPerspective,
  mark,
  measuredCamera,
  ORANGE,
  pass,
  penaltyBox,
  player,
  portraitSizes,
  type Pt,
  pts,
  RED,
  rect,
  run,
  turnAround,
  WHITE,
  YELLOW,
} from './helpers'

const PINK = '#f472b6'
const DARK = '#111827'

/** Measured cameras (tilt, own distance, turn) of the reference pictures. */
export const PERSPECTIVE_CAMERAS = {
  finishing: measuredCamera(70, 2.1),
  preparation: measuredCamera(71, 1.75),
  longField: measuredCamera(70, 1.7, -8),
  halfField: measuredCamera(53, 2.8),
  square: measuredCamera(33, 1.6),
  tvView: measuredCamera(51, 4),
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

/** Items that are drawn smaller on small fields, so that players and labels keep the proportions of the reference pictures. */
const SCALED_TYPES = new Set(['player', 'coach', 'ball', 'ballNet', 'cone', 'textbox', 'text'])

/**
 * Goal to the top (portrait) and the size labels, after everything is drawn with the goal at
 * x = 0 (turn = false: the far end x = length is already the top); `shrink` makes players, balls, cones and labels smaller (texts on the grass stay).
 */
function finish(b: Builder, area: { length: number; width: number }, shrink = 1, turn = true): void {
  if (turn) turnAround(b, area)
  portraitSizes(b, area)
  if (shrink === 1) return
  for (const item of b.items) {
    if (SCALED_TYPES.has(item.type) && !item.textFlat) item.size = clampItemSize(item.size * shrink, item.type)
  }
}

/** Finishing: set the ball, 1 against 1 towards the goal, finish; the defender counters on two mini goals. */
export function finishingPerspective(name: string): Drill {
  const area = { length: 35, width: 20 }
  const b = builder(area)
  groundText(b, 'Abschluss', [16, 10], 1.2)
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
  addBall(b, 24.7, 20.6)
  pass(b, [24.6, 20.2], [32.6, 10.8], 'solid', 1)
  addLine(b, 'run', pts([[6, 10.5], [14, 12]]), { pattern: 'dashed', weight: 'extraThin', color: WHITE, step: 2 })
  dribble(b, [[32.4, 10.4], [24, 11], [18.5, 10]], 2)
  shot(b, [18.5, 10], [0.6, 7.4], 3)
  finish(b, area, 0.55)
  return inPerspective(
    areaDrill(name, area, b, {
      description:
        'Abschluss nach 1 gegen 1: Der Trainer spielt an, der Angreifer dribbelt auf das Tor und schließt ab. Der Verteidiger startet am Tor; gewinnt er den Ball, kontert er auf eines der beiden Minitore an der Mittellinie.',
      players: 6,
      area: 'drill',
      category: 'shooting',
      pitch: { color: 'grass' },
    }),
    PERSPECTIVE_CAMERAS.finishing,
  )
}

/** Preparation: dribbling through a cone grid, then 3 against 3 on four mini goals (two scenes). */
export function preparationPerspective(name: string): Drill {
  const area = { length: 45, width: 20 }
  const scene = (game: boolean) => {
    const b = builder(area)
    groundText(b, 'Vorbereitung', [29, 10], 0.8, { alpha: 0.3 })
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
    finish(b, area, 0.55, false)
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
  return inPerspective(
    withScenes(drill, [
      { b: first, caption: 'Dribbling durch das Hütchenfeld' },
      { b: scene(true), caption: '3 gegen 3 auf vier Minitore' },
    ]),
    PERSPECTIVE_CAMERAS.preparation,
  )
}

/** Pressure in front of the box: back four with keeper against four attackers, dark pitch with orange lines (smaller box and circle). */
export function pressureBeforeBox(name: string): Drill {
  const area = { length: 45, width: 40 }
  const mid = area.width / 2
  const k = 0.65
  const b = builder(area)
  addOutline(b, area, false, { color: ORANGE })
  groundText(b, '03', [26, mid], 3.5, { alpha: 0.2 })
  penaltyBox(b, mid, ORANGE, k)
  centreArc(b, area.length, mid, 9.15 * k, ORANGE)
  addGoal(b, 'goal', 0, mid, 0, 0.8)
  keeper(b, [1.4, mid])
  // Drawn with the goal at x = 0 and turned afterwards: large y ends up on the left.
  for (const [label, p] of [['3', [16, 6]], ['5', [11.5, 15]], ['4', [11.5, 25]], ['2', [16, 34]]] as [string, Pt][]) player(b, BLUE, label, p)
  for (const [label, p] of [['9', [14.5, mid]], ['7', [23, 4]], ['11', [23, 36]], ['10', [28, 25]]] as [string, Pt][]) player(b, RED, label, p, { rotation: 180 })
  coach(b, [43.5, mid - 1])
  for (const [x, y] of [[42.6, mid + 0.6], [43.4, mid + 1.4], [42.4, mid + 2]] as Pt[]) addBall(b, x, y)
  for (const [from, to] of [[[15.8, 7.2], [11.8, 14]], [[11.5, 16.3], [11.5, 23.7]], [[11.8, 26], [15.8, 32.8]]] as [Pt, Pt][]) {
    addLine(b, 'line', pts([from, to]), { color: ORANGE, pattern: 'dashed' })
    Object.assign(b.lines[b.lines.length - 1], { head: 'arrow', tail: 'arrow' })
  }
  pass(b, [43, mid - 0.5], [28.6, 24.4], 'solid', 1)
  pass(b, [27.6, 24.4], [15.2, mid + 0.4], 'solid', 2)
  run(b, [[11.5, 25], [13.5, 22.5]], 'dashed')
  run(b, [[11.5, 15], [13, 17.5]], 'dashed')
  shot(b, [14, mid + 0.5], [0.6, mid + 2.2], 3)
  finish(b, area, 0.8)
  return inPerspective(
    areaDrill(name, area, b, {
      description:
        'Verteidigen vor dem eigenen Strafraum (Strafraum und Mittelkreis verkleinert): Der Trainer spielt den Zehner an, der die Neun oder einen Flügelspieler sucht. Die Viererkette mit Torwart verschiebt und spricht sich ab, der nächste Innenverteidiger attackiert, der zweite sichert ab. Nach dem Abschluss oder Ballgewinn kommt der nächste Ball vom Trainer.',
      players: 9,
      area: 'drill',
      category: 'tactics',
      pitch: { color: 'anthracite' },
      outline: false,
    }),
    PERSPECTIVE_CAMERAS.halfField,
  )
}

/** Compact defending: square in a square, three defenders inside, three teams with balls outside. */
export function compactSquare(name: string): Drill {
  const area = { length: 40, width: 35 }
  const b = builder(area)
  groundText(b, 'Kompakt', [4, 17.5], 1, { alpha: 0.22 })
  rect(b, 12, 9.5, 28, 25.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.06 })
  const outside: [string, Pt][] = [
    [RED, [6, 7]], [RED, [34, 28]],
    [YELLOW, [34, 7]], [YELLOW, [6, 28]],
    [GREEN, [20, 31]], [GREEN, [20, 4]],
  ]
  outside.forEach(([color, p], i) => {
    player(b, color, String(Math.floor(i / 2) + 1), p)
    addBall(b, p[0] + 0.9, p[1] + 0.6)
  })
  for (const [label, p] of [['A', [17, 15.5]], ['B', [23, 16.5]], ['C', [20, 21.5]]] as [string, Pt][]) player(b, BLUE, label, p)
  pass(b, [6.9, 7.6], [33.1, 27.4], 'dashed')
  pass(b, [33.1, 7.6], [6.9, 27.4], 'dashed')
  run(b, [[17, 15.5], [15.5, 14]], 'dashed')
  run(b, [[23, 16.5], [23, 19]], 'dashed')
  darkNote(b, 'Innen: kompakt bleiben, Pässe durch das Quadrat abfangen. Außen: schnell und flach durchspielen.', [26, 40.5])
  finish(b, area, 0.8)
  return inPerspective(
    areaDrill(name, area, b, {
      description:
        'Quadrat im Quadrat (40 × 35 m, innen 16 × 16 m): Drei Verteidiger im inneren Feld versuchen, Pässe der drei Teams außen abzufangen. Die Außenspieler passen nur zur eigenen Farbe und quer durch das innere Quadrat. Wechsel nach 90 Sekunden.',
      players: 9,
      area: 'drill',
      category: 'tactics',
      pitch: { color: 'grass' },
    }),
    PERSPECTIVE_CAMERAS.square,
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
  finish(b, area, 0.75)
  const drill = areaDrill(name, area, b, {
    description:
      'Flügelspieler gegen Außenverteidiger: Der Außenverteidiger stellt die Linie zu und lenkt den Flügelspieler nach innen in den Kreis, wo der Innenverteidiger helfen kann. Der Flügelspieler sucht das 1 gegen 1, den Pass zur Neun oder den eigenen Abschluss.',
    players: 5,
    area: 'drill',
    category: 'tactics',
    pitch: { color: 'grass' },
  })
  return inPerspective(
    {
      ...drill,
      titleCard: { kicker: 'Flügel · 1 gegen 1', accent: PINK },
      scenes: drill.scenes.map((s) => ({ ...s, caption: 'Außenverteidiger lenkt nach innen' })),
    },
    PERSPECTIVE_CAMERAS.tvView,
  )
}
