// Who has the ball? A ball drawn at the edge of a player's symbol belongs to him. The symbol is
// much wider than a real body, so the reach grows with the sizes of both.

import { distance } from '../lines/geometry'
import type { Item } from '../model/types'
import { FIGURE_3D_TYPES } from '../model/p3'

/** Radius of a player symbol and of the ball at size 1 (meters, as drawn by ItemShape) */
const PLAYER_RADIUS = 1
const BALL_RADIUS = 0.55
/** Gap between symbol and ball that still counts as "at the player" */
const GAP = 0.4

/** Up to this distance (centers, meters) the ball belongs to the player. */
export function ballReach(player: Pick<Item, 'size'>, ball: Pick<Item, 'size'>): number {
  return PLAYER_RADIUS * player.size + BALL_RADIUS * ball.size + GAP
}

/** The player (coach, figure …) who has the ball: the nearest one within reach. */
export function ballOwner(ball: Item, items: Item[]): Item | undefined {
  let best: Item | undefined
  let nearest = Infinity
  for (const item of items) {
    if (!FIGURE_3D_TYPES.has(item.type)) continue
    const d = distance(item, ball)
    if (d <= ballReach(item, ball) && d < nearest) {
      best = item
      nearest = d
    }
  }
  return best
}
