import type { Item, Point } from './types'

/**
 * Start point of a line drawn from an item: if the pointer goes down on a free item, the line
 * starts exactly at its centre (so a pass leaves the player, and the animation lets him follow
 * his run). `radius` gives the item's grab radius in meters; the nearest hit wins.
 */
export function snapToItem(items: Item[], point: Point, radius: (item: Item) => number): Point | null {
  let best: Item | null = null
  let bestDistance = Infinity
  for (const item of items) {
    if (item.locked || item.type === 'textbox') continue
    const d = Math.hypot(item.x - point.x, item.y - point.y)
    if (d <= radius(item) && d < bestDistance) {
      best = item
      bestDistance = d
    }
  }
  return best ? { x: best.x, y: best.y } : null
}
