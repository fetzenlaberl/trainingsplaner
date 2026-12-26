import type Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { Layer, Stage, Transformer } from 'react-konva'
import { fieldSize, getViewport } from '../field/dimensions'
import { clampToRect, fitViewport, isInsideRect, pixelsToMeters } from '../field/layout'
import { fromView, viewRect, viewRotation } from '../field/orientation'
import { cameraDistance, type FitArea, fitProjected } from '../perspective/perspective'
import { defaultView, panBy, zoomAround, zoomedLayout, zoomToRect, type ViewState, type ZoomContext } from '../field/zoom'
import { spaceKey } from '../hooks/spaceKey'
import { useViewGestures, type ViewGestureState } from '../hooks/useViewGestures'
import { elementsInRect, rectFromPoints } from '../store/selection'
import { MIN_ZONE_SIZE, zoneExtent } from '../items/zones'
import { distance } from '../lines/geometry'
import { defaultPattern } from '../lines/styles'
import type { LineType, Point } from '../model/types'
import { frameAt } from '../animation/interpolate'
import { ghostsFor, trailsFor } from '../animation/ghosts'
import { snapToItem } from '../model/snap'
import { ITEM_EXTENT } from '../items/palette'
import { usePreloadFigures } from '../realfigures/figureImages'
import { MIN_HIT_RADIUS_PX } from './FieldItems'
import { useGhostStore } from '../store/ghostStore'
import { currentScene, selectZones, useDrillStore } from '../store/drillStore'
import { usePlaybackStore } from '../store/playbackStore'
import { playScenes } from '../animation/playScenes'
import { cameraAt, sceneCamera } from '../perspective/camera'
import { hasBallHeight } from '../lines/ballHeight'
import { CAPTION_BACKGROUND, CAPTION_FONT, captionAt, sceneNumberAt, captionBand, captionFontSize, type CaptionBand } from '../animation/caption'
import { useToolStore } from '../store/toolStore'
import { LineHandles } from './FieldLines'
import { ZoneCornerHandles } from './FieldZones'
import { hasDirectCorners } from '../items/zones'
import { FieldView } from './FieldView'
import { LineShape } from './LineShape'
import { QuickMenu } from './QuickMenu'
import { CrestDialog } from './CrestDialog'
import { TextBoxDialog } from './TextBoxDialog'
import { TrashBin } from './TrashBin'
import { FieldQuickButtons } from './FieldQuickButtons'
import { groundItems, UprightItems } from './UprightItems'
import { StadiumUpright } from './StadiumUpright'
import { GroundGl } from './GroundGl'
import { hasDepth, isLightPitch, paintCellAt, paintCells, paintStroke } from '../field/pitchStyle'
import { useTurfEditor } from '../store/turfEditorStore'
import { TurfPaintGrid } from './TurfPaintGrid'
import { TurfPictureFrame } from './TurfPictureFrame'
import { makeProjector } from '../perspective/upright'
import { ZoomControls } from './ZoomControls'
import { RulerOverlay } from './RulerOverlay'
import { TitleCardOverlay } from './TitleCardOverlay'
import { titleCardShownIn } from '../animation/titleCard'
import { RULER_SIZE, SNAP_DISTANCE_PX, snapPoint } from '../field/rulers'
import { cancelArea, finishArea, tapArea, undoAreaCorner } from './areaTool'
import { cancelLasso, finishLasso, tapLasso, undoLassoCorner } from './lassoTool'
import { LassoDraft } from './LassoDraft'
import { AreaDraft, AREA_CLOSE_PX } from './AreaDraft'
import { useGuideView } from '../store/guideViewStore'
import { clampShare, footnoteColor, footnoteFontSize, footnoteLean, footnoteText, isLeft, isTop, useFootnoteStore } from '../settings/footnote'
import { addStrokePoint, isFreehand, simplifyPath, strokeLength } from '../lines/freehand'
import { useSelectionStyle } from '../settings/selectionLook'

const PADDING = 12
/** Shorter strokes (meters) are treated as accidental taps. */
const MIN_LINE_LENGTH = 0.5
/** Zoom step of the + and − buttons */
const BUTTON_ZOOM_FACTOR = 1.25

/** Lets other components (the sidebar) drop items onto the pitch. */
export interface DropTarget {
  /** Converts a screen position to meters, or null if it is not over the visible field. */
  toMeters: (clientX: number, clientY: number) => { x: number; y: number } | null
  /** Current pixels per meter */
  scale: number
  /** Screen rotation of the field in degrees (portrait: -90) */
  rotation: number
}

/** Degrees per pixel when dragging in the 3D view. */
const ORBIT_TURN_PER_PX = 0.4
const ORBIT_TILT_PER_PX = 0.2

interface PitchStageProps {
  dropTargetRef: RefObject<DropTarget | null>
  /** Trash bin in the corner (off in the phone view, which has no editing tools) */
  showTrash?: boolean
}

/** The field area (with run-off) in container pixels, cut to the container (when zoomed in). */
function visibleFieldArea(layout: { scale: number; offsetX: number; offsetY: number }, vr: { width: number; height: number }, size: { width: number; height: number }): FitArea {
  const x0 = Math.max(0, layout.offsetX)
  const y0 = Math.max(0, layout.offsetY)
  const x1 = Math.min(size.width, layout.offsetX + vr.width * layout.scale)
  const y1 = Math.min(size.height, layout.offsetY + vr.height * layout.scale)
  return { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) }
}

