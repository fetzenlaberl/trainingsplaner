import { distance } from '../lines/geometry'
import type { Item, Line } from '../model/types'
import { ATTACH_DISTANCE } from './scenes'

/** The line an item travels along: it starts near the line's start and ends near its end. */
export function findPathLine(lines: Line[], from: Item, to: Item): Line | undefined {
  let best: Line | undefined
  let bestScore = Infinity
  for (const line of lines) {
    const dStart = distance(from, line.points[0])
    const dEnd = distance(to, line.points[line.points.length - 1])
    if (dStart <= ATTACH_DISTANCE && dEnd <= ATTACH_DISTANCE && dStart + dEnd < bestScore) {
      best = line
      bestScore = dStart + dEnd
    }
  }
  return best
}
