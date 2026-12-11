import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/** Black and white for texts, text boxes, crests and pictures; the colors stay saved. */
export function MonoButton({ ids, on }: { ids: string[]; on: boolean }) {
  const setItemsMono = useDrillStore((s) => s.setItemsMono)
  return (
    <button
      type="button"
      aria-pressed={on}
      className={on ? `${buttonClass.replace('bg-slate-800 ', '').replace('text-slate-200 ', '').replace('hover:bg-slate-700 ', '')} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
      title={on ? 'Schwarz-Weiß: antippen bringt die Farben zurück' : 'In Graustufen zeigen (Farben bleiben gespeichert) – auch in PNG, PDF und Video'}
      onClick={() => setItemsMono(ids, !on)}
    >
      ◐ Schwarz-Weiß
    </button>
  )
}
