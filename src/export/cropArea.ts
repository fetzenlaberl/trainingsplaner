// "Nur Ausschnitt": picture and video of the part of the field with the drill instead of the whole field.

import type { Rect } from '../field/dimensions'
import { toView, viewRect, type Orientation } from '../field/orientation'
import { CREST_SIZE, IMAGE_BASE_WIDTH } from '../items/palette'
import { textExtent } from '../items/textExtent'
import { zoneCorners } from '../items/zones'
import { linePath } from '../lines/arc'
import type { Item, Point, Scene } from '../model/types'

/** Room around everything drawn (meters) */
const MARGIN = 3
/** The picture never gets closer than this (meters, shorter side) */
const MIN_SIDE = 14
/** Never narrower than square, never wider than 16:9 */
const MIN_RATIO = 1
const MAX_RATIO = 16 / 9
/** A part that covers more of the field than this is not worth it */
const MAX_SHARE = 0.75

/** How much larger the part can be drawn to fill the picture of the whole field (at most four times). */
export function cropZoom(whole: Rect, crop: Rect): number {
  return Math.min(4, whole.width / crop.width, whole.height / crop.height)
}

export type Drawn = Pick<Scene, 'items' | 'lines' | 'zones'>
/** Reach of a text box from its middle (meters at size 1); measuring needs a canvas, so the caller does it */
export type BoxReach = (item: Item) => number

/** How far an item reaches from its place in any direction (meters, rather too much than too little). */
function reach(item: Item, boxReach: BoxReach): number {
  if (item.type === 'textbox') return boxReach(item) * item.size
  if (item.type === 'text') {
    const { width, height } = textExtent(item.label, item)
    return (Math.hypot(width, height) / 2) * item.size
  }
  if (item.type === 'image') return (IMAGE_BASE_WIDTH / 2) * item.size
  if (item.type === 'crest') return (CREST_SIZE / 2) * item.size
  return Math.max(2.6, item.name.length * 0.4) * item.size
}

function zoneOutline(zone: Scene['zones'][number]): Point[] {
  const a = (zone.rotation * Math.PI) / 180
  return zoneCorners(zone).map((c) => ({ x: zone.x + c.x * Math.cos(a) - c.y * Math.sin(a), y: zone.y + c.x * Math.sin(a) + c.y * Math.cos(a) }))
}

/** A stretch of at least `size` around the same middle, moved to lie inside lo…hi. */
function stretch([a, b]: [number, number], size: number, lo: number, hi: number): [number, number] {
  const length = Math.min(Math.max(b - a, size), hi - lo)
  const start = Math.min(Math.max((a + b - length) / 2, lo), hi - length)
  return [start, start + length]
}

/**
 * The part of the field (meters in view coordinates, inside the visible area) that shows everything
 * drawn in these scenes. Fixed lines and zones are markings of the field and do not count.
 * Null when nothing is drawn or the drill fills most of the field anyway.
 */
export function cropArea(scenes: Drawn[], viewport: Rect, orientation: Orientation, boxReach: BoxReach): Rect | null {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity
  const add = (p: Point, r = 0) => {
    const v = toView(p, orientation)
    x1 = Math.min(x1, v.x - r)
    x2 = Math.max(x2, v.x + r)
    y1 = Math.min(y1, v.y - r)
    y2 = Math.max(y2, v.y + r)
  }
  for (const scene of scenes) {
    for (const item of scene.items) add(item, reach(item, boxReach))
    for (const line of scene.lines) if (!line.locked) linePath(line).forEach((p) => add(p))
    for (const zone of scene.zones) if (!zone.locked) zoneOutline(zone).forEach((p) => add(p))
  }
  if (x1 > x2) return null
  const view = viewRect(viewport, orientation)
  const right = view.x + view.width, bottom = view.y + view.height
  let xs = stretch([Math.max(x1 - MARGIN, view.x), Math.min(x2 + MARGIN, right)], MIN_SIDE, view.x, right)
  let ys = stretch([Math.max(y1 - MARGIN, view.y), Math.min(y2 + MARGIN, bottom)], MIN_SIDE, view.y, bottom)
  xs = stretch(xs, (ys[1] - ys[0]) * MIN_RATIO, view.x, right)
  ys = stretch(ys, (xs[1] - xs[0]) / MAX_RATIO, view.y, bottom)
  const crop = { x: xs[0], y: ys[0], width: xs[1] - xs[0], height: ys[1] - ys[0] }
  return crop.width * crop.height > MAX_SHARE * view.width * view.height ? null : crop
}
