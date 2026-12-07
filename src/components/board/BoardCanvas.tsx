import type Konva from 'konva'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Group, Layer, Rect, Shape, Stage } from 'react-konva'
import { addPoint, pageSize, strokeHit, strokesBounds, strokesInLasso, type BoardPage, type StrokeTool } from '../../board/board'
import { recognizeShape } from '../../board/shapes'
import { useBoardStore } from '../../board/boardStore'
import { paintStroke } from '../../board/paintStroke'
import { BoardPageShapes, StrokeShape } from './BoardPageShapes'

// The drawing surface of the drawing board. A pen (or the mouse) draws; fingers move and zoom
// the page with two fingers, and draw with one finger only while "Finger zeichnet" is on.
// While a pen touches the screen, fingers are ignored (the hand resting on the tablet).
// Holding the pen still at the end of a stroke straightens it into a shape; the lasso selects
// strokes, which can then be dragged.

const PADDING = 24
const ERASER_RADIUS_PX = 14
const MIN_ZOOM = 0.5
const MAX_ZOOM = 8
/** Pen held still this long (and within HOLD_PX) straightens the stroke */
const HOLD_MS = 600
const HOLD_PX = 4
const SELECTION_PAD = 10

interface View {
  scale: number
  x: number
  y: number
}

interface Live {
  pointerId: number
  tool: StrokeTool
  color: string
  width: number
  points: number[]
  /** Already straightened into a shape: further moves are ignored */
  snapped?: boolean
}

const PageContent = memo(function PageContent({ page, hidden }: { page: BoardPage; hidden: Set<string> }) {
  return <BoardPageShapes page={hidden.size === 0 ? page : { ...page, strokes: page.strokes.filter((s) => !hidden.has(s.id)) }} />
})

const NONE = new Set<string>()

