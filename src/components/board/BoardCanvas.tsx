import type Konva from 'konva'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Group, Layer, Rect, Shape, Stage } from 'react-konva'
import { addPoint, pageSize, strokeHit, type BoardPage, type StrokeTool } from '../../board/board'
import { useBoardStore } from '../../board/boardStore'
import { paintStroke } from '../../board/paintStroke'
import { BoardPageShapes } from './BoardPageShapes'

// The drawing surface of the drawing board. A pen (or the mouse) draws; fingers move and zoom
// the page with two fingers, and draw with one finger only while "Finger zeichnet" is on.
// While a pen touches the screen, fingers are ignored (the hand resting on the tablet).

const PADDING = 24
const ERASER_RADIUS_PX = 14
const MIN_ZOOM = 0.5
const MAX_ZOOM = 8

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
    redrawLive()
  }

  function startDrawing(e: React.PointerEvent, erase: boolean) {
    const s = useBoardStore.getState()
    const p = toPage(e.clientX, e.clientY)
    if (erase || s.tool === 'eraser') {
      eraser.current = { pointerId: e.pointerId, before: s.notebook!.pages, hit: new Set() }
      eraseAt(p.x, p.y)
      return
    }
    const tool = s.tool as StrokeTool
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
        if (live.current) cancelLive()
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
    if (live.current && live.current.pointerId === e.pointerId) {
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
    if (live.current?.pointerId === e.pointerId) {
      const { tool, color, width, points } = live.current
      live.current = null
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
                <PageContent page={page} hidden={erased} />
                <Shape
                  ref={liveShapeRef}
                  listening={false}
                  sceneFunc={(ctx: Konva.Context) => {
                    if (live.current) paintStroke(ctx._context, live.current)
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
