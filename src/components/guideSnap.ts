import type Konva from 'konva'
import { SNAP_DISTANCE_PX, snapPoint } from '../field/rulers'
import { useDrillStore } from '../store/drillStore'
import { useGuideView } from '../store/guideViewStore'

// "An Hilfslinien ausrichten": a dragged object, zone or line point snaps onto guide lines.
// The Konva nodes of the field live in field meters, so the node position is the point.

// Alt held down while dragging: no snapping for now.
let altDown = false
if (typeof window !== 'undefined') {
  const track = (e: KeyboardEvent | PointerEvent) => {
    altDown = e.altKey
  }
  window.addEventListener('keydown', track)
  window.addEventListener('keyup', track)
  window.addEventListener('pointermove', track, { capture: true, passive: true })
  window.addEventListener('blur', () => {
    altDown = false
  })
}

/** Converts a node position into field meters and back (for nodes inside a rotated zone). */
export interface SnapFrame {
  toField: (p: { x: number; y: number }) => { x: number; y: number }
  fromField: (p: { x: number; y: number }) => { x: number; y: number }
}

/** Moves the dragged node onto a guide line nearby (if guides are shown and snapping is on). */
export function snapDrag(node: Konva.Node, scale: number, frame?: SnapFrame): void {
  const view = useGuideView.getState()
  const { guides } = useDrillStore.getState()
  if (!view.guides || !view.snap || altDown || guides.length === 0 || scale <= 0) {
    if (view.active.length > 0) view.setActive([])
    return
  }
  const field = frame ? frame.toField(node.position()) : node.position()
  const snapped = snapPoint(field, guides, SNAP_DISTANCE_PX / scale)
  if (snapped.hits.length > 0) node.position(frame ? frame.fromField(snapped) : { x: snapped.x, y: snapped.y })
  const same = snapped.hits.length === view.active.length && snapped.hits.every((id) => view.active.includes(id))
  if (!same) view.setActive(snapped.hits)
}

/** The drag is over: no guide line is lit up any more. */
export function endGuideSnap(): void {
  if (useGuideView.getState().active.length > 0) useGuideView.getState().setActive([])
}
