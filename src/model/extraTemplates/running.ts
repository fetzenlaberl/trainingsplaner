import { builder } from '../fieldTemplates'
import type { Drill } from '../types'
import {
  BLUE,
  cone,
  FULL,
  HALF,
  PA_FAR,
  PA_NEAR,
  pitchDrill,
  player,
  type Pt,
  run,
  SIDE_L,
  SIDE_R,
} from './helpers'

// Running drills on the big pitch

export function shuttleRuns(name: string): Drill {
  const b = builder(FULL)
  const lengths = [5.5, 11, 16.5, 34.5]
  lengths.forEach((len, i) => {
    const y = 58 + i * 2.2
    run(b, [[0, y], [len, y]])
    run(b, [[len, y + 0.8], [0, y + 0.8]])
    cone(b, [len + 0.8, y + 0.4])
  })
  player(b, BLUE, '', [-2, 61])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'warmup',
    players: 1,
    description:
      'Pendelläufe von der Torlinie: 5,5 m, 11 m, 16,5 m und 34,5 m jeweils hin und zurück = 135 m je Durchgang.\n' +
      '3 Durchgänge = 405 m mit hoher Intensität. Pause zwischen den Durchgängen nach Belastungsziel.',
  })
}

export function boxToBoxRuns(name: string): Drill {
  const b = builder(FULL)
  run(b, [[PA_NEAR, SIDE_L], [PA_FAR, SIDE_L]])
  run(b, [[PA_FAR, SIDE_L], [PA_FAR, SIDE_R]], 'dotted')
  run(b, [[PA_FAR, SIDE_R], [PA_NEAR, SIDE_R]])
  run(b, [[PA_NEAR, SIDE_R], [PA_NEAR, SIDE_L]], 'dotted')
  for (const p of [[PA_NEAR, SIDE_L], [PA_FAR, SIDE_L], [PA_FAR, SIDE_R], [PA_NEAR, SIDE_R]] as Pt[]) cone(b, p)
  player(b, BLUE, '', [PA_NEAR - 2, SIDE_L])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'warmup',
    players: 1,
    description:
      'Rechteck von Strafraum zu Strafraum: lange Seiten (72 m) im Sprint, kurze Seiten (40 m) locker traben.\n' +
      '8 Runden. Gepunktet = traben, durchgezogen = Sprint.',
  })
}

export function boxToBoxSprints(name: string): Drill {
  const b = builder(FULL)
  const y1 = 29
  const y2 = 37
  run(b, [[0, y1], [PA_NEAR, y1]], 'dashed')
  run(b, [[PA_NEAR, y1], [PA_FAR, y1]])
  run(b, [[PA_FAR, y1], [99, y1], [99, y2], [PA_FAR, y2]], 'dashed')
  run(b, [[PA_FAR, y2], [PA_NEAR, y2]])
  for (const p of [[PA_NEAR, y1], [PA_FAR, y1], [PA_FAR, y2], [PA_NEAR, y2]] as Pt[]) cone(b, p)
  player(b, BLUE, '', [1.5, y1 - 2])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'warmup',
    players: 1,
    description:
      'Antraben bis zur Strafraumlinie, Sprint bis zum anderen Strafraum, im Strafraum locker wenden, Sprint zurück.\n' +
      '6 Durchgänge. Gestrichelt = traben, durchgezogen = Sprint.',
  })
}

export function wSprints(name: string): Drill {
  const b = builder(FULL)
  const start: Pt = [18.5, 34]
  const targets: Pt[] = [
    [HALF, 15],
    [HALF, 34],
    [HALF, 53],
  ]
  for (const [x, y] of targets) {
    const side = y < 34 ? -1 : y > 34 ? 1 : 0
    run(b, [start, [x, y]])
    run(b, [[x, y + (side === 0 ? 1 : side * 1.2)], [start[0], start[1] + (side === 0 ? 1 : side * 0.6)]])
    cone(b, [x + 1, y])
  }
  player(b, BLUE, '', [start[0] - 2, start[1]])
  return pitchDrill(name, 'full', b, {
    area: 'drill',
    category: 'warmup',
    players: 1,
    description:
      'Vom Strafraum zu drei Hütchen an der Mittellinie (links, Mitte, rechts) und jeweils zurück – Laufweg wie ein W.\n' +
      '3 Durchgänge, Ziel unter 45 Sekunden je Durchgang.',
  })
}
