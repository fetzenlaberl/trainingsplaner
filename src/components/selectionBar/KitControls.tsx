import { PLAYER_COLORS } from '../../items/palette'
import type { Item, Kit } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { ColorGrid, Popover, PopoverSection } from '../Popover'
import { KIT_COLORS } from './options'

const dot = (color: string) => (
  <span aria-hidden className="h-4 w-4 rounded-full border-2 border-slate-500" style={{ background: color || 'linear-gradient(135deg, #64748b 50%, #cbd5e1 50%)' }} />
)

/** "👕 Trikot ▾": shirt (optional), shorts and socks of figures and jersey players in one panel (one or several). */
export function KitControls({ items, shirt = false }: { items: Item[]; shirt?: boolean }) {
  const setItemsKit = useDrillStore((s) => s.setItemsKit)
  const setElementsColor = useDrillStore((s) => s.setElementsColor)
  const ids = items.map((i) => i.id)
  const common = (part: keyof Kit) => {
    const first = items[0]?.kit?.[part] ?? ''
    return items.every((i) => (i.kit?.[part] ?? '') === first) ? first : 'mixed'
  }
  const shirtColor = items.every((i) => i.color === items[0]?.color) ? (items[0]?.color ?? '') : ''
  return (
    <Popover
      title="Trikot: Hemd, Hose und Stutzen"
      width="w-80"
      label={
        <>
          <span className="flex -space-x-1">
            {shirt && dot(shirtColor)}
            {dot(common('shorts') === 'mixed' ? '' : common('shorts') || '#ffffff')}
            {dot(common('socks') === 'mixed' ? '' : common('socks') || (items.every((i) => i.real) ? shirtColor : '#ffffff'))}
          </span>
          <span className="hidden sm:inline">Trikot</span>
        </>
      }
    >
      {shirt && (
        <PopoverSection title="Hemd">
          <ColorGrid label="Hemd" colors={PLAYER_COLORS} value={shirtColor} onSelect={(c) => setElementsColor(ids, c)} custom columns="grid-cols-10" />
        </PopoverSection>
      )}
      <PopoverSection title="Hose">
        <ColorGrid label="Hose" colors={KIT_COLORS} value={common('shorts')} onSelect={(c) => setItemsKit(ids, 'shorts', c || null)} columns="grid-cols-10" />
      </PopoverSection>
      <PopoverSection title="Stutzen">
        <ColorGrid label="Stutzen" colors={KIT_COLORS} value={common('socks')} onSelect={(c) => setItemsKit(ids, 'socks', c || null)} columns="grid-cols-10" />
      </PopoverSection>
    </Popover>
  )
}
