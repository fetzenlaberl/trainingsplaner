import { Group, Layer, Stage } from 'react-konva'
import { ITEM_EXTENT, previewLabel, type NewItem } from '../items/palette'
import { FIRST_PLAYER_NUMBER } from '../store/drillStore'
import { ItemShape } from './ItemShape'

interface ItemPreviewProps {
  item: NewItem
  /** Pixels per meter */
  scale: number
}

/** Small stand-alone canvas showing one item, used in the sidebar and while dragging. */
export function ItemPreview({ item, scale }: ItemPreviewProps) {
  const itemScale = scale * (item.size ?? 1)
  // A realistic figure stands on its foot point in the middle, so it needs room above.
  const size = Math.ceil((item.real ? 5.4 : ITEM_EXTENT[item.type]) * itemScale) + 4
  return (
    <Stage width={size} height={size} listening={false}>
      <Layer>
        <Group x={size / 2} y={size / 2} scaleX={itemScale} scaleY={itemScale}>
          <ItemShape
            type={item.type}
            color={item.color}
            label={previewLabel(item.label) ?? (item.type === 'player' ? String(FIRST_PLAYER_NUMBER) : '')}
            rotation={item.rotation ?? 0}
            shape={item.shape ?? 'circle'}
            facing={item.facing}
            pose={item.pose}
            real={item.real}
            kit={item.kit}
            box={item.box}
            lean={item.lean}
            view={item.view}
            symbol={item.symbol}
          />
        </Group>
      </Layer>
    </Stage>
  )
}