export function BoardCanvas({ page }: { page: BoardPage }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const liveShapeRef = useRef<Konva.Shape>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  /** Own zoom and position; null = the page fitted into the window */
  const [zoom, setZoom] = useState<{ key: string; view: View } | null>(null)
  const [erased, setErased] = useState<Set<string>>(NONE)
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>())
  const live = useRef<Live | null>(null)
  const eraser = useRef<{ pointerId: number; before: BoardPage[]; hit: Set<string> } | null>(null)
  const pan = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const pinch = useRef<{ distance: number; cx: number; cy: number; view: View } | null>(null)
  const lasso = useRef<{ pointerId: number; points: number[] } | null>(null)
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 })
  const hold = useRef<{ x: number; y: number; timer: number } | null>(null)
  const selection = useBoardStore((s) => s.selection)
  const selected = page.strokes.filter((s) => selection.includes(s.id))
  const box = strokesBounds(selected)
  const boxRef = useRef(box)
  useEffect(() => () => {
    if (hold.current) window.clearTimeout(hold.current.timer)
  }, [])

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const paper = pageSize(page.orientation)
  const fitScale = Math.max(0.01, Math.min((size.width - 2 * PADDING) / paper.width, (size.height - 2 * PADDING) / paper.height))
  const fit: View = { scale: fitScale, x: (size.width - paper.width * fitScale) / 2, y: (size.height - paper.height * fitScale) / 2 }
  // The zoom belongs to the page orientation; turning the page fits it again.
  const zoomKey = page.orientation
  const view = zoom?.key === zoomKey ? zoom.view : fit
  const viewRef = useRef(view)
  const setView = (next: View) => {
    const scale = Math.min(fitScale * MAX_ZOOM, Math.max(fitScale * MIN_ZOOM, next.scale))
    setZoom({ key: zoomKey, view: { ...next, scale } })
  }
  const setViewRef = useRef(setView)
  useLayoutEffect(() => {
    viewRef.current = view
    setViewRef.current = setView
    boxRef.current = box
  })

  // Mouse wheel / trackpad: Ctrl + wheel (or pinch on the trackpad) zooms, otherwise it scrolls.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const v = viewRef.current
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect()
        const factor = Math.exp(-e.deltaY * 0.01)
        const px = e.clientX - rect.left
        const py = e.clientY - rect.top
        const scale = v.scale * factor
        setViewRef.current({ scale, x: px - ((px - v.x) * scale) / v.scale, y: py - ((py - v.y) * scale) / v.scale })
      } else {
        setViewRef.current({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const toPage = (clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect()
    const v = viewRef.current
    return { x: (clientX - rect.left - v.x) / v.scale, y: (clientY - rect.top - v.y) / v.scale }
  }
  const redrawLive = () => liveShapeRef.current?.getLayer()?.batchDraw()
  const pressureOf = (e: PointerEvent | React.PointerEvent) => (e.pointerType === 'pen' ? e.pressure || 0.5 : 1)

  function cancelLive() {
    live.current = null
    lasso.current = null
    stopHold()
    redrawLive()
  }

  function stopHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }

  /** Restarts the hold timer whenever the pen moves more than a few pixels. */
  function watchHold(clientX: number, clientY: number) {
    if (!useBoardStore.getState().straighten) return
    if (hold.current && Math.hypot(clientX - hold.current.x, clientY - hold.current.y) <= HOLD_PX) return
    stopHold()
    const current = live.current
    const timer = window.setTimeout(() => {
      if (live.current !== current || !current || current.snapped) return
      const shape = recognizeShape(current.points)
      if (!shape) return
      current.points = shape.points
      current.snapped = true
      redrawLive()
    }, HOLD_MS)
    hold.current = { x: clientX, y: clientY, timer }
  }

  function startDrawing(e: React.PointerEvent, erase: boolean) {
    const s = useBoardStore.getState()
    const p = toPage(e.clientX, e.clientY)
    if (erase || s.tool === 'eraser') {
      eraser.current = { pointerId: e.pointerId, before: s.notebook!.pages, hit: new Set() }
      eraseAt(p.x, p.y)
      return
    }
    if (s.tool === 'lasso') {
      const b = boxRef.current
      const pad = SELECTION_PAD / viewRef.current.scale
      if (b && p.x >= b.x - pad && p.x <= b.x + b.width + pad && p.y >= b.y - pad && p.y <= b.y + b.height + pad) {
        drag.current = { pointerId: e.pointerId, x: p.x, y: p.y }
        return
      }
      s.setSelection([])
      lasso.current = { pointerId: e.pointerId, points: [p.x, p.y] }
      redrawLive()
      return
    }
    const tool = s.tool as StrokeTool
    watchHold(e.clientX, e.clientY)
    live.current = {
      pointerId: e.pointerId,
      tool,
      color: tool === 'marker' ? s.markerColor : s.penColor,
      width: tool === 'marker' ? s.markerWidth : s.penWidth,
      points: addPoint([], p.x, p.y, pressureOf(e)),
    }
    redrawLive()
  }

  function eraseAt(x: number, y: number) {
    const state = eraser.current
    if (!state) return
    const radius = ERASER_RADIUS_PX / viewRef.current.scale
    let changed = false
    for (const s of page.strokes) {
      if (!state.hit.has(s.id) && strokeHit(s, x, y, radius)) {
        state.hit.add(s.id)
        changed = true
      }
    }
    if (changed) setErased(new Set(state.hit))
  }

  function startPinch() {
    const touches = [...pointers.current.values()].filter((p) => p.type === 'touch')
    if (touches.length < 2) return
    const [a, b] = touches
    pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view: viewRef.current }
    pan.current = null
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const el = containerRef.current
    if (!el) return
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      // not supported: moves still arrive while over the page
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType })
    const s = useBoardStore.getState()
    if (e.pointerType === 'pen') {
      // The first pen turns finger drawing off (like notes apps): fingers then move the page.
      if (s.fingerDraws) s.setSettings({ fingerDraws: false })
      // Pen button 5 (eraser end of some pens) erases.
      startDrawing(e, e.button === 5 || (e.buttons & 32) !== 0)
      return
    }
    if (e.pointerType === 'touch') {
      // A hand resting on the screen while the pen draws is ignored.
      if ([...pointers.current.values()].some((p) => p.type === 'pen')) return
      const touches = [...pointers.current.values()].filter((p) => p.type === 'touch').length
      if (touches >= 2) {
        // A second finger: stop the finger stroke, zoom and move instead.
        if (live.current || lasso.current) cancelLive()
        if (drag.current) {
          drag.current = null
          setDragOffset({ dx: 0, dy: 0 })
        }
        if (eraser.current) {
          eraser.current = null
          setErased(NONE)
        }
        startPinch()
        return
      }
      if (!s.fingerDraws) {
        pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
        return
      }
      startDrawing(e, false)
      return
    }
    // Mouse: left draws, middle or right button moves the page.
    if (e.button === 1 || e.button === 2) {
      e.preventDefault()
      pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
      return
    }
    if (e.button === 0) startDrawing(e, false)
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType })
    if (pinch.current) {
      const touches = [...pointers.current.values()].filter((p) => p.type === 'touch')
      if (touches.length >= 2) {
        const [a, b] = touches
        const start = pinch.current
        const factor = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, start.distance)
        const rect = containerRef.current!.getBoundingClientRect()
        const cx = (a.x + b.x) / 2 - rect.left
        const cy = (a.y + b.y) / 2 - rect.top
        const scx = start.cx - rect.left
        const scy = start.cy - rect.top
        const scale = start.view.scale * factor
        setView({ scale, x: cx - ((scx - start.view.x) * scale) / start.view.scale, y: cy - ((scy - start.view.y) * scale) / start.view.scale })
      }
      return
    }
    if (pan.current && pan.current.pointerId === e.pointerId) {
      const v = viewRef.current
      setView({ ...v, x: v.x + e.clientX - pan.current.x, y: v.y + e.clientY - pan.current.y })
      pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
      return
    }
    const samples = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : []
    const events = samples.length > 0 ? samples : [e.nativeEvent]
    if (drag.current && drag.current.pointerId === e.pointerId) {
      const p = toPage(e.clientX, e.clientY)
      setDragOffset({ dx: p.x - drag.current.x, dy: p.y - drag.current.y })
      return
    }
    if (lasso.current && lasso.current.pointerId === e.pointerId) {
      for (const sample of events) {
        const p = toPage(sample.clientX, sample.clientY)
        lasso.current.points.push(p.x, p.y)
      }
      redrawLive()
      return
    }
    if (live.current && live.current.pointerId === e.pointerId) {
      if (live.current.snapped) return
      watchHold(e.clientX, e.clientY)
      let points = live.current.points
      const minStep = 0.8 / viewRef.current.scale
      for (const sample of events) {
        const p = toPage(sample.clientX, sample.clientY)
        points = addPoint(points, p.x, p.y, pressureOf(sample), minStep)
      }
      live.current.points = points
      redrawLive()
      return
    }
    if (eraser.current && eraser.current.pointerId === e.pointerId) {
      for (const sample of events) {
        const p = toPage(sample.clientX, sample.clientY)
        eraseAt(p.x, p.y)
      }
    }
  }

  function finish(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    pointers.current.delete(e.pointerId)
    if (pinch.current && [...pointers.current.values()].filter((p) => p.type === 'touch').length < 2) pinch.current = null
    if (pan.current?.pointerId === e.pointerId) pan.current = null
    if (drag.current?.pointerId === e.pointerId) {
      const p = toPage(e.clientX, e.clientY)
      const dx = p.x - drag.current.x
      const dy = p.y - drag.current.y
      drag.current = null
      setDragOffset({ dx: 0, dy: 0 })
      const st = useBoardStore.getState()
      if (!cancelled) st.moveStrokes(st.selection, dx, dy)
    }
    if (lasso.current?.pointerId === e.pointerId) {
      const points = lasso.current.points
      lasso.current = null
      if (!cancelled) useBoardStore.getState().setSelection(strokesInLasso(page.strokes, points))
      redrawLive()
    }
    if (live.current?.pointerId === e.pointerId) {
      const { tool, color, width, points } = live.current
      live.current = null
      stopHold()
      if (!cancelled) useBoardStore.getState().addStroke({ tool, color, width, points })
      redrawLive()
    }
    if (eraser.current?.pointerId === e.pointerId) {
      const { hit, before } = eraser.current
      eraser.current = null
      if (!cancelled && hit.size > 0) useBoardStore.getState().eraseStrokes([...hit], before)
      setErased(NONE)
    }
  }

  const hiddenStrokes = useMemo(() => (selection.length === 0 ? erased : new Set([...erased, ...selection])), [erased, selection])

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-slate-700"
      style={{ cursor: 'crosshair' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {size.width > 0 && (
        <Stage width={size.width} height={size.height} listening={false}>
          <Layer>
            <Group x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}>
              <Rect width={paper.width} height={paper.height} fill="#ffffff" shadowColor="#000000" shadowBlur={24 / view.scale} shadowOpacity={0.35} />
              <Group clipX={0} clipY={0} clipWidth={paper.width} clipHeight={paper.height}>
                <PageContent page={page} hidden={hiddenStrokes} />
                {selected.length > 0 && (
                  <Group x={dragOffset.dx} y={dragOffset.dy}>
                    {selected.map((st) => (
                      <StrokeShape key={st.id} stroke={st} />
                    ))}
                    {box && (
                      <Rect
                        x={box.x - SELECTION_PAD / view.scale}
                        y={box.y - SELECTION_PAD / view.scale}
                        width={box.width + (2 * SELECTION_PAD) / view.scale}
                        height={box.height + (2 * SELECTION_PAD) / view.scale}
                        stroke="#10b981"
                        strokeWidth={2 / view.scale}
                        dash={[8 / view.scale, 6 / view.scale]}
                        fill="rgba(16,185,129,0.06)"
                        listening={false}
                      />
                    )}
                  </Group>
                )}
                <Shape
                  ref={liveShapeRef}
                  listening={false}
                  sceneFunc={(ctx: Konva.Context) => {
                    if (live.current) paintStroke(ctx._context, live.current)
                    const l = lasso.current
                    if (l && l.points.length >= 4) {
                      const c = ctx._context
                      c.save()
                      c.strokeStyle = '#10b981'
                      c.lineWidth = 2 / viewRef.current.scale
                      c.setLineDash([6 / viewRef.current.scale, 5 / viewRef.current.scale])
                      c.beginPath()
                      c.moveTo(l.points[0], l.points[1])
                      for (let i = 2; i < l.points.length; i += 2) c.lineTo(l.points[i], l.points[i + 1])
                      c.closePath()
                      c.stroke()
                      c.restore()
                    }
                  }}
                />
              </Group>
            </Group>
          </Layer>
        </Stage>
      )}
      {zoom?.key === zoomKey && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setZoom(null)}
          className="absolute right-3 bottom-3 rounded-md bg-slate-900/85 px-3 py-1.5 text-sm font-semibold text-slate-200 shadow hover:bg-slate-800"
        >
          Einpassen
        </button>
      )}
    </div>
  )
}
