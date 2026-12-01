import { PITCH } from '../../field/dimensions'
import { builder } from '../fieldTemplates'
import type { Drill } from '../types'
import { FULL, LANE_L, LANE_R, mark, PA_FAR, PA_NEAR, pitchDrill, SIDE_L, SIDE_R } from './helpers'

// Zone layouts of the big pitch

export function zonesGrid(name: string): Drill {
  const b = builder(FULL)
  for (const x of [PA_NEAR, 35, 70, PA_FAR]) mark(b, [[x, 0], [x, PITCH.width]])
  for (const y of [SIDE_L, LANE_L, LANE_R, SIDE_R]) mark(b, [[PA_NEAR, y], [PA_FAR, y]])
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      'Großfeld in Zonen: Querlinien an den Strafräumen und bei 35 m / 70 m, Längslinien an der Strafraumbreite und an den Halbräumen.\n' +
      'Für Positionsspiel, Abstände und Verschieben.',
  })
}

export function lanesWithBoxes(name: string): Drill {
  const b = builder(FULL)
  for (const x of [PA_NEAR, PA_FAR]) mark(b, [[x, 0], [x, PITCH.width]], 'solid')
  for (const y of [SIDE_L, LANE_L, LANE_R, SIDE_R]) mark(b, [[PA_NEAR, y], [PA_FAR, y]], 'solid')
  for (const x of [35, 70]) {
    mark(b, [[x, 0], [x, SIDE_L]], 'solid')
    mark(b, [[x, SIDE_R], [x, PITCH.width]], 'solid')
  }
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      'Fünf Längskorridore (Flügel, Halbräume, Zentrum) zwischen den Strafräumen; die Flügel zusätzlich in Kästen geteilt.\n' +
      'Regel zum Beispiel: höchstens zwei Spieler im selben Korridor, höchstens drei auf einer Höhe.',
  })
}

export function diagonalZones(name: string): Drill {
  const b = builder(FULL)
  for (const x of [35, 70]) mark(b, [[x, 0], [x, PITCH.width]])
  for (const y of [SIDE_L, SIDE_R]) mark(b, [[PA_NEAR, y], [PA_FAR, y]])
  for (const y of [LANE_L, LANE_R]) mark(b, [[35, y], [70, y]])
  mark(b, [[PA_NEAR, SIDE_L], [0, LANE_L]])
  mark(b, [[PA_NEAR, SIDE_R], [0, LANE_R]])
  mark(b, [[PA_FAR, SIDE_L], [PITCH.length, LANE_L]])
  mark(b, [[PA_FAR, SIDE_R], [PITCH.length, LANE_R]])
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      'Zonen mit schrägen Linien von den Strafraumecken zum Tor: Sie zeigen den Raum, aus dem Torschüsse am gefährlichsten sind.\n' +
      'Mittelfeld in Drittel und Halbräume geteilt.',
  })
}

export function middleBlock(name: string): Drill {
  const b = builder(FULL)
  for (const x of [35, 70]) mark(b, [[x, 0], [x, PITCH.width]])
  for (const y of [SIDE_L, SIDE_R]) mark(b, [[PA_NEAR, y], [PA_FAR, y]])
  return pitchDrill(name, 'full', b, {
    area: 'tactic',
    category: 'tactics',
    players: null,
    description:
      'Mittlerer Block: Querlinien bei 35 m und 70 m, Längslinien an der Strafraumbreite.\n' +
      'Für Verteidigen im kompakten Block und Verschieben als Einheit.',
  })
}
