import { useEffect, useMemo, useRef, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { withDrillDurations } from '../animation/pace'
import { captionAt } from '../animation/caption'
import { frameAt, totalDuration } from '../animation/interpolate'
import { playScenes } from '../animation/playScenes'
import { nextStop, previousStop } from '../animation/sceneSteps'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { Drill } from '../model/types'
import { usePreloadFigures } from '../realfigures/figureImages'
import { FieldView } from './FieldView'

/** Part of the animation to play now; a new object plays again (from = to: only show that moment). */
export interface PlayOrder {
  from: number
  to: number
}

/**
 * A drill's field, fitted into its box (top view, read-only). Tap to play the animation once
 * more; it starts by itself when the drill changes. A single scene with numbered lines stays as
 * drawn, plays its steps when tapped and then shows the drawing again. With several scenes a bar
 * below goes scene by scene and shows the caption. `still`: no animation by itself (presentation:
 * only the picture), `large`: bigger bar for a TV, `replay`: changes → plays again, `onPlaying`:
 * tells whether the animation runs. Two players showing the same (coach and beamer window): taps go
 * out through `onOrder`, both play what comes in as `order`. `bare`: nothing to press, only the picture
 * with its caption.
 */
export function DrillPlayer({ drill: given, still = false, large = false, replay = 0, onPlaying, order = null, onOrder, bare = false }: { drill: Drill; still?: boolean; large?: boolean; replay?: number; onPlaying?: (playing: boolean) => void; order?: PlayOrder | null; onOrder?: (from: number, to: number) => void; bare?: boolean }) {
  const drill = useMemo(() => withDrillDurations(given), [given])
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [time, setTime] = useState(0)
  /** What is playing: from one time to another. Null = standing still */
  const [run, setRun] = useState<{ from: number; to: number } | null>(null)
  const [tapped, setTapped] = useState(false)
  const scenes = playScenes(drill.scenes, drill.stepTiming === true)
  const bySteps = scenes !== drill.scenes
  const length = totalDuration(scenes)

  useEffect(() => {
    const el = box.current
    if (!el) return
    // Of the window it is drawn in (the beamer window has its own).
    const view = el.ownerDocument.defaultView ?? window
    const observer = new view.ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const play = (from: number, to: number) => {
    setTime(from)
    setRun({ from, to })
  }
  const ask = (from: number, to: number) => {
    if (onOrder) onOrder(from, to)
    else {
      setTapped(true)
      play(from, to)
    }
  }
  const lastOrder = useRef(order)
  useEffect(() => {
    if (order === lastOrder.current) return
    lastOrder.current = order
    if (!order) return
    setTapped(true)
    play(order.from, order.to)
  }, [order])

  // Drills with several scenes start by themselves.
  useEffect(() => {
    setTime(0)
    setTapped(false)
    setRun(length > 0 && !bySteps && !still ? { from: 0, to: length } : null)
  }, [drill, length, bySteps, still])

  // The presentation asks for another run (space / OK on the remote).
  const lastReplay = useRef(replay)
  useEffect(() => {
    if (replay === lastReplay.current) return
    lastReplay.current = replay
    if (length <= 0) return
    setTapped(true)
    play(0, length)
  }, [replay, length])

  useEffect(() => {
    if (!run) return
    const view = box.current?.ownerDocument.defaultView ?? window
    let frame = 0
    let start: number | null = null
    const tick = (t: number) => {
      start ??= t
      const reached = Math.min(run.to, run.from + t - start)
      setTime(reached)
      if (reached < run.to) frame = view.requestAnimationFrame(tick)
    }
    frame = view.requestAnimationFrame(tick)
    return () => view.cancelAnimationFrame(frame)
  }, [run])

  const playing = run !== null && time < run.to
  useEffect(() => {
    onPlaying?.(playing)
    return () => onPlaying?.(false)
  }, [playing, onPlaying])

  usePreloadFigures(scenes, drill.pitch.orientation, { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })
  const viewport = getViewport(drill.fieldType, drill.pitch.area, drill.pitch.surround)
  const vr = viewRect(viewport, drill.pitch.orientation)
  const scale = size.width > 0 && size.height > 0 ? Math.min(size.width / vr.width, size.height / vr.height) : 0
  const resting = bySteps && (!tapped || time >= length)
  const frame = frameAt(resting ? drill.scenes : scenes, resting ? 0 : Math.min(time, length), { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })

  const several = drill.scenes.length > 1
  const back = previousStop(scenes, time)
  const forward = nextStop(scenes, time)
  const caption = captionAt(scenes, 0, time)
  const stepButton = `flex shrink-0 items-center justify-center rounded-xl bg-slate-800 active:scale-95 disabled:opacity-40 ${large ? 'h-16 w-24 text-3xl' : 'h-12 w-16 text-xl'}`

  return (
    <div className="flex h-full w-full min-w-0 flex-col">
      <div
        ref={box}
        className="relative min-h-0 w-full min-w-0 flex-1 cursor-pointer select-none overflow-hidden"
        role="button"
        aria-label="Animation abspielen"
        title={length > 0 ? 'Antippen: Animation noch einmal abspielen' : undefined}
        onClick={() => {
          if (length > 0) ask(0, length)
        }}
      >
        {scale > 0 && (
          <div className="absolute inset-0 overflow-hidden">
          <Stage width={size.width} height={size.height} listening={false}>
            <Layer>
              <FieldView
                fieldType={drill.fieldType}
                pitch={drill.pitch}
                items={frame.items}
                lines={frame.lines}
                zones={frame.zones}
                viewport={viewport}
                scale={scale}
                offsetX={(size.width - vr.width * scale) / 2}
                offsetY={(size.height - vr.height * scale) / 2}
                interactive={false}
                images={drill.images}
              />
            </Layer>
          </Stage>
          </div>
        )}
        {!bare && length > 0 && (resting || time >= length) && <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/80 px-3 py-1 text-sm text-slate-200">{resting && !tapped ? '▶ Abspielen' : '▶ nochmal'}</span>}
      </div>
      {several && (
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-800 bg-slate-950 px-2 py-1.5">
          {!bare && <button
            type="button"
            className={stepButton}
            aria-label="Vorherige Szene"
            disabled={back === null}
            onClick={() => ask(back ?? 0, back ?? 0)}
          >
            ◀
          </button>}
          <div className="min-w-0 flex-1 text-center">
            <div className={large ? 'text-xl text-slate-400' : 'text-xs text-slate-400'}>
              Szene {frame.sceneIndex + 1} von {drill.scenes.length}
            </div>
            {caption && <div className={`line-clamp-2 font-semibold text-slate-100 ${large ? 'text-3xl' : 'text-base'}`}>{caption}</div>}
          </div>
          {!bare && <button type="button" className={stepButton} aria-label="Nächste Szene" disabled={forward === null} onClick={() => forward !== null && ask(time, forward)}>
            ▶
          </button>}
        </div>
      )}
    </div>
  )
}