/** CSS transform that shows the stage tilted like a TV camera view (same model as the export warp). */
function perspectiveStyle(
  width: number,
  height: number,
  tilt: number | null,
  turn = 0,
  dist = cameraDistance(width, height),
  fitArea: FitArea | null = null,
): CSSProperties | undefined {
  if (tilt === null || width <= 0 || height <= 0) return undefined
  const fit = fitProjected(width, height, tilt, width, height, turn, dist, fitArea)
  return {
    transformOrigin: 'center center',
    transform: `translate(${fit.offsetX}px, ${fit.offsetY}px) scale(${fit.scale}) perspective(${dist}px) rotateX(${tilt}deg) rotateZ(${turn}deg)`,
  }
}

/** Konva stage that fills its container and scales the pitch to fit. */
export function PitchStage({ dropTargetRef, showTrash = true }: PitchStageProps) {
  const selection = useSelectionStyle()
  const fieldType = useDrillStore((s) => s.fieldType)
  const pitch = useDrillStore((s) => s.pitch)
  const addLine = useDrillStore((s) => s.addLine)
  const addStrokeLine = useDrillStore((s) => s.addStrokeLine)
  const images = useDrillStore((s) => s.images)
  const penOnly = useToolStore((s) => s.penOnly)
  const select = useDrillStore((s) => s.select)
  const selectedId = useDrillStore((s) => s.selectedId)
  const updateZone = useDrillStore((s) => s.updateZone)
  const sceneZones = useDrillStore(selectZones)
  const scenes = useDrillStore((s) => s.scenes)
  const sceneIndex = useDrillStore((s) => s.sceneIndex)
  const time = usePlaybackStore((s) => s.time)
  // Camera of the moment: of the selected scene, or gliding between scenes while playing.
  const perspective = useDrillStore((s) => cameraAt(s.scenes, s.camera, s.sceneIndex, time).tilt)
  const turn = useDrillStore((s) => cameraAt(s.scenes, s.camera, s.sceneIndex, time).turn)
  const ownDistance = useDrillStore((s) => cameraAt(s.scenes, s.camera, s.sceneIndex, time).distance)
  const tool = useToolStore((s) => s.tool)
  const hand = useTurfEditor((s) => s.hand)
  const paintingTurf = hand === 'paint' && pitch.turf?.pattern === 'painted' && time === null
  const movingTurf = hand === 'move' && pitch.turf?.picture !== undefined && pitch.turf.picture.mode !== 'grass' && time === null
  const lineColor = useToolStore((s) => s.lineColor)
  const linePattern = useToolStore((s) => s.linePattern)
  const lineWeight = useToolStore((s) => s.lineWeight)
  const lineHeadChoice = useToolStore((s) => s.lineHead)
  const lineTailChoice = useToolStore((s) => s.lineTail)
  const lineHeightChoice = useToolStore((s) => s.lineHeight)
  const numberSteps = useToolStore((s) => s.numberSteps)
  const sameStepOn = useToolStore((s) => s.sameStep)
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  /** Line being drawn: start and end, or all points of a freehand stroke */
  const [draft, setDraft] = useState<Point[] | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  /** "Fläche zeichnen": where the mouse is, for the dashed edge to the next corner */
  const [areaHover, setAreaHover] = useState<Point | null>(null)
  /** Freehand part of the lasso while the finger or mouse is dragging */
  const [lassoStroke, setLassoStroke] = useState<Point[]>([])
  /** "⬚ Bereich": the next rectangle zooms into that area instead of selecting */
  const [zoomAreaMode, setZoomAreaMode] = useState(false)
  /** Selection rectangle in container pixels while it is being dragged */
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  /** Size (meters) shown while a zone is being resized */
  const [resizeInfo, setResizeInfo] = useState<{ width: number; height: number } | null>(null)
  // Zoom belongs to one field type; switching the field type shows the whole field again.
  const [zoomState, setZoomState] = useState<{ key: string; view: ViewState } | null>(null)
  const latestRef = useRef<ViewGestureState | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.floor(width), height: Math.floor(height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => () => cleanupRef.current?.(), [])

  const viewport = getViewport(fieldType, pitch.area, pitch.surround)
  // Fitting and zooming work on the (possibly rotated) view of the field.
  const vr = viewRect(viewport, pitch.orientation)
  // Rulers (editing only, flat view) take a strip on every side, so the field moves in.
  const rulersOn = useGuideView((s) => s.rulers) && showTrash && perspective === null
  const baseLayout = fitViewport(vr, size.width, size.height, PADDING + (rulersOn ? RULER_SIZE : 0))
  const zoomCtx: ZoomContext = { viewport: vr, container: size, baseScale: baseLayout.scale }
  // Zoom belongs to one field type and orientation; switching shows the whole field again.
  const zoomKey = `${fieldType}-${pitch.orientation}-${pitch.area?.length ?? 0}x${pitch.area?.width ?? 0}`
  const view = zoomState?.key === zoomKey ? zoomState.view : defaultView(vr)
  const layout = baseLayout.scale > 0 ? zoomedLayout(view, zoomCtx) : baseLayout
  const setView = (next: ViewState) => setZoomState({ key: zoomKey, view: next })
  // Own camera distance: relative to the visible field area (as in the exports), so the view
  // looks the same in every window size; otherwise the usual distance from the window size.
  const cameraDist =
    ownDistance !== null && layout.scale > 0
      ? ownDistance * Math.max(vr.width, vr.height) * layout.scale
      : cameraDistance(size.width, size.height)
  // With an own distance the visible field area fills the view (as in the exports), not the whole window.
  const fitArea: FitArea | null = ownDistance !== null && layout.scale > 0 ? visibleFieldArea(layout, vr, size) : null

  useEffect(() => {
    latestRef.current = { view, ctx: zoomCtx }
  })

  const touchCountRef = useViewGestures(containerRef, latestRef, setView, () => {
    // A second finger means zoom/pan: cancel drawing, panning and item drags.
    cleanupRef.current?.()
    stageRef.current?.find((node: Konva.Node) => node.isDragging()).forEach((node) => node.stopDrag())
  })

  /** A tapped area corner snaps to guide lines (when snapping is on). */
  function snapAreaPoint(p: Point): Point {
    const { guides: showGuides, snap } = useGuideView.getState()
    const guides = useDrillStore.getState().guides
    if (!showGuides || !snap || guides.length === 0) return p
    const snapped = snapPoint(p, guides, SNAP_DISTANCE_PX / layout.scale)
    return { x: snapped.x, y: snapped.y }
  }

  // "Lasso": Enter selects, Escape drops the outline, Backspace removes the last corner.
  useEffect(() => {
    if (tool !== 'lasso') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (useToolStore.getState().lassoPoints.length === 0) return
      if (e.key === 'Enter') finishLasso()
      else if (e.key === 'Escape') cancelLasso()
      else if (e.key === 'Backspace' || e.key === 'Delete') undoLassoCorner()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tool])

  /** Lasso: a tap adds a corner; dragging draws the outline freehand and selects on release. */
  function startLasso(e: KonvaEventObject<PointerEvent>, start: Point) {
    cleanupRef.current?.()
    const startX = e.evt.clientX
    const startY = e.evt.clientY
    let stroke: Point[] = []
    const onMove = (ev: PointerEvent) => {
      if (stroke.length === 0 && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return
      const p = clientToMeters(ev.clientX, ev.clientY)
      if (!p) return
      stroke = stroke.length === 0 ? [start, p] : [...stroke, p]
      setLassoStroke(stroke)
    }
    const onUp = () => {
      cleanup()
      if (stroke.length === 0) tapLasso(start, AREA_CLOSE_PX / layout.scale)
      else if (!finishLasso(stroke)) cancelLasso()
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setLassoStroke([])
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  // "Fläche zeichnen": Enter closes the area, Escape drops it, Backspace removes the last corner.
  useEffect(() => {
    if (tool !== 'area') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (useToolStore.getState().areaPoints.length === 0) return
      if (e.key === 'Enter') finishArea()
      else if (e.key === 'Escape') cancelArea()
      else if (e.key === 'Backspace' || e.key === 'Delete') undoAreaCorner()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tool])

  const zoomByButton = (factor: number) =>
    setView(zoomAround(view, zoomCtx, factor, size.width / 2, size.height / 2))
  const animating = time !== null
  // 3D ground drawn by the graphics card; false = WebGL 2 missing, the CSS 3D view is shown instead.
  const [glGround, setGlGround] = useState(true)
  const caption = useDrillStore((s) => captionAt(s.scenes, s.sceneIndex, time))
  const sceneNumber = useDrillStore((s) => sceneNumberAt(s.scenes, s.sceneIndex, time))
  // The 3D view is for watching and presenting only; editing happens in the flat view.
  const locked = animating || perspective !== null
  const drawing = tool !== 'select' && !animating
  const stepTiming = useDrillStore((s) => s.stepTiming)
  const faceRun = useDrillStore((s) => s.faceRun)
  const autoPose = useDrillStore((s) => s.autoPose)
  // A drill with one scene and numbered lines plays its steps; the drill itself stays as drawn.
  const played = playScenes(scenes, stepTiming)
  usePreloadFigures(played, pitch.orientation, { steps: stepTiming, face: faceRun, pose: autoPose }, perspective === null)
  const frame = animating ? frameAt(played, time, { steps: stepTiming, face: faceRun, pose: autoPose }) : null
  const items = frame ? frame.items : scenes[sceneIndex].items
  const lines = frame ? frame.lines : scenes[sceneIndex].lines
  const zones = frame ? frame.zones : scenes[sceneIndex].zones
  // "👻 Vorherige Szenen": earlier scenes faded underneath, only while editing in the flat view.
  const ghostsOn = useGhostStore((s) => s.on)
  const showGhosts = ghostsOn && !animating && perspective === null && sceneIndex > 0
  const ghosts = useMemo(() => (showGhosts ? ghostsFor(scenes, sceneIndex) : undefined), [showGhosts, scenes, sceneIndex])
  // Where moved players came from in the previous scene (dashed trail), while editing.
  const showTrails = !animating && perspective === null && sceneIndex > 0
  const trails = useMemo(
    () => (showTrails ? trailsFor(scenes, sceneIndex, (item) => ITEM_EXTENT[item.type] * item.size) : undefined),
    [showTrails, scenes, sceneIndex],
  )
  const selectedZone =
    tool === 'select' && !animating ? sceneZones.find((z) => z.id === selectedId) : undefined
  // A fixed zone gets no resize/rotate handles.
  const handledZone = selectedZone?.locked ? undefined : selectedZone
  const editingCornersId = useToolStore((s) => s.editingCornersId)
  const editingContentId = useToolStore((s) => s.editingContentId)
  const setEditingContentId = useToolStore((s) => s.setEditingContentId)
  const cornerMode = handledZone !== undefined && editingCornersId === handledZone.id
  const transformedZone = cornerMode ? undefined : handledZone

  // Selecting something else ends corner editing.
  useEffect(() => {
    const { editingCornersId: editing, setEditingCornersId } = useToolStore.getState()
    if (editing && editing !== selectedId) setEditingCornersId(null)
  }, [selectedId])

  // Attach the resize/rotate handles to the selected zone's Konva node.
  useEffect(() => {
    const transformer = transformerRef.current
    if (!transformer) return
    const node = transformedZone ? stageRef.current?.findOne(`#${transformedZone.id}`) : undefined
    transformer.nodes(node ? [node] : [])
    transformer.getLayer()?.batchDraw()
  }, [transformedZone])

  function clientToMeters(clientX: number, clientY: number): Point | null {
    const el = containerRef.current
    if (!el || layout.scale <= 0) return null
    const rect = el.getBoundingClientRect()
    return fromView(pixelsToMeters(layout, vr, clientX - rect.left, clientY - rect.top), pitch.orientation)
  }

  useEffect(() => {
    dropTargetRef.current = {
      scale: layout.scale,
      rotation: viewRotation(pitch.orientation),
      toMeters: (clientX, clientY) => {
        const pos = clientToMeters(clientX, clientY)
        return perspective === null && pos && isInsideRect(viewport, pos.x, pos.y) ? pos : null
      },
    }
  })

  /** Dragging on empty space moves the zoomed-in view. */
  function startPan(e: KonvaEventObject<PointerEvent>) {
    cleanupRef.current?.()
    let last = { x: e.evt.clientX, y: e.evt.clientY }
    const onMove = (ev: PointerEvent) => {
      const latest = latestRef.current
      if (!latest) return
      setZoomState({
        key: zoomKey,
        view: panBy(latest.view, latest.ctx, ev.clientX - last.x, ev.clientY - last.y),
      })
      last = { x: ev.clientX, y: ev.clientY }
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', cleanup)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', cleanup)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  // Escape leaves the zoom-area mode.
  useEffect(() => {
    if (!zoomAreaMode) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setZoomAreaMode(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomAreaMode])

  /** Rectangle for "⬚ Bereich": zooms so the area fills the screen; a tap zooms in around that point. */
  function startZoomArea(e: KonvaEventObject<PointerEvent>) {
    const el = containerRef.current
    if (!el) return
    cleanupRef.current?.()
    const rect = el.getBoundingClientRect()
    const start = { x: e.evt.clientX - rect.left, y: e.evt.clientY - rect.top }
    let end = start
    const onMove = (ev: PointerEvent) => {
      end = { x: ev.clientX - rect.left, y: ev.clientY - rect.top }
      setMarquee({ x1: start.x, y1: start.y, x2: end.x, y2: end.y })
    }
    const onUp = () => {
      cleanup()
      setZoomAreaMode(false)
      if (Math.hypot(end.x - start.x, end.y - start.y) < 8) {
        setView(zoomAround(view, zoomCtx, 2, start.x, start.y))
        return
      }
      // Zooming works in view coordinates (already rotated in portrait).
      const a = pixelsToMeters(layout, vr, Math.min(start.x, end.x), Math.min(start.y, end.y))
      const b = pixelsToMeters(layout, vr, Math.max(start.x, end.x), Math.max(start.y, end.y))
      setView(zoomToRect(zoomCtx, { minX: a.x, minY: a.y, maxX: b.x, maxY: b.y }))
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setMarquee(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  /** Dragging on empty space spans a selection rectangle; a tap clears the selection. */
  function startMarquee(e: KonvaEventObject<PointerEvent>) {
    const el = containerRef.current
    if (!el) return
    cleanupRef.current?.()
    const rect = el.getBoundingClientRect()
    const additive = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey || useToolStore.getState().multiSelect
    const start = { x: e.evt.clientX - rect.left, y: e.evt.clientY - rect.top }
    let end = start
    const onMove = (ev: PointerEvent) => {
      end = { x: ev.clientX - rect.left, y: ev.clientY - rect.top }
      setMarquee({ x1: start.x, y1: start.y, x2: end.x, y2: end.y })
    }
    const onUp = () => {
      cleanup()
      if (Math.hypot(end.x - start.x, end.y - start.y) < 5) {
        if (!additive) select(null)
        return
      }
      // Convert all four corners, so the rectangle is right in portrait and when zoomed too.
      const corners = [
        [start.x, start.y],
        [end.x, start.y],
        [end.x, end.y],
        [start.x, end.y],
      ].map(([x, y]) => clientToMeters(x + rect.left, y + rect.top))
      if (corners.some((c) => c === null)) return
      const state = useDrillStore.getState()
      const ids = elementsInRect(currentScene(state), rectFromPoints(corners as Point[]), useToolStore.getState().showLocked)
      state.selectMany(additive ? [...new Set([...state.selectedIds, ...ids])] : ids)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setMarquee(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  /** Turf editor: a tap or stroke switches the cells of the own mowing pattern (one undo step). */
  function startTurfPaint(e: KonvaEventObject<PointerEvent>) {
    const first = clientToMeters(e.evt.clientX, e.evt.clientY)
    const state = useDrillStore.getState()
    const turf = state.pitch.turf
    if (!first || !turf?.paint) return
    const field = fieldSize(fieldType, pitch.area)
    const cell = paintCellAt(turf.paint, field, first.x, first.y)
    if (cell < 0) return
    cleanupRef.current?.()
    const before = state.snapshot()
    const { mirror, setLive } = useTurfEditor.getState()
    // The first cell decides: a stroke over dark cells makes them light, and the other way round.
    const light = turf.paint.cells[cell] !== '1'
    let paint = turf.paint
    let last = first
    const paintTo = (to: Point) => {
      const next = paintCells(paint, paintStroke(paint, field, last, to), light, mirror)
      last = to
      if (next === paint) return
      paint = next
      useDrillStore.getState().setTurf({ ...turf, paint }, true)
    }
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.evt.pointerId) return
      // A second finger means pinch: stop painting.
      if (touchCountRef.current > 1) return cleanup()
      const events = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : []
      for (const sample of events.length > 0 ? events : [ev]) {
        const p = clientToMeters(sample.clientX, sample.clientY)
        if (p) paintTo(p)
      }
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', cleanup)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setLive(false)
      useDrillStore.getState().pushHistory(before)
    }
    setLive(true)
    paintTo(first)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', cleanup)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  /** Turf editor: dragging anywhere on the pitch moves the picture along (one undo step). */
  function startTurfMove(e: KonvaEventObject<PointerEvent>) {
    const first = clientToMeters(e.evt.clientX, e.evt.clientY)
    const state = useDrillStore.getState()
    const turf = state.pitch.turf
    const picture = turf?.picture
    if (!first || !turf || !picture) return
    cleanupRef.current?.()
    const before = state.snapshot()
    const { setLive } = useTurfEditor.getState()
    const field = fieldSize(fieldType, pitch.area)
    const within = (v: number, max: number) => Math.round(Math.min(max, Math.max(0, v)) * 10) / 10
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.evt.pointerId) return
      if (touchCountRef.current > 1) return cleanup()
      const p = clientToMeters(ev.clientX, ev.clientY)
      if (!p) return
      setLive(true)
      const place = { x: within(picture.x + p.x - first.x, field.length), y: within(picture.y + p.y - first.y, field.width) }
      useDrillStore.getState().setTurf({ ...turf, picture: { ...picture, ...place } }, true)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', cleanup)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setLive(false)
      useDrillStore.getState().pushHistory(before)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', cleanup)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  function handlePointerDown(e: KonvaEventObject<PointerEvent>) {
    if (touchCountRef.current > 1 || perspective !== null) return
    if (zoomAreaMode) {
      if (e.evt.pointerType !== 'mouse' || e.evt.button === 0) startZoomArea(e)
      return
    }
    const onEmptySpace = e.target === e.target.getStage()
    // Middle mouse button or space + drag move the view (anywhere, in every tool).
    if ((e.evt.pointerType === 'mouse' && e.evt.button === 1) || spaceKey.down) {
      spaceKey.usedForPan = spaceKey.down
      startPan(e)
      return
    }
    if (paintingTurf || movingTurf) {
      if (e.evt.pointerType !== 'mouse' || e.evt.button === 0) (paintingTurf ? startTurfPaint : startTurfMove)(e)
      return
    }
    if (tool === 'select' || animating) {
      if (!onEmptySpace) return
      if (animating) return
      if (e.evt.pointerType !== 'mouse' || e.evt.button === 0) startMarquee(e)
      return
    }
    if (e.evt.pointerType === 'mouse' && e.evt.button !== 0) return
    // "Nur Stift zeichnet": a finger moves the view instead of drawing.
    if (penOnly && e.evt.pointerType === 'touch') {
      startPan(e)
      return
    }
    const pointer = clientToMeters(e.evt.clientX, e.evt.clientY)
    if (!pointer || !isInsideRect(viewport, pointer.x, pointer.y)) return
    if (tool === 'lasso') {
      startLasso(e, pointer)
      return
    }
    if (tool === 'area') {
      // A corner snaps to guide lines like everything else.
      tapArea(snapAreaPoint(pointer), AREA_CLOSE_PX / layout.scale)
      return
    }
    // Starting on a player: the line starts at his centre (like on the tactics board).
    const start =
      snapToItem(scenes[sceneIndex].items, pointer, (item) =>
        Math.max((ITEM_EXTENT[item.type] * item.size) / 2, MIN_HIT_RADIUS_PX / layout.scale),
      ) ?? pointer
    const lineType: LineType = tool
    const freehand = isFreehand(lineType)
    cleanupRef.current?.()
    let stroke: Point[] = [start]
    setDraft([start, start])

    const endAt = (ev: PointerEvent): Point => {
      const pos = clientToMeters(ev.clientX, ev.clientY) ?? start
      return clampToRect(viewport, pos.x, pos.y)
    }
    const style = {
      pattern: linePattern === 'auto' ? undefined : linePattern,
      weight: lineWeight,
      numbered: numberSteps,
      sameStep: sameStepOn,
      head: lineHeadChoice === 'auto' ? undefined : lineHeadChoice,
      tail: lineTailChoice,
      height: lineHeightChoice,
    }
    const onMove = (ev: PointerEvent) => {
      if (!freehand) {
        setDraft([start, endAt(ev)])
        return
      }
      // Pens report extra points between frames; use them all for a smooth stroke.
      const events = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : []
      for (const sample of events.length > 0 ? events : [ev]) stroke = addStrokePoint(stroke, endAt(sample))
      setDraft(stroke.length > 1 ? stroke : [start, start])
    }
    const onUp = (ev: PointerEvent) => {
      cleanup()
      if (freehand) {
        stroke = addStrokePoint(stroke, endAt(ev))
        if (strokeLength(stroke) >= MIN_LINE_LENGTH) addStrokeLine(lineType, simplifyPath(stroke), lineColor, style)
        return
      }
      const end = endAt(ev)
      if (distance(start, end) >= MIN_LINE_LENGTH) addLine(lineType, start, end, lineColor, style)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', cleanup)
      cleanupRef.current = null
      setDraft(null)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', cleanup)
    cleanupRef.current = cleanup
  }

  /** 3D view: dragging on the pitch turns it (left/right) and tilts it (up/down). */
  function startOrbit(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || touchCountRef.current > 1) return
    const target = e.currentTarget
    const pointerId = e.pointerId
    let last = { x: e.clientX, y: e.clientY }
    try {
      target.setPointerCapture(pointerId)
    } catch {
      // not supported: window listeners below still work
    }
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      // A second finger means pinch: stop turning.
      if (touchCountRef.current > 1) return stop()
      const state = useDrillStore.getState()
      const camera = sceneCamera(currentScene(state), state.camera)
      const { setCamera } = state
      setCamera({ turn: camera.turn - (ev.clientX - last.x) * ORBIT_TURN_PER_PX, tilt: camera.tilt - (ev.clientY - last.y) * ORBIT_TILT_PER_PX })
      last = { x: ev.clientX, y: ev.clientY }
    }
    const stop = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  // The caption band lies along the bottom edge of the pitch (in 3D: of the whole view, like in the video).
  const titleCard = useDrillStore((s) => s.titleCard)
  const drillTitle = useDrillStore((s) => s.title)
  // The picture area as in an export: the pitch in the flat view, the whole view in 3D.
  const pictureBox = {
    left: perspective !== null ? 0 : layout.offsetX,
    top: perspective !== null ? 0 : layout.offsetY,
    width: perspective !== null ? size.width : vr.width * layout.scale,
    height: perspective !== null ? size.height : vr.height * layout.scale,
  }
  const captionBox: CaptionBox | null = (() => {
    // With a title card the caption is its subtitle, not a band at the bottom.
    if (!caption || titleCardShownIn(titleCard, sceneNumber) || size.width <= 0 || layout.scale <= 0) return null
    const left = perspective !== null ? 0 : Math.max(0, layout.offsetX)
    const right = perspective !== null ? size.width : Math.min(size.width, layout.offsetX + vr.width * layout.scale)
    const bottom = perspective !== null ? size.height : Math.min(size.height, layout.offsetY + vr.height * layout.scale)
    const fieldWidth = perspective !== null ? size.width : vr.width * layout.scale
    const fieldHeight = perspective !== null ? size.height : vr.height * layout.scale
    // Font sized like in an exported picture of the whole pitch, lines broken for the visible width (zoom).
    const band = captionBand(caption, right - left, fieldHeight, measureCaption, captionFontSize(fieldWidth, fieldHeight))
    return band ? { left, right, bottom, band } : null
  })()

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-none overflow-hidden"
      // Prevents the browser's auto-scroll when panning with the middle mouse button.
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault()
      }}
      // The pitch has its own quick menu instead of the browser menu.
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={perspective !== null ? startOrbit : undefined}
      style={{ cursor: zoomAreaMode ? 'zoom-in' : drawing || paintingTurf ? 'crosshair' : movingTurf ? 'move' : undefined }}
    >
      {size.width > 0 && size.height > 0 && layout.scale > 0 && (
        <div
          className="h-full w-full"
          style={{
            ...perspectiveStyle(size.width, size.height, perspective, turn, cameraDist, fitArea),
            // With the WebGL ground the stage only draws the flat picture for it.
            visibility: perspective !== null && glGround ? 'hidden' : undefined,
          }}
        >
          <Stage
            ref={stageRef}
            width={size.width}
            height={size.height}
            onPointerDown={handlePointerDown}
            onPointerMove={(e) => {
              if ((tool !== 'area' && tool !== 'lasso') || e.evt.pointerType !== 'mouse') return
              const p = clientToMeters(e.evt.clientX, e.evt.clientY)
              setAreaHover(p ? (tool === 'area' ? snapAreaPoint(p) : p) : null)
            }}
            onPointerLeave={() => setAreaHover(null)}
          >
            <Layer>
              <FieldView
                fieldType={fieldType}
                pitch={pitch}
                items={perspective !== null ? groundItems(items) : items}
                spots={items}
                lines={lines}
                zones={zones}
                viewport={viewport}
                scale={layout.scale}
                offsetX={layout.offsetX}
                offsetY={layout.offsetY}
                interactive={tool === 'select' && !locked && !zoomAreaMode && !paintingTurf && !movingTurf}
                images={images}
                ghosts={ghosts}
                trails={trails}
              >
                {paintingTurf && pitch.turf?.paint && <TurfPaintGrid paint={pitch.turf.paint} size={fieldSize(fieldType, pitch.area)} scale={layout.scale} />}
                {movingTurf && <TurfPictureFrame picture={pitch.turf!.picture!} scale={layout.scale} />}
                {tool === 'area' && <AreaDraft scale={layout.scale} hover={areaHover} />}
                {tool === 'lasso' && <LassoDraft scale={layout.scale} hover={areaHover} stroke={lassoStroke} />}
                {draft && tool !== 'select' && tool !== 'area' && tool !== 'lasso' && (
                  <LineShape
                    type={tool}
                    points={draft}
                    smooth
                    pattern={linePattern === 'auto' ? defaultPattern(tool) : linePattern}
                    weight={lineWeight}
                    head={lineHeadChoice === 'auto' ? undefined : lineHeadChoice}
                    tail={lineTailChoice}
                    height={hasBallHeight(tool) ? lineHeightChoice : undefined}
                    color={lineColor}
                    scale={layout.scale}
                    opacity={0.7}
                  />
                )}
                {tool === 'select' && !animating && <LineHandles scale={layout.scale} />}
                {cornerMode && selectedZone && <ZoneCornerHandles zone={selectedZone} scale={layout.scale} />}
              </FieldView>
              <Transformer
                ref={transformerRef}
                visible={transformedZone !== undefined}
                rotateEnabled
                flipEnabled={false}
                ignoreStroke
                keepRatio={false}
                // Corners of a zone are dragged one by one (see FieldZones); the frame keeps only
                // the side handles for the size, and the rotation handle.
                enabledAnchors={
                  transformedZone && hasDirectCorners(transformedZone)
                    ? ['top-center', 'middle-left', 'middle-right', 'bottom-center']
                    : undefined
                }
                onTransformStart={() => {
                  if (selectedZone) useToolStore.getState().setDraggingId(selectedZone.id)
                }}
                anchorSize={14}
                anchorCornerRadius={3}
                rotateAnchorOffset={28}
                rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
                rotationSnapTolerance={6}
                borderStroke={selection.color}
                anchorStroke={selection.color}
                boundBoxFunc={(oldBox, newBox) =>
                  Math.abs(newBox.width) < MIN_ZONE_SIZE * layout.scale ||
                  Math.abs(newBox.height) < MIN_ZONE_SIZE * layout.scale
                    ? oldBox
                    : newBox
                }
                onTransform={(e) => {
                  if (!selectedZone) return
                  const extent = zoneExtent(selectedZone)
                  setResizeInfo({
                    width: extent.width * e.target.scaleX(),
                    height: extent.height * e.target.scaleY(),
                  })
                }}
                onTransformEnd={(e) => {
                  setResizeInfo(null)
                  useToolStore.getState().setDraggingId(null)
                  if (!selectedZone) return
                  const node = e.target
                  const change = {
                    x: node.x(),
                    y: node.y(),
                    width: selectedZone.width * node.scaleX(),
                    height: selectedZone.height * node.scaleY(),
                    rotation: node.rotation(),
                    // Free corners stretch along with the zone.
                    corners:
                      selectedZone.corners?.map((p) => ({ x: p.x * node.scaleX(), y: p.y * node.scaleY() })) ?? null,
                  }
                  // The size is stored in meters; the node itself is never left scaled.
                  node.scale({ x: 1, y: 1 })
                  updateZone(selectedZone.id, change)
                }}
              />
            </Layer>
          </Stage>
        </div>
      )}
      {perspective !== null && size.width > 0 && size.height > 0 && layout.scale > 0 && (
        <GroundGl
          stageRef={stageRef}
          width={size.width}
          height={size.height}
          tilt={perspective}
          turn={turn}
          dist={cameraDist}
          fitArea={fitArea}
          playing={animating}
          depth={hasDepth(pitch)}
          onAvailable={setGlGround}
        />
      )}
      {perspective !== null && size.width > 0 && size.height > 0 && layout.scale > 0 && (
        // Standing items on top of the tilted field: untilted, smaller towards the back.
        <div className="pointer-events-none absolute inset-0">
          <Stage width={size.width} height={size.height} listening={false}>
            <Layer listening={false}>
              {(pitch.surround?.kind === 'stadium' || pitch.surround?.kind === 'arena') && (
                <StadiumUpright
                  surround={pitch.surround}
                  field={fieldSize(fieldType, pitch.area)}
                  images={images}
                  project={makeProjector(
                    {
                      viewport,
                      orientation: pitch.orientation,
                      scale: layout.scale,
                      offsetX: layout.offsetX,
                      offsetY: layout.offsetY,
                      width: size.width,
                      height: size.height,
                    },
                    perspective,
                    size.width,
                    size.height,
                    turn,
                    cameraDist,
                    fitArea,
                  )}
                />
              )}
              <UprightItems
                items={items}
                pitchColor={pitch.color}
                orientation={pitch.orientation}
                images={images}
                field={fieldSize(fieldType, pitch.area)}
                project={makeProjector(
                  {
                    viewport,
                    orientation: pitch.orientation,
                    scale: layout.scale,
                    offsetX: layout.offsetX,
                    offsetY: layout.offsetY,
                    width: size.width,
                    height: size.height,
                  },
                  perspective,
                  size.width,
                  size.height,
                  turn,
                  cameraDist,
                  fitArea,
                )}
              />
            </Layer>
          </Stage>
        </div>
      )}
      {perspective !== null && time === null && (
        <div className="absolute inset-x-0 top-0 bottom-0 flex items-start justify-center p-3 sm:px-36">
          <span className="pointer-events-none rounded-md bg-slate-900/85 px-3 py-1 text-center text-sm text-slate-200">
            3D-Ansicht – ziehen zum Drehen und Neigen · zum Bearbeiten in der Zeitleiste ausschalten
          </span>
        </div>
      )}
      {size.width > 0 && layout.scale > 0 && titleCard && (
        <TitleCardOverlay card={titleCard} title={drillTitle} subtitle={caption} box={pictureBox} sceneNumber={sceneNumber} />
      )}
      {size.width > 0 && layout.scale > 0 && captionBox && (
        <CaptionOverlay text={caption} box={captionBox} containerWidth={size.width} containerHeight={size.height} />
      )}
      {size.width > 0 && layout.scale > 0 && (
        <FootnoteOverlay
          lift={captionBox?.band.height ?? 0}
          // In 3D the footnote stays upright in the corner of the view, like in the export.
          left={perspective !== null ? 0 : Math.max(0, layout.offsetX)}
          top={perspective !== null ? 0 : Math.max(0, layout.offsetY)}
          right={perspective !== null ? size.width : Math.min(size.width, layout.offsetX + vr.width * layout.scale)}
          bottom={perspective !== null ? size.height : Math.min(size.height, layout.offsetY + vr.height * layout.scale)}
          fieldWidth={perspective !== null ? size.width : vr.width * layout.scale}
          fieldHeight={perspective !== null ? size.height : vr.height * layout.scale}
          containerWidth={size.width}
          containerHeight={size.height}
          onWhitePitch={isLightPitch(pitch.color)}
        />
      )}
      <QuickMenu />
      {editingContentId &&
        (items.find((i) => i.id === editingContentId)?.type === 'crest' ? (
          <CrestDialog key={editingContentId} itemId={editingContentId} onClose={() => setEditingContentId(null)} />
        ) : (
          <TextBoxDialog key={editingContentId} itemId={editingContentId} onClose={() => setEditingContentId(null)} />
        ))}
      {marquee && (
        <div
          className={`pointer-events-none absolute border ${
            zoomAreaMode ? 'border-emerald-400 bg-emerald-400/15' : 'border-sky-400 bg-sky-400/15'
          }`}
          style={{
            left: Math.min(marquee.x1, marquee.x2),
            top: Math.min(marquee.y1, marquee.y2),
            width: Math.abs(marquee.x2 - marquee.x1),
            height: Math.abs(marquee.y2 - marquee.y1),
          }}
        />
      )}
      {resizeInfo && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-slate-900/85 px-3 py-1 text-sm text-white tabular-nums">
          {resizeInfo.width.toFixed(1).replace('.', ',')} × {resizeInfo.height.toFixed(1).replace('.', ',')} m
        </div>
      )}
      {showTrash && layout.scale > 0 && perspective === null && !animating && (
        <RulerOverlay
          layout={layout}
          vr={vr}
          orientation={pitch.orientation}
          width={size.width}
          height={size.height}
          interactive={tool === 'select' && !zoomAreaMode}
        />
      )}
      {showTrash && layout.scale > 0 && !locked && <TrashBin />}
      {showTrash && layout.scale > 0 && !locked && <FieldQuickButtons onStandardMode={() => setZoomAreaMode(false)} />}
      {layout.scale > 0 && perspective === null && (
        <ZoomControls
          zoom={view.zoom}
          onZoomIn={() => zoomByButton(BUTTON_ZOOM_FACTOR)}
          onZoomOut={() => zoomByButton(1 / BUTTON_ZOOM_FACTOR)}
          onFit={() => setView(defaultView(vr))}
          areaMode={zoomAreaMode}
          onToggleArea={() => setZoomAreaMode((on) => !on)}
        />
      )}
    </div>
  )
}

/** Room the zoom buttons take at the bottom right of the pitch area (px). */
const ZOOM_BAR_ROOM = 56

/** Where the caption band lies on screen (container pixels) and how it is broken into lines. */
interface CaptionBox {
  left: number
  right: number
  bottom: number
  band: CaptionBand
}

let measureContext: CanvasRenderingContext2D | null = null

/** Text width in pixels for the caption font (the same measure as in exported pictures). */
function measureCaption(text: string, fontSize: number): number {
  measureContext ??= document.createElement('canvas').getContext('2d')
  if (!measureContext) return text.length * fontSize * 0.55
  measureContext.font = `600 ${fontSize}px ${CAPTION_FONT}`
  return measureContext.measureText(text).width
}

/** The caption band along the bottom edge of the pitch, like in the video and the exported pictures. */
function CaptionOverlay({
  text,
  box,
  containerWidth,
  containerHeight,
}: {
  text: string
  box: CaptionBox
  containerWidth: number
  containerHeight: number
}) {
  const { band } = box
  return (
    <div
      role="note"
      aria-label={`Bildunterschrift: ${text}`}
      className="pointer-events-none absolute flex flex-col justify-center overflow-hidden text-center font-semibold text-white select-none"
      style={{
        left: box.left,
        right: containerWidth - box.right,
        bottom: containerHeight - box.bottom,
        height: band.height,
        padding: `0 ${band.padding * 2}px`,
        fontSize: band.fontSize,
        lineHeight: 1.25,
        background: CAPTION_BACKGROUND,
      }}
    >
      {band.lines.map((line, i) => (
        <span key={i} className="whitespace-nowrap">
          {line}
        </span>
      ))}
    </div>
  )
}

/**
 * Footnote (e.g. "jfangm 29.11.2026") in the chosen corner of the pitch, sized like in the
 * export. It is drawn into exported images separately; here it is only shown.
 */
function FootnoteOverlay({
  left,
  top,
  right,
  bottom,
  fieldWidth,
  fieldHeight,
  containerWidth,
  containerHeight,
  onWhitePitch,
  lift = 0,
}: {
  /** Height of the caption band below the footnote (px); the footnote sits above it */
  lift?: number
  left: number
  top: number
  right: number
  bottom: number
  fieldWidth: number
  fieldHeight: number
  containerWidth: number
  containerHeight: number
  onWhitePitch: boolean
}) {
  const settings = useFootnoteStore()
  const changedAt = useDrillStore((s) => s.changedAt)
  const hideFootnote = useDrillStore((s) => s.hideFootnote)
  const text = footnoteText(settings, { changedAt, hideFootnote })
  if (!text) return null
  const fontSize = footnoteFontSize(fieldWidth, fieldHeight, settings.size)
  const margin = Math.round(fontSize * 0.8)
  const atTop = isTop(settings.position)
  const atLeft = isLeft(settings.position)
  const custom = settings.position === 'custom'
  const areaWidth = right - left
  const areaHeight = bottom - top - lift
  const drag = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (!custom || e.buttons === 0 || areaWidth <= 0 || areaHeight <= 0) return
    const box = e.currentTarget.parentElement!.getBoundingClientRect()
    settings.change({ fx: clampShare((e.clientX - box.left - left) / areaWidth), fy: clampShare((e.clientY - box.top - top) / areaHeight) })
  }
  return (
    <span
      aria-hidden={!custom}
      title={custom ? 'Ziehen, um die Fußnote zu verschieben' : undefined}
      className={`absolute whitespace-nowrap leading-none select-none ${custom ? 'cursor-move touch-none' : 'pointer-events-none'}`}
      onPointerDown={custom ? (e) => e.currentTarget.setPointerCapture(e.pointerId) : undefined}
      onPointerMove={custom ? drag : undefined}
      style={{
        ...(custom
          ? { left: left + settings.fx * areaWidth, top: top + settings.fy * areaHeight, transform: `translate(-50%, -50%)${settings.tilt ? ` scaleY(${footnoteLean(settings.tilt)})` : ''}` }
          : {
              ...(atLeft ? { left: left + margin } : { right: containerWidth - right + margin }),
              // At the bottom it keeps clear of the zoom buttons and sits above the caption band.
              ...(atTop ? { top: top + margin } : { bottom: Math.max(containerHeight - bottom + lift, ZOOM_BAR_ROOM) + margin }),
              ...(settings.tilt ? { transform: `scaleY(${footnoteLean(settings.tilt)})`, transformOrigin: 'bottom' } : {}),
            }),
        fontSize,
        color: footnoteColor(onWhitePitch),
        opacity: settings.opacity,
        padding: custom ? 6 : 0,
      }}
    >
      {text}
    </span>
  )
}
