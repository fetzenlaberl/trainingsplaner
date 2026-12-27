import type Konva from 'konva'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Group, Layer, Rect, Shape, Stage } from 'react-konva'
import { finishArrow, straightLive } from '../../board/arrows'
import { addPoint, boardId, elementsInLasso, pageSize, strokeHit, strokesBounds, strokesInLasso, type ArrowStyle, type BoardPage, type StrokeTool } from '../../board/board'
import { elementBox, elementHit, makeSymbol, MAX_TEXT_LENGTH, type BoardText } from '../../board/elements'
import { pagePxPerMeter } from '../../board/pageGeometry'
import { recognizeShape } from '../../board/shapes'
import { useBoardStore } from '../../board/boardStore'
import { paintStroke } from '../../board/paintStroke'
import { BoardPageShapes, ElementShape, StrokeShape } from './BoardPageShapes'

// The drawing surface of the drawing board. A pen (or the mouse) draws; fingers move and zoom
// the page with two fingers, and draw with one finger only while "Finger zeichnet" is on.
// While a pen touches the screen, fingers are ignored (the hand resting on the tablet).
// Holding the pen still at the end of a stroke straightens it into a shape; the lasso selects
// strokes, texts and symbols, which can then be dragged. Text and symbol tools place on a tap.

const PADDING = 24
const ERASER_RADIUS_PX = 14
const MIN_ZOOM = 0.5
const MAX_ZOOM = 8
/** Pen held still this long (and within HOLD_PX) straightens the stroke */
const HOLD_MS = 600
const HOLD_PX = 4
const SELECTION_PAD = 10
/** A finger that moves less than this is a tap (places a text or symbol) */
const TAP_PX = 8
/** How near the first lasso corner (screen pixels) a tap closes the lasso */
const LASSO_CLOSE_PX = 16
const DOUBLE_TAP_MS = 350
/** How far beside a symbol (screen pixels) it can still be grabbed */
const GRAB_PX = 4
const GRAB_TOUCH_PX = 10

/** Selects the strokes, texts and symbols inside a lasso outline (x/y pairs, at least 3 corners). */
function selectInLasso(page: BoardPage, outline: number[]) {
  if (outline.length < 6) return
  useBoardStore.getState().setSelection([...strokesInLasso(page.strokes, outline), ...elementsInLasso(page.elements, outline)])
}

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
  /** Arrows: kind and whether they stay straight */
  arrow?: ArrowStyle
  straight?: boolean
  /** Already straightened into a shape: further moves are ignored */
  snapped?: boolean
}

const PageContent = memo(function PageContent({ page, hidden }: { page: BoardPage; hidden: Set<string> }) {
  return (
    <BoardPageShapes
      page={hidden.size === 0 ? page : { ...page, strokes: page.strokes.filter((s) => !hidden.has(s.id)), elements: page.elements.filter((e) => !hidden.has(e.id)) }}
    />
  )
})

const NONE = new Set<string>()

