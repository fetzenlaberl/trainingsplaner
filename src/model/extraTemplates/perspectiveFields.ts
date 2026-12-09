// Empty training pitches in perspective: only lines, goals and cones, opened in the 3D view with
// the camera measured from reference pictures (goal at the top, portrait view). Own drawings.

import { clampItemSize } from '../../items/palette'
import { addGoal, addItem, addOutline, type Builder, builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { PERSPECTIVE_CAMERAS } from './perspective'
import { areaDrill, centreArc, inPerspective, mark, ORANGE, penaltyBox, portraitSizes, RED, rect, turnAround, WHITE } from './helpers'

type Area = { length: number; width: number }

/** Finishes an empty pitch: goal to the top (unless `turn` is false), size labels, smaller labels on small pitches. */
function emptyPitch(name: string, area: Area, b: Builder, o: { description: string; color: 'grass' | 'anthracite'; camera: Drill['camera']; turn?: boolean; outline?: boolean }): Drill {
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
    pitch: { color: o.color },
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
