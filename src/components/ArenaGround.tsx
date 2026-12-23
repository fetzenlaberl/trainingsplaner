import { Group, Shape } from 'react-konva'
import type { Rect as ViewRect } from '../field/dimensions'
import { drawArena, type ArenaOptions } from '../field/arena'

/**
 * Arena around the pitch, lying flat on the ground (so it follows the 3D view): silver rim, two
 * tiers of seats in blocks with aisles, walkway and fascia, all around with rounded corners.
 */
export function ArenaGround({
  surround,
  viewport,
  size,
}: {
  surround: ArenaOptions
  viewport: ViewRect
  size: { length: number; width: number }
}) {
  return (
    <Group listening={false} clipX={viewport.x} clipY={viewport.y} clipWidth={viewport.width} clipHeight={viewport.height}>
      <Shape
        listening={false}
        sceneFunc={(context) => {
          const native = (context as unknown as { _context: CanvasRenderingContext2D })._context
          drawArena(native, size, surround)
        }}
      />
    </Group>
  )
}