/** `fixed`: the page stays fitted; fingers, gestures and the wheel neither move nor zoom it (full screen with the Pencil). */
export function BoardCanvas({ page, fixed = false }: { page: BoardPage; fixed?: boolean }) {
  const fixedRef = useRef(fixed)
  fixedRef.current = fixed
  const containerRef = useRef<HTMLDivElement>(null)
  const liveShapeRef = useRef<Konva.Shape>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  /** Own zoom and position; null = the page fitted into the window */
  const [zoom, setZoom] = useState<{ key: string; view: View } | null>(null)
  const [erased, setErased] = useState<Set<string>>(NONE)
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>())
  const live = useRef<Live | null>(null)
  const eraser = useRef<{ pointerId: number; before: BoardPage[]; hit: Set<string> } | null>(null)
  const pan = useRef<{ pointerId: number; x: number; y: number; startX: number; startY: number } | null>(null)
  /** Text being typed: a new one (id null) or an existing one */
  const [editing, setEditing] = useState<{ id: string | null; x: number; y: number; text: string } | null>(null)
  const pinch = useRef<{ distance: number; cx: number; cy: number; view: View } | null>(null)
  const lasso = useRef<{ pointerId: number; points: number[]; startX: number; startY: number; moved: boolean } | null>(null)
  /** Lasso corners tapped one by one (page pixels, x/y pairs); closed by the first corner or a double tap */
  const lassoCorners = useRef<number[]>([])
  const lastLassoTap = useRef<{ at: number; x: number; y: number } | null>(null)
  const pageRef = useRef(page)
  const boardTool = useBoardStore((s) => s.tool)
  /** Dragging the selection; `grabbed` = a symbol/text taken directly (not with the lasso), deselected afterwards */
  const drag = useRef<{ pointerId: number; x: number; y: number; grabbed?: boolean } | null>(null)
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 })
  /** A symbol/text is being dragged directly (no selection frame then) */
  const [grabbing, setGrabbing] = useState(false)
  const hold = useRef<{ x: number; y: number; timer: number } | null>(null)
  const selection = useBoardStore((s) => s.selection)
  const selected = page.strokes.filter((s) => selection.includes(s.id))
  const selectedElements = page.elements.filter((e) => selection.includes(e.id))
  const ppm = pagePxPerMeter(page)
  const box = unionBox([strokesBounds(selected), ...selectedElements.map((e) => elementBox(e, ppm))])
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
  const view = !fixed && zoom?.key === zoomKey ? zoom.view : fit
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
    pageRef.current = page
  })

  // Leaving the lasso drops tapped corners; Enter selects, Esc drops them, Backspace removes the last one.
  useEffect(() => {
    lassoCorners.current = []
    lastLassoTap.current = null
    liveShapeRef.current?.getLayer()?.batchDraw()
    if (boardTool !== 'lasso') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (lassoCorners.current.length === 0) return
      if (e.key === 'Enter') {
        selectInLasso(pageRef.current, lassoCorners.current)
        lassoCorners.current = []
      }
      else if (e.key === 'Escape') lassoCorners.current = []
      else if (e.key === 'Backspace' || e.key === 'Delete') lassoCorners.current = lassoCorners.current.slice(0, -2)
      else return
      e.preventDefault()
      liveShapeRef.current?.getLayer()?.batchDraw()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [boardTool])

  // Mouse wheel / trackpad: Ctrl + wheel (or pinch on the trackpad) zooms, otherwise it scrolls.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (fixedRef.current) return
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

  /**
   * Symbol tool: grabs the symbol under the pointer; move tool: the symbol or text. Returns
   * whether something was grabbed (it is then dragged like a lasso selection).
   */
  function grabAt(e: React.PointerEvent): boolean {
    const tool = useBoardStore.getState().tool
    if (tool !== 'symbol' && tool !== 'move') return false
    const p = toPage(e.clientX, e.clientY)
    const pad = (e.pointerType === 'touch' ? GRAB_TOUCH_PX : GRAB_PX) / viewRef.current.scale
    const hit = [...page.elements].reverse().find((el) => (tool === 'move' || el.kind === 'symbol') && elementHit(el, p.x, p.y, ppm, pad))
    if (!hit) return false
    useBoardStore.getState().setSelection([hit.id])
    drag.current = { pointerId: e.pointerId, x: p.x, y: p.y, grabbed: true }
    setGrabbing(true)
    return true
  }

  function startDrawing(e: React.PointerEvent, erase: boolean) {
    const s = useBoardStore.getState()
    const p = toPage(e.clientX, e.clientY)
    if (erase || s.tool === 'eraser') {
      eraser.current = { pointerId: e.pointerId, before: s.notebook!.pages, hit: new Set() }
      eraseAt(p.x, p.y)
      return
    }
    if (grabAt(e)) return
    if (s.tool === 'move') {
      pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY }
      return
    }
    if (s.tool === 'text' || s.tool === 'symbol') {
      placeAt(p.x, p.y)
      return
    }
    if (s.tool === 'lasso') {
      const b = boxRef.current
      const pad = SELECTION_PAD / viewRef.current.scale
      if (b && p.x >= b.x - pad && p.x <= b.x + b.width + pad && p.y >= b.y - pad && p.y <= b.y + b.height + pad) {
        drag.current = { pointerId: e.pointerId, x: p.x, y: p.y }
        return
      }
      if (lassoCorners.current.length === 0) s.setSelection([])
      lasso.current = { pointerId: e.pointerId, points: [p.x, p.y], startX: e.clientX, startY: e.clientY, moved: false }
      redrawLive()
      return
    }
    const tool = s.tool as StrokeTool
    if (tool === 'arrow') {
      live.current = { pointerId: e.pointerId, tool, color: s.arrowColor, width: s.arrowWidth, points: addPoint([], p.x, p.y, 1), arrow: s.arrowStyle, straight: s.arrowStraight }
      redrawLive()
      return
    }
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

  /** Text tool: edit the text under the point or start a new one. Symbol tool: place a symbol. */
  function placeAt(x: number, y: number) {
    const s = useBoardStore.getState()
    const { width, height } = pageSize(page.orientation)
    if (x < 0 || y < 0 || x > width || y > height) return
    if (s.tool === 'symbol') {
      s.addElement(makeSymbol(boardId('element'), s.symbol, x, y, page.elements))
      return
    }
    // A tap beside the open typing field only finishes it.
    if (editing) {
      commitText()
      return
    }
    const hit = [...page.elements].reverse().find((e): e is BoardText => e.kind === 'text' && elementHit(e, x, y, ppm, 6))
    setEditing(hit ? { id: hit.id, x: hit.x, y: hit.y, text: hit.text } : { id: null, x, y, text: '' })
  }

  function commitText() {
    if (!editing) return
    const s = useBoardStore.getState()
    const text = editing.text.slice(0, MAX_TEXT_LENGTH)
    if (editing.id) s.setText(editing.id, text)
    else if (text.trim()) s.addElement({ id: boardId('element'), kind: 'text', x: editing.x, y: editing.y, text, color: s.textColor, size: s.textSize, bold: s.textBold })
    setEditing(null)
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
    for (const el of page.elements) {
      if (!state.hit.has(el.id) && elementHit(el, x, y, ppm, radius)) {
        state.hit.add(el.id)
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
      // "Handfläche sperren": fingers do nothing, so a resting hand never moves the page.
      if (s.fingerLock) return
      // A hand resting on the screen while the pen draws is ignored.
      if ([...pointers.current.values()].some((p) => p.type === 'pen')) return
      const touches = [...pointers.current.values()].filter((p) => p.type === 'touch').length
      if (touches >= 2 && fixed) return
      if (touches >= 2) {
        // A second finger: stop the finger stroke, zoom and move instead.
        if (live.current || lasso.current) cancelLive()
        if (drag.current) {
          if (drag.current.grabbed) {
            s.setSelection([])
            setGrabbing(false)
          }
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
        // Symbols (and with the move tool texts) can be dragged with a finger anyway.
        if (grabAt(e)) return
        if (fixed) return
        pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY }
        return
      }
      startDrawing(e, false)
      return
    }
    // Mouse: left draws, middle or right button moves the page.
    if (e.button === 1 || e.button === 2) {
      e.preventDefault()
      if (fixed) return
      pan.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY }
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
      pan.current = { ...pan.current, x: e.clientX, y: e.clientY }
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
      // Until the pointer really moves it is a tap (a corner), not a freehand outline.
      if (!lasso.current.moved && Math.hypot(e.clientX - lasso.current.startX, e.clientY - lasso.current.startY) < TAP_PX) return
      lasso.current.moved = true
      for (const sample of events) {
        const p = toPage(sample.clientX, sample.clientY)
        lasso.current.points.push(p.x, p.y)
      }
      redrawLive()
      return
    }
    if (live.current && live.current.pointerId === e.pointerId) {
      if (live.current.snapped) return
      if (live.current.tool === 'arrow' && live.current.straight) {
        const p = toPage(e.clientX, e.clientY)
        live.current.points = straightLive(live.current.points, p.x, p.y)
        redrawLive()
        return
      }
      if (live.current.tool !== 'arrow') watchHold(e.clientX, e.clientY)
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

  /** Selects what the tapped corners plus the freehand points enclose. */
  function closeLasso(extra: number[]) {
    const outline = [...lassoCorners.current, ...extra]
    lassoCorners.current = []
    lastLassoTap.current = null
    selectInLasso(page, outline)
  }

  /** A tap with the lasso: adds a corner, or closes on the first corner / a double tap. */
  function tapLassoCorner(x: number, y: number, now: number) {
    const near = LASSO_CLOSE_PX / viewRef.current.scale
    const last = lastLassoTap.current
    lastLassoTap.current = { at: now, x, y }
    const c = lassoCorners.current
    const double = last !== null && now - last.at < DOUBLE_TAP_MS && Math.hypot(x - last.x, y - last.y) <= near
    if (double || (c.length >= 6 && Math.hypot(x - c[0], y - c[1]) <= near)) {
      closeLasso([])
      return
    }
    lassoCorners.current = [...c, x, y]
  }

  function finish(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    pointers.current.delete(e.pointerId)
    if (pinch.current && [...pointers.current.values()].filter((p) => p.type === 'touch').length < 2) pinch.current = null
    if (pan.current?.pointerId === e.pointerId) {
      const { startX, startY } = pan.current
      pan.current = null
      // A finger tap (no movement) places texts and symbols even when fingers do not draw.
      const tool = useBoardStore.getState().tool
      if (!cancelled && (tool === 'text' || tool === 'symbol') && Math.hypot(e.clientX - startX, e.clientY - startY) < TAP_PX) {
        const p = toPage(e.clientX, e.clientY)
        placeAt(p.x, p.y)
      }
    }
    if (drag.current?.pointerId === e.pointerId) {
      const p = toPage(e.clientX, e.clientY)
      const dx = p.x - drag.current.x
      const dy = p.y - drag.current.y
      const { grabbed } = drag.current
      drag.current = null
      setDragOffset({ dx: 0, dy: 0 })
      const st = useBoardStore.getState()
      if (!cancelled) st.moveMarks(st.selection, dx, dy)
      if (grabbed) {
        st.setSelection([])
        setGrabbing(false)
      }
    }
    if (lasso.current?.pointerId === e.pointerId) {
      const { points, moved } = lasso.current
      lasso.current = null
      if (!cancelled) {
        if (moved) closeLasso(points)
        else tapLassoCorner(points[0], points[1], e.timeStamp)
      }
      redrawLive()
    }
    if (live.current?.pointerId === e.pointerId) {
      const { tool, color, width, points, arrow, straight } = live.current
      live.current = null
      stopHold()
      if (!cancelled && tool === 'arrow') {
        const kept = finishArrow(points, straight === true)
        if (kept) useBoardStore.getState().addStroke({ tool, color, width, points: kept, arrow })
      } else if (!cancelled) useBoardStore.getState().addStroke({ tool, color, width, points })
      redrawLive()
    }
    if (eraser.current?.pointerId === e.pointerId) {
      const { hit, before } = eraser.current
      eraser.current = null
      if (!cancelled && hit.size > 0) useBoardStore.getState().eraseMarks([...hit], before)
      setErased(NONE)
    }
  }

  const hiddenStrokes = useMemo(() => (selection.length === 0 ? erased : new Set([...erased, ...selection])), [erased, selection])
  const editingText = editing?.id ? page.elements.find((e) => e.id === editing.id) : undefined
  const textLook = editingText?.kind === 'text' ? editingText : null

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-slate-700"
      style={{ cursor: boardTool === 'move' ? 'grab' : 'crosshair' }}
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
                {selected.length + selectedElements.length > 0 && (
                  <Group x={dragOffset.dx} y={dragOffset.dy}>
                    {selected.map((st) => (
                      <StrokeShape key={st.id} stroke={st} />
                    ))}
                    {selectedElements.map((el) => (
                      <ElementShape key={el.id} element={el} pxPerMeter={ppm} />
                    ))}
                    {box && !grabbing && (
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
                    const corners = lassoCorners.current
                    const free = lasso.current?.moved ? lasso.current.points : []
                    const all = [...corners, ...free]
                    if (all.length >= 2) {
                      const c = ctx._context
                      const k = viewRef.current.scale
                      c.save()
                      c.strokeStyle = '#10b981'
                      c.lineWidth = 2 / k
                      c.setLineDash([6 / k, 5 / k])
                      c.beginPath()
                      c.moveTo(all[0], all[1])
                      for (let i = 2; i < all.length; i += 2) c.lineTo(all[i], all[i + 1])
                      if (free.length > 0) c.closePath()
                      c.stroke()
                      c.setLineDash([])
                      for (let i = 0; i < corners.length; i += 2) {
                        const first = i === 0 && corners.length >= 6
                        c.beginPath()
                        c.arc(corners[i], corners[i + 1], (first ? LASSO_CLOSE_PX / 1.6 : 4) / k, 0, Math.PI * 2)
                        c.fillStyle = first ? '#10b981' : '#ffffff'
                        c.fill()
                        c.strokeStyle = first ? '#ffffff' : '#10b981'
                        c.stroke()
                      }
                      c.restore()
                    }
                  }}
                />
              </Group>
            </Group>
          </Layer>
        </Stage>
      )}
      {editing && (
        <TextInput
          key={editing.id ?? `${editing.x},${editing.y}`}
          value={editing.text}
          left={view.x + editing.x * view.scale}
          top={view.y + editing.y * view.scale}
          fontSize={(textLook?.size ?? useBoardStore.getState().textSize) * view.scale}
          bold={textLook?.bold ?? useBoardStore.getState().textBold}
          color={textLook?.color ?? useBoardStore.getState().textColor}
          onChange={(text) => setEditing({ ...editing, text })}
          onCommit={commitText}
          onCancel={() => setEditing(null)}
        />
      )}
      {!fixed && zoom?.key === zoomKey && (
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

function unionBox(boxes: ({ x: number; y: number; width: number; height: number } | null)[]) {
  const list = boxes.filter((b): b is NonNullable<typeof b> => b !== null)
  if (list.length === 0) return null
  const x = Math.min(...list.map((b) => b.x))
  const y = Math.min(...list.map((b) => b.y))
  return { x, y, width: Math.max(...list.map((b) => b.x + b.width)) - x, height: Math.max(...list.map((b) => b.y + b.height)) - y }
}

interface TextInputProps {
  value: string
  left: number
  top: number
  fontSize: number
  bold: boolean
  color: string
  onChange: (text: string) => void
  onCommit: () => void
  onCancel: () => void
}

/** Typing field over the page where the text will stand (Enter or leaving it keeps the text, Esc drops it). */
function TextInput({ value, left, top, fontSize, bold, color, onChange, onCommit, onCancel }: TextInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    // Focus after the tap that opened it has ended (otherwise iPadOS may close the keyboard).
    const t = window.setTimeout(() => ref.current?.focus(), 30)
    return () => window.clearTimeout(t)
  }, [])
  const finish = (keep: boolean) => {
    if (done.current) return
    done.current = true
    if (keep) onCommit()
    else onCancel()
  }
  return (
    <div className="absolute flex items-center gap-1" style={{ left, top: top - Math.max(fontSize, 20) * 0.6 }} onPointerDown={(e) => e.stopPropagation()}>
      <input
        ref={ref}
        aria-label="Text"
        value={value}
        maxLength={MAX_TEXT_LENGTH}
        placeholder="Text …"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') finish(true)
          else if (e.key === 'Escape') finish(false)
          e.stopPropagation()
        }}
        onBlur={() => finish(true)}
        className="rounded border-2 border-dashed border-emerald-500 bg-white/80 px-1 outline-none"
        style={{ fontSize: Math.max(14, fontSize), lineHeight: 1.2, fontWeight: bold ? 700 : 400, color, width: `${Math.max(6, value.length + 2)}ch`, minWidth: 120 }}
      />
      <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => finish(true)} className="rounded-md bg-emerald-600 px-2 py-1 text-sm font-semibold text-white shadow">
        Fertig
      </button>
    </div>
  )
}
