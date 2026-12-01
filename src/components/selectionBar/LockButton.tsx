import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/** Fixes the selection (no more moving by accident) or frees it again. */
export function LockButton({ ids, locked }: { ids: string[]; locked: boolean }) {
  const setLocked = useDrillStore((s) => s.setLocked)
  return (
    <button
      type="button"
      aria-pressed={locked}
      className={`${buttonClass} ${locked ? 'bg-amber-600 text-white hover:bg-amber-500' : ''}`}
      title={
        locked
          ? 'Fixiert: lässt sich nicht verschieben. Antippen zum Lösen.'
          : 'Fixieren: lässt sich nicht mehr aus Versehen verschieben oder auswählen (wieder lösen über „🔒 Fixierte auswählen“)'
      }
      onClick={() => setLocked(ids, !locked)}
    >
      {locked ? '🔓 Lösen' : '🔒 Fixieren'}
    </button>
  )
}
