import Konva from 'konva'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { GroundRenderer, groundView, sharpPixelRatio } from '../perspective/glWarp'
import type { FitArea } from '../perspective/perspective'

/** Longest side of the flat picture while standing still / while playing (speed). */
const MAX_SIDE_STILL = 4096
const MAX_SIDE_PLAYING = 2560

interface GroundGlProps {
  /** The editor's Konva stage; its first layer is the flat ground picture. */
  stageRef: RefObject<Konva.Stage | null>
  /** Size of the view in CSS pixels (also the stage's size) */
  width: number
  height: number
  tilt: number
  turn: number
  dist: number
  fitArea: FitArea | null
  /** Animation running: smaller picture, so every frame stays fast */
  playing: boolean
  /** Haze, blur and darker corners (designs with depth) */
  depth: boolean
  /** Called with false when WebGL 2 is missing or fails: the caller shows the CSS 3D view. */
  onAvailable: (ok: boolean) => void
}

/**
 * The tilted ground of the 3D view, drawn by the graphics card. The Konva stage keeps drawing
 * the flat picture (in higher resolution while this is shown); every time it draws, the picture
 * goes to the card as a texture and is shown on a real plane in perspective.
 */
export function GroundGl({ stageRef, width, height, tilt, turn, dist, fitArea, playing, depth, onAvailable }: GroundGlProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<GroundRenderer | null>(null)
  const paramsRef = useRef({ width, height, tilt, turn, dist, fitArea, depth })
  paramsRef.current = { width, height, tilt, turn, dist, fitArea, depth }
  const onAvailableRef = useRef(onAvailable)
  onAvailableRef.current = onAvailable

  const draw = () => {
    const renderer = rendererRef.current
    const layer = stageRef.current?.getLayers()[0]
    if (!renderer || !layer) return
    const p = paramsRef.current
    const ratio = window.devicePixelRatio || 1
    const view = groundView(p.width, p.height, p.tilt, p.width * ratio, p.height * ratio, p.turn, p.dist, p.fitArea)
    const source = layer.getNativeCanvasElement()
    // The source has more pixels than CSS pixels; the plane is still measured in CSS pixels.
    if (!renderer.draw(source, view, null, { depth: p.depth })) {
      if (renderer.lost) onAvailableRef.current(false)
    }
  }

  // One renderer for the lifetime of the 3D view.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const renderer = canvas ? GroundRenderer.create(canvas) : null
    rendererRef.current = renderer
    onAvailableRef.current(renderer !== null)
    if (!canvas || !renderer) return
    const onLost = (e: Event) => {
      e.preventDefault()
      onAvailableRef.current(false)
    }
    canvas.addEventListener('webglcontextlost', onLost)
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      rendererRef.current = null
    }
  }, [])

  // Redraw whenever Konva draws the flat picture (editing, animation frames).
  useEffect(() => {
    const layer = stageRef.current?.getLayers()[0]
    if (!layer) return
    layer.on('draw.groundgl', draw)
    return () => {
      layer.off('draw.groundgl')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageRef.current])

  // Sharper flat picture: as many pixels as the near side of the pitch needs on screen.
  useEffect(() => {
    const layer = stageRef.current?.getLayers()[0]
    const renderer = rendererRef.current
    if (!layer || !renderer) return
    const screen = window.devicePixelRatio || 1
    const view = groundView(width, height, tilt, width, height, turn, dist, fitArea)
    const maxSide = Math.min(renderer.maxTextureSize, playing ? MAX_SIDE_PLAYING : MAX_SIDE_STILL)
    const ratio = sharpPixelRatio(view, screen, maxSide)
    const canvas = layer.getCanvas()
    if (Math.abs(canvas.getPixelRatio() - ratio) > 0.05) {
      canvas.setPixelRatio(ratio)
      layer.batchDraw()
    } else {
      draw()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, tilt, turn, dist, fitArea?.x, fitArea?.y, fitArea?.width, fitArea?.height, playing, depth])

  // Back to the usual resolution when the 3D view closes.
  useEffect(
    () => () => {
      const layer = stageRef.current?.getLayers()[0]
      if (!layer) return
      layer.getCanvas().setPixelRatio(Konva.pixelRatio)
      layer.batchDraw()
    },
    [stageRef],
  )

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
}
