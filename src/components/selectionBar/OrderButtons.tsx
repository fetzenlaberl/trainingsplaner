import { useDrillStore } from '../../store/drillStore'
import { buttonClass } from '../ui'

/** Brings the selection to the front or sends it to the back. */
export function OrderButtons({ ids }: { ids: string[] }) {
  const reorder = useDrillStore((s) => s.reorder)
  return (
    <>
      <button
        type="button"
        className={buttonClass}
        title="In den Vordergrund: über die anderen Objekte legen (Zonen bleiben immer unter Linien und Objekten)"
        onClick={() => reorder(ids, 'front')}
      >
        ⬆ Vordergrund
      </button>
      <button
        type="button"
        className={buttonClass}
        title="In den Hintergrund: unter die anderen Objekte legen"
        onClick={() => reorder(ids, 'back')}
      >
        ⬇ Hintergrund
      </button>
    </>
  )
}
