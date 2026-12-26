import { useCallback, useEffect, useRef } from 'react'
import type { OwnTurf } from '../field/pitchStyle'
import type { DrillContent } from '../store/drillStore'
import { useDrillStore } from '../store/drillStore'
import { useTurfEditor } from '../store/turfEditorStore'

/** After this pause without a change (color picker, arrow keys) the change counts as finished. */
const PAUSE_MS = 600

/**
 * Changes of the own turf that show at once while a slider, color or stroke is being moved, and
 * become a single undo step when it is let go.
 */
export function useLiveTurf(): { change: (turf: OwnTurf) => void; finish: () => void } {
  const before = useRef<DrillContent | null>(null)
  const timer = useRef(0)

  const finish = useCallback(() => {
    window.clearTimeout(timer.current)
    const start = before.current
    if (!start) return
    before.current = null
    useTurfEditor.getState().setLive(false)
    useDrillStore.getState().pushHistory(start)
  }, [])

  const change = useCallback(
    (turf: OwnTurf) => {
      const drill = useDrillStore.getState()
      if (!before.current) {
        before.current = drill.snapshot()
        useTurfEditor.getState().setLive(true)
      }
      drill.setTurf(turf, true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(finish, PAUSE_MS)
    },
    [finish],
  )

  useEffect(() => {
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      finish()
    }
  }, [finish])

  return { change, finish }
}
