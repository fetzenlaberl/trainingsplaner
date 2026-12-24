import { useEffect, useMemo, useRef, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { withDrillDurations } from '../animation/pace'
import { frameAt, totalDuration } from '../animation/interpolate'
import { playScenes } from '../animation/playScenes'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { Drill } from '../model/types'
import { usePreloadFigures } from '../realfigures/figureImages'
import { FieldView } from './FieldView'

/**
 * A drill's field, fitted into its box (top view, read-only). Tap to play the animation once
 * more; it starts by itself when the drill changes. A single scene with numbered lines stays as
 * drawn, plays its steps when tapped and then shows the drawing again.
 */
export function DrillPlayer({ drill: given }: { drill: Drill }) {
  const drill = useMemo(() => withDrillDurations(given), [given])
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [time, setTime] = useState(0)
  const [run, setRun] = useState(0)
  const scenes = playScenes(drill.scenes, drill.stepTiming === true)
  const bySteps = scenes !== drill.scenes
  const length = totalDuration(scenes)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Plays from the start once per "run" (drill change or tap), then stays on the last scene.
  useEffect(() => {
    if (length <= 0 || (bySteps && run === 0)) return
    let frame = 0
    let start: number | null = null
    const tick = (t: number) => {
      start ??= t
      const elapsed = Math.min(length, t - start)
      setTime(elapsed)
      if (elapsed < length) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [drill, run, length, bySteps])

  usePreloadFigures(scenes, drill.pitch.orientation, { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })
  const viewport = getViewport(drill.fieldType, drill.pitch.area, drill.pitch.surround)
  const vr = viewRect(viewport, drill.pitch.orientation)
  const scale = size.width > 0 && size.height > 0 ? Math.min(size.width / vr.width, size.height / vr.height) : 0
  const resting = bySteps && (run === 0 || time >= length)
  const frame = frameAt(resting ? drill.scenes : scenes, resting ? 0 : Math.min(time, length), { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })

  return (
    <div
      ref={box}
      className="relative h-full w-full cursor-pointer select-none"
      role="button"
      aria-label="Animation abspielen"
      title={length > 0 ? 'Antippen: Animation noch einmal abspielen' : undefined}
      onClick={() => {
        setTime(0)
        setRun((r) => r + 1)
      }}
    >
      {scale > 0 && (
        <Stage width={size.width} height={size.height} listening={false} className="absolute inset-0">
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
      )}
      {length > 0 && (resting || time >= length) && <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/80 px-3 py-1 text-sm text-slate-200">{resting && run === 0 ? '▶ Abspielen' : '▶ nochmal'}</span>}
    </div>
  )
}
