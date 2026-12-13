import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/**
 * One tap between "on the grass" (painted on the pitch, tilts with it in 3D) and "upright"
 * (stands up in 3D) for texts, crests and pictures. The same as "Ebene" in their menus.
 */
export function GrassButton({ item }: { item: Item }) {
  const setTextLook = useDrillStore((s) => s.setTextLook)
  const setPictureFlat = useDrillStore((s) => s.setPictureFlat)
  const onGrass = item.type === 'text' ? item.textFlat === true : item.flat === true
  const toggle = () => {
    if (item.type === 'text') setTextLook([item.id], { textFlat: !onGrass })
    else setPictureFlat([item.id], !onGrass)
  }
  return (
    <button
      type="button"
      aria-pressed={onGrass}
      className={`${buttonClass} ${onGrass ? 'bg-emerald-700 text-white hover:bg-emerald-600' : ''}`}
      title={
        onGrass
          ? 'Liegt auf dem Rasen und geht in 3D mit der Perspektive mit. Antippen: aufrecht stellen.'
          : 'Steht in 3D aufrecht. Antippen: flach auf den Rasen legen, dann geht es mit der Perspektive mit.'
      }
      onClick={toggle}
    >
      {onGrass ? '▱ Auf dem Rasen' : '▯ Aufrecht'}
    </button>
  )
}
