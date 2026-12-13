import type { Item } from '../../model/types'
import { DISC_TYPES } from '../../perspective/upright'
import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

const onGrass = (item: Item) => (item.type === 'text' ? item.textFlat === true : item.flat === true)

/**
 * One tap between "on the grass" (painted on the pitch, tilts with it in 3D) and "upright"
 * (stands up in 3D) for texts, crests, pictures and player discs (phase AB1).
 */
export function GrassButton({ items }: { items: Item[] }) {
  const setTextLook = useDrillStore((s) => s.setTextLook)
  const setPictureFlat = useDrillStore((s) => s.setPictureFlat)
  const all = items.length > 0 && items.every(onGrass)
  const discs = items.some((i) => DISC_TYPES.includes(i.type))
  const toggle = () => {
    const texts = items.filter((i) => i.type === 'text').map((i) => i.id)
    const others = items.filter((i) => i.type !== 'text').map((i) => i.id)
    if (texts.length > 0) setTextLook(texts, { textFlat: !all })
    if (others.length > 0) setPictureFlat(others, !all)
  }
  return (
    <button
      type="button"
      aria-pressed={all}
      className={`${buttonClass} ${all ? 'bg-emerald-700 text-white hover:bg-emerald-600' : ''}`}
      title={
        all
          ? 'Liegt auf dem Rasen und geht in 3D mit der Perspektive mit. Antippen: aufrecht stellen.'
          : discs
            ? 'Steht in 3D aufrecht. Antippen: als Scheibe flach auf den Rasen legen, mit Nummer und Name, in 3D perspektivisch.'
            : 'Steht in 3D aufrecht. Antippen: flach auf den Rasen legen, dann geht es mit der Perspektive mit.'
      }
      onClick={toggle}
    >
      {all ? '▱ Auf dem Rasen' : '▯ Aufrecht'}
    </button>
  )
}
