import { useRef } from 'react'
import { useDrillStore, type DrillContent } from '../../store/drillStore'

/** Slider that records one undo step per move (live changes in between). */
export function useLiveStep() {
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)
  return {
    begin: () => {
      beforeRef.current ??= snapshot()
    },
    finish: () => {
      if (beforeRef.current) pushHistory(beforeRef.current)
      beforeRef.current = null
    },
  }
}
