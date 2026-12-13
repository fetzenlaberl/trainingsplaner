import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/** Text appears letter by letter in the animation (phase AB4). */
export function TypeInButton({ ids, on }: { ids: string[]; on: boolean }) {
  const setItemsTypeIn = useDrillStore((s) => s.setItemsTypeIn)
  return (
    <button
      type="button"
      aria-pressed={on}
      className={on ? `${buttonClass.replace('bg-slate-800 ', '').replace('text-slate-200 ', '').replace('hover:bg-slate-700 ', '')} bg-emerald-600 text-white hover:bg-emerald-500` : buttonClass}
      title={
        on
          ? 'Wird in der Animation Buchstabe für Buchstabe eingetippt. Antippen: gleich ganz zeigen.'
          : 'In der Animation Buchstabe für Buchstabe eintippen: beim Erscheinen, wenn sich der Text ändert, und in der ersten Szene zu Beginn. Auch im Video.'
      }
      onClick={() => setItemsTypeIn(ids, !on)}
    >
      ⌨ Eintippen
    </button>
  )
}
