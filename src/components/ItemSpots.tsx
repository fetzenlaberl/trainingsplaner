import { Group, Shape } from 'react-konva'
import { ITEM_SPOT_ALPHA, ITEM_SPOT_RADIUS, spotStops } from '../items/spotlight'
import type { Item } from '../model/types'

/**
 * Dark soft spotlights on the grass under items with `spot` (phase AB2), in meters. They lie on
 * the ground, so in 3D they tilt with the pitch; drawn under zones, lines and the items.
 */
export function ItemSpots({ items }: { items: (Item & { opacity?: number })[] }) {
  const spots = items.filter((i) => i.spot)
  if (spots.length === 0) return null
  return (
    <Group listening={false}>
      {spots.map((item) => (
        <Shape
          key={`spot-${item.id}`}
          x={item.x}
          y={item.y}
          opacity={(item.opacity ?? 1) * (item.alpha ?? 1)}
          sceneFunc={(ctx) => {
            const r = ITEM_SPOT_RADIUS * item.size
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
            for (const [at, a] of spotStops(ITEM_SPOT_ALPHA)) g.addColorStop(at, `rgba(2,6,23,${a})`)
            ctx.beginPath()
            ctx.arc(0, 0, r, 0, Math.PI * 2)
            ctx.setAttr('fillStyle', g)
            ctx.fill()
          }}
        />
      ))}
    </Group>
  )
}
