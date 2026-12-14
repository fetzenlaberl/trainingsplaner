import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { ColorGrid, Popover, PopoverSection } from '../Popover'
import { KIT_COLORS } from './options'

/** "◐ Zweifarbig": right half of round players in a second color (one or several). */
export function HalfColorControls({ items }: { items: Item[] }) {
  const setItemsKit = useDrillStore((s) => s.setItemsKit)
  const ids = items.map((i) => i.id)
  const first = items[0]?.kit?.half ?? ''
  const value = items.every((i) => (i.kit?.half ?? '') === first) ? first : 'mixed'
  const main = items[0]?.color ?? '#ffffff'
  return (
    <Popover
      title="Zweifarbig: rechte Hälfte in einer zweiten Farbe"
      width="w-80"
      label={
        <>
          <span
            aria-hidden
            className="h-4 w-4 rounded-full border-2 border-slate-500"
            style={{ background: `linear-gradient(90deg, ${main} 50%, ${value && value !== 'mixed' ? value : main} 50%)` }}
          />
          <span className="hidden sm:inline">Zweifarbig</span>
        </>
      }
    >
      <PopoverSection title="Zweite Hälfte">
        <ColorGrid label="Zweite Hälfte" colors={KIT_COLORS.map((c) => (c.value === '' ? { ...c, name: 'Einfarbig' } : c))} value={value} onSelect={(c) => setItemsKit(ids, 'half', c || null)} columns="grid-cols-10" />
      </PopoverSection>
    </Popover>
  )
}
