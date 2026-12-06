import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Rect } from '../field/dimensions'
import type { Layout } from '../field/layout'
import type { Orientation } from '../field/orientation'
import {
  axisAlong,
  fieldToScreen,
  formatGuideMeters,
  guideDirection,
  RULER_SIZE,
  rulerOrigin,
  rulerTicks,
  screenToField,
} from '../field/rulers'
import type { Guide } from '../model/types'
import { useDrillStore } from '../store/drillStore'
import { useGuideView } from '../store/guideViewStore'

const GUIDE_COLOR = '#22d3ee'
/** Width of the invisible grip around a guide line (px). */
const GRIP = 10

interface RulerOverlayProps {
  layout: Layout
  /** Visible field area in view coordinates */
  vr: Rect
  orientation: Orientation
  width: number
  height: number
  /** Guide lines can be dragged (not while drawing a line) */
  interactive: boolean
  /** Guide line that an object just snapped to (lit up) */
  activeGuideId?: string | null
}

/** Guide being dragged: an existing one (id) or a new one pulled out of a ruler. */
interface Drag {
  id: string | null
  axis: Guide['axis']
  /** Screen pixel of the line */
  pixel: number
  /** Over a ruler: dropping removes the guide */
  overRuler: boolean
}

/**
 * Rulers along the four edges of the drawing area and the guide lines ("Hilfslinien").
 * Pull a guide out of a ruler, drag it to move it, drag it back onto a ruler to remove it.
 * HTML on top of the pitch; never part of an export.
 */
