// Realistic figures have a body much narrower than the round player symbol. A ball drawn at the
// edge of the symbol is therefore shown closer, at the foot. Only the picture changes: the drill
// keeps the place where the ball was put.

import { ballReach } from '../animation/ballOwner'
import { distance } from '../lines/geometry'
import { FIGURE_3D_TYPES } from '../model/p3'
import type { Item, Point } from '../model/types'
import { realFigureOf } from './figureList'

/** Distance of the foot from the middle of the figure (meters at size 1), and of the ball's middle from its edge */
const FOOT = 0.35
const BALL_RADIUS = 0.55
/** Beyond the reach the pull fades out over this part of it, so a pass leaves the foot without a jump. */
const FADE = 0.35

/** How far balls are drawn from their place (meters), by item id; balls without an entry stay. */
export function ballsAtFoot(items: (Item & { lift?: number })[]): Map<string, Point> {
  const shifts = new Map<string, Point>()
  if (!items.some((i) => realFigureOf(i))) return shifts
  const players = items.filter((i) => FIGURE_3D_TYPES.has(i.type))
  for (const ball of items) {
    if (ball.type !== 'ball') continue
    let x = 0
    let y = 0
    let weights = 0
    for (const player of players) {
      const reach = ballReach(player, ball)
      const d = distance(player, ball)
      const weight = Math.min(1, Math.max(0, 1 + (reach - d) / (FADE * reach)))
      if (weight === 0) continue
      weights += weight
      // Normal symbols hold the ball where it is.
      const near = realFigureOf(player) ? FOOT * player.size + BALL_RADIUS * ball.size : d
      if (d <= near) continue
      x += (weight * (d - near) * (player.x - ball.x)) / d
      y += (weight * (d - near) * (player.y - ball.y)) / d
    }
    if (x === 0 && y === 0) continue
    // A ball in the air (high pass) loosens from the foot as it rises.
    const share = 1 / Math.max(1, weights) / (1 + (ball.lift ?? 0))
    shifts.set(ball.id, { x: x * share, y: y * share })
  }
  return shifts
}
