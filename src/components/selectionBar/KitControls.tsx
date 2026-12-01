import type { Item, Kit } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { ColorPopover } from '../Popover'
import { KIT_COLORS } from './options'

/** Shorts and socks colors of figures and jersey players (one or several). */
export function KitControls({ items }: { items: Item[] }) {
  const setItemsKit = useDrillStore((s) => s.setItemsKit)
  const ids = items.map((i) => i.id)
  const common = (part: keyof Kit) => {
    const first = items[0]?.kit?.[part] ?? ''
    return items.every((i) => (i.kit?.[part] ?? '') === first) ? first : 'mixed'
  }
  return (
    <>
      <ColorPopover label="Hose" colors={KIT_COLORS} value={common('shorts')} onSelect={(c) => setItemsKit(ids, 'shorts', c || null)} />
      <ColorPopover label="Stutzen" colors={KIT_COLORS} value={common('socks')} onSelect={(c) => setItemsKit(ids, 'socks', c || null)} />
    </>
  )
}
