// Empty training pitches in perspective: only lines, goals and cones, opened in the 3D view with
// the camera measured from reference pictures (goal at the top, portrait view). Own drawings.

import { clampItemSize } from '../../items/palette'
import { addGoal, addItem, addOutline, type Builder, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { PERSPECTIVE_CAMERAS } from './perspective'
import { areaDrill, centreArc, inPerspective, mark, measuredCamera, ORANGE, penaltyBox, pitchDrill, portraitSizes, RED, rect, turnAround, WHITE } from './helpers'
import type { PitchStyle } from '../../field/pitchStyle'

type Area = { length: number; width: number }

/** Finishes an empty pitch: goal to the top (unless `turn` is false), size labels, smaller labels on small pitches. */
function emptyPitch(name: string, area: Area, b: Builder, o: { description: string; color: PitchStyle['color']; camera: Drill['camera']; turn?: boolean; outline?: boolean; surround?: PitchStyle['surround'] }): Drill {
  if (o.turn !== false) turnAround(b, area)
  portraitSizes(b, area)
  if (Math.max(area.length, area.width) <= 35) {
    for (const item of b.items) if (item.type === 'text') item.size = clampItemSize(item.size * 0.75, 'text')
  }
  if (o.outline !== false) {
    addOutline(b, area)
    b.zones.unshift(b.zones.pop()!)
  }
  const drill = areaDrill(name, area, b, {
    description: o.description,
    players: null,
    area: 'drill',
    category: 'warmup',
    pitch: { color: o.color, ...(o.surround ? { surround: o.surround } : {}) },
    orientation: 'portrait',
  })
  return inPerspective(drill, o.camera!)
}

/** Half pitch 40 × 45 m with a smaller box, goal and the centre circle at the halfway line; dark with orange lines. */
export function perspectiveHalfField(name: string): Drill {
  const area = { length: 45, width: 40 }
  const mid = area.width / 2
  const k = 0.65
  const b = builder(area)
  addOutline(b, area, false, { color: ORANGE })
  penaltyBox(b, mid, ORANGE, k)
  centreArc(b, area.length, mid, 9.15 * k, ORANGE)
  addGoal(b, 'goal', 0, mid, 0, 0.8)
  return emptyPitch(name, area, b, {
    description: 'Leeres Feld 40 × 45 m in Perspektive: Tor mit verkleinertem Strafraum oben, Mittelkreis an der Mittellinie unten. Dunkles Feld mit orangen Linien.',
    color: 'anthracite',
    camera: PERSPECTIVE_CAMERAS.halfField,
    outline: false,
  })
}

/** Finishing pitch 20 × 35 m: goal at the top, dashed halfway line with two mini goals. */
export function perspectiveFinishingField(name: string): Drill {
  const area = { length: 35, width: 20 }
  const b = builder(area)
  mark(b, [[17.5, 0], [17.5, 20]], 'dotted')
  addGoal(b, 'goal', 0, 10, 0)
  addGoal(b, 'minigoal', 17.5, 5, 180, 1.2)
  addGoal(b, 'minigoal', 17.5, 15, 180, 1.2)
  return emptyPitch(name, area, b, {
    description: 'Leeres Abschlussfeld 20 × 35 m in Perspektive: großes Tor oben, gestrichelte Mittellinie mit zwei Minitoren für den Konter.',
    color: 'grass',
    camera: PERSPECTIVE_CAMERAS.finishing,
  })
}

/** Long pitch 20 × 45 m, slightly turned: cone grid in front, game zone with mini goals at the sides behind. */
export function perspectiveLongField(name: string): Drill {
  const area = { length: 45, width: 20 }
  const b = builder(area)
  mark(b, [[29, 0], [29, 20]], 'dashed')
  for (const x of [7, 15, 23]) for (const y of [2, 6, 10, 14, 18]) addItem(b, 'cone', x, y, { color: RED, size: 0.6 })
  addGoal(b, 'minigoal', 37, 0, 90, 1.2)
  addGoal(b, 'minigoal', 37, 20, 270, 1.2)
  return emptyPitch(name, area, b, {
    description: 'Leeres Feld 20 × 45 m in Perspektive, leicht gedreht: vorne ein Hütchenfeld (3 × 5), hinter der gestrichelten Linie die Spielzone mit zwei Minitoren an den Seiten.',
    color: 'grass',
    camera: PERSPECTIVE_CAMERAS.longField,
    turn: false,
  })
}

/** Square in a square: 35 × 40 m with an inner square of 16 × 16 m. */
export function perspectiveSquareField(name: string): Drill {
  const area = { length: 40, width: 35 }
  const b = builder(area)
  rect(b, 12, 9.5, 28, 25.5, { color: WHITE, fillColor: WHITE, fillOpacity: 0.06 })
  return emptyPitch(name, area, b, {
    description: 'Leeres Feld 35 × 40 m mit innerem Quadrat 16 × 16 m in Perspektive, z. B. für Rondos oder kompaktes Verteidigen.',
    color: 'grass',
    camera: PERSPECTIVE_CAMERAS.square,
  })
}

/** Attacking third seen like a TV camera: full width 68 m, 35 m deep, box with goal at the top. */
export function perspectiveTvThird(name: string): Drill {
  const area = { length: 35, width: 68 }
  const b = builder(area)
  penaltyBox(b, area.width / 2, WHITE)
  addGoal(b, 'goal', 0, area.width / 2, 0)
  return emptyPitch(name, area, b, {
    description: 'Leeres Angriffsdrittel in voller Breite (68 × 35 m) mit Strafraum und Tor oben, flach von hinten gesehen wie eine TV-Kamera.',
    color: 'grass',
    camera: PERSPECTIVE_CAMERAS.tvView,
  })
}

/** Big pitch in the stadium look: stadium grass, boards around it, seen from the stand. */
function stadiumPitch(name: string, fieldType: 'full' | 'half' | 'halfRight', description: string, camera: Drill['camera'], color: PitchStyle['color'] = 'grassPro'): Drill {
  const b = builder({ length: 105, width: 68 })
  const drill = pitchDrill(name, fieldType, b, {
    description,
    players: null,
    area: 'tactic',
    category: null,
    pitch: { color, surround: { kind: 'boards' } },
  })
  return inPerspective(drill, camera!)
}

/** Whole pitch from the stand: stadium grass with boards. */
export function perspectiveStadiumFull(name: string): Drill {
  return stadiumPitch(name, 'full', 'Ganzes Spielfeld 105 × 68 m im Stadion-Look (Stadion-Rasen, Bande rundherum), von der Tribüne gesehen. Für Grundordnung, Spielaufbau und Pressing.', measuredCamera(40, 2.2))
}

/** Half pitch with the goal at the bottom, stadium look. */
export function perspectiveStadiumHalf(name: string): Drill {
  return stadiumPitch(name, 'half', 'Halbes Spielfeld im Stadion-Look mit dem eigenen Tor vorne, z. B. für den Spielaufbau von hinten.', measuredCamera(55, 1.6), 'grassProAlong')
}

/** The other half: attacking towards the goal at the top, stadium look. */
export function perspectiveStadiumAttack(name: string): Drill {
  return stadiumPitch(name, 'halfRight', 'Die andere Hälfte im Stadion-Look: Angriff aufs Tor oben, z. B. für Torchancen, Flanken und Abschlüsse.', measuredCamera(58, 1.7), 'grassProCheck')
}

/** Small-sided game 50 × 35 m with two goals, stadium grass. */
export function perspectiveSmallSided(name: string): Drill {
  const area = { length: 50, width: 35 }
  const mid = area.width / 2
  const b = builder(area)
  mark(b, [[25, 0], [25, 35]], 'dashed')
  addGoal(b, 'goal', 0, mid, 0, 0.7)
  addGoal(b, 'goal', 50, mid, 180, 0.7)
  return emptyPitch(name, area, b, {
    description: 'Leeres Spielfeld 35 × 50 m mit zwei Toren (z. B. 7 gegen 7), Stadion-Rasen, von der Seite schräg gesehen.',
    color: 'grassPro',
    camera: measuredCamera(48, 2.4),
  })
}

/** Rondo square 20 × 20 m with cones at the corners, dark stadium grass. */
export function perspectiveRondoSquare(name: string): Drill {
  const area = { length: 20, width: 20 }
  const b = builder(area)
  for (const [x, y] of [[0, 0], [20, 0], [0, 20], [20, 20]]) addItem(b, 'cone', x, y, { color: '#f97316', size: 0.7 })
  return emptyPitch(name, area, b, {
    description: 'Rondo-Quadrat 20 × 20 m mit Hütchen an den Ecken, dunkler Stadion-Rasen, von schräg oben.',
    color: 'grassProDark',
    camera: measuredCamera(42, 1.6),
  })
}