export function RulerOverlay({ layout, vr, orientation, width, height, interactive, activeGuideId }: RulerOverlayProps) {
  const view = useGuideView()
  const guides = useDrillStore((s) => s.guides)
  const [drag, setDrag] = useState<Drag | null>(null)

  const horizontalAxis = axisAlong('horizontal', orientation)
  const verticalAxis = axisAlong('vertical', orientation)
  const isOverRuler = (x: number, y: number) =>
    view.rulers && (x < RULER_SIZE || y < RULER_SIZE || x > width - RULER_SIZE || y > height - RULER_SIZE)

  function startDrag(e: ReactPointerEvent, id: string | null, axis: Guide['axis']) {
    e.preventDefault()
    e.stopPropagation()
    const box = (e.currentTarget as HTMLElement).closest('[data-ruler-overlay]')!.getBoundingClientRect()
    const local = (ev: { clientX: number; clientY: number }) => ({ x: ev.clientX - box.left, y: ev.clientY - box.top })
    const pixelOf = (p: { x: number; y: number }) => (guideDirection(axis, orientation) === 'vertical' ? p.x : p.y)
    const first = local(e)
    let current: Drag = { id, axis, pixel: pixelOf(first), overRuler: id === null }
    setDrag(current)
    const onMove = (ev: PointerEvent) => {
      const p = local(ev)
      current = { ...current, pixel: pixelOf(p), overRuler: isOverRuler(p.x, p.y) }
      setDrag(current)
      if (current.id && !current.overRuler) useDrillStore.getState().moveGuide(current.id, screenToField(axis, current.pixel, layout, vr, orientation))
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const store = useDrillStore.getState()
      const at = screenToField(axis, current.pixel, layout, vr, orientation)
      if (current.overRuler) {
        if (current.id) store.removeGuide(current.id)
      } else if (current.id) store.moveGuide(current.id, at)
      else {
        store.addGuide(axis, at)
        // A new guide must be seen.
        if (!useGuideView.getState().guides) useGuideView.getState().set({ guides: true })
      }
      setDrag(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const shown = view.guides ? guides.filter((g) => g.id !== drag?.id) : []
  const label = drag ? formatGuideMeters(screenToField(drag.axis, drag.pixel, layout, vr, orientation) - rulerOrigin()) : ''

  return (
    <div data-ruler-overlay className="pointer-events-none absolute inset-0 select-none">
      {shown.map((guide) => (
        <GuideLine
          key={guide.id}
          direction={guideDirection(guide.axis, orientation)}
          pixel={fieldToScreen(guide.axis, guide.at, layout, vr, orientation)}
          active={guide.id === activeGuideId}
          interactive={interactive}
          title={`Hilfslinie bei ${formatGuideMeters(guide.at - rulerOrigin())} – ziehen zum Verschieben, aufs Lineal ziehen zum Entfernen`}
          onPointerDown={(e) => startDrag(e, guide.id, guide.axis)}
        />
      ))}
      {drag && (
        <>
          <GuideLine direction={guideDirection(drag.axis, orientation)} pixel={drag.pixel} active={!drag.overRuler} removing={drag.overRuler} interactive={false} />
          <span
            className="absolute rounded bg-slate-900/90 px-1.5 py-0.5 text-xs text-cyan-200 tabular-nums"
            style={
              guideDirection(drag.axis, orientation) === 'vertical'
                ? { left: drag.pixel + 6, top: RULER_SIZE + 6 }
                : { top: drag.pixel + 6, left: RULER_SIZE + 6 }
            }
          >
            {drag.overRuler ? (drag.id ? 'Loslassen entfernt' : 'Ins Feld ziehen') : label}
          </span>
        </>
      )}
      {view.rulers && (
        <>
          {(['top', 'bottom'] as const).map((side) => (
            <Ruler
              key={side}
              side={side}
              ticks={rulerTicks(horizontalAxis, 0, width, rulerOrigin(), layout, vr, orientation)}
              length={width}
              interactive={interactive}
              title="Ziehen: waagerechte Hilfslinie ins Feld"
              // A guide out of the top/bottom ruler runs across the screen (horizontal line).
              onPointerDown={(e) => startDrag(e, null, verticalAxis)}
            />
          ))}
          {(['left', 'right'] as const).map((side) => (
            <Ruler
              key={side}
              side={side}
              ticks={rulerTicks(verticalAxis, 0, height, rulerOrigin(), layout, vr, orientation)}
              length={height}
              interactive={interactive}
              title="Ziehen: senkrechte Hilfslinie ins Feld"
              onPointerDown={(e) => startDrag(e, null, horizontalAxis)}
            />
          ))}
          {/* Corners where two rulers meet */}
          {[
            { left: 0, top: 0 },
            { right: 0, top: 0 },
            { left: 0, bottom: 0 },
            { right: 0, bottom: 0 },
          ].map((pos, i) => (
            <div key={i} className="absolute bg-slate-800" style={{ ...pos, width: RULER_SIZE, height: RULER_SIZE }} />
          ))}
        </>
      )}
    </div>
  )
}

function GuideLine({
  direction,
  pixel,
  active,
  removing = false,
  interactive,
  title,
  onPointerDown,
}: {
  direction: 'vertical' | 'horizontal'
  pixel: number
  active: boolean
  removing?: boolean
  interactive: boolean
  title?: string
  onPointerDown?: (e: ReactPointerEvent) => void
}) {
  const vertical = direction === 'vertical'
  const color = removing ? '#f87171' : GUIDE_COLOR
  return (
    <div
      role={interactive ? 'separator' : undefined}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      title={interactive ? title : undefined}
      onPointerDown={interactive ? onPointerDown : undefined}
      className={`absolute ${interactive ? 'pointer-events-auto' : ''}`}
      style={{
        ...(vertical
          ? { left: pixel - GRIP / 2, top: 0, bottom: 0, width: GRIP, cursor: 'col-resize' }
          : { top: pixel - GRIP / 2, left: 0, right: 0, height: GRIP, cursor: 'row-resize' }),
        touchAction: 'none',
      }}
    >
      <div
        className="absolute"
        style={{
          ...(vertical
            ? { left: GRIP / 2 - 0.5, top: 0, bottom: 0, borderLeft: `${active ? 2 : 1}px dashed ${color}` }
            : { top: GRIP / 2 - 0.5, left: 0, right: 0, borderTop: `${active ? 2 : 1}px dashed ${color}` }),
          opacity: active || removing ? 1 : 0.8,
        }}
      />
    </div>
  )
}

function Ruler({
  side,
  ticks,
  length,
  interactive,
  title,
  onPointerDown,
}: {
  side: 'top' | 'bottom' | 'left' | 'right'
  ticks: ReturnType<typeof rulerTicks>
  length: number
  interactive: boolean
  title: string
  onPointerDown: (e: ReactPointerEvent) => void
}) {
  const horizontal = side === 'top' || side === 'bottom'
  const style = horizontal
    ? { left: 0, right: 0, [side]: 0, height: RULER_SIZE }
    : { top: 0, bottom: 0, [side]: 0, width: RULER_SIZE }
  // Ticks grow from the edge that touches the field.
  const inner = side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left'
  return (
    <div
      aria-label={horizontal ? 'Lineal waagerecht' : 'Lineal senkrecht'}
      title={interactive ? title : undefined}
      onPointerDown={interactive ? onPointerDown : undefined}
      className={`absolute overflow-hidden bg-slate-800/95 text-slate-300 ${interactive ? 'pointer-events-auto' : ''}`}
      style={{ ...style, cursor: interactive ? (horizontal ? 'row-resize' : 'col-resize') : undefined, touchAction: 'none' }}
    >
      {ticks
        .filter((t) => t.pixel >= 0 && t.pixel <= length)
        .map((t) => (
          <div key={t.meters}>
            <div
              className="absolute bg-slate-400"
              style={
                horizontal
                  ? { left: t.pixel, width: 1, height: t.major ? 9 : 4, [inner]: 0 }
                  : { top: t.pixel, height: 1, width: t.major ? 9 : 4, [inner]: 0 }
              }
            />
            {t.major && (
              <span
                className="absolute text-[10px] leading-none tabular-nums"
                style={
                  horizontal
                    ? { left: t.pixel + 2, [side]: 2 }
                    : { top: t.pixel + 2, [side]: 1, writingMode: 'vertical-rl' }
                }
              >
                {String(t.meters).replace('.', ',')}
              </span>
            )}
          </div>
        ))}
    </div>
  )
}
