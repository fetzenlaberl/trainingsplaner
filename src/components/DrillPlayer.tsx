import { useEffect, useMemo, useRef, useState } from 'react'
import { Layer, Stage } from 'react-konva'
import { withDrillDurations } from '../animation/pace'
import { frameAt, totalDuration } from '../animation/interpolate'
import { getViewport } from '../field/dimensions'
import { viewRect } from '../field/orientation'
import type { Drill } from '../model/types'
import { usePreloadFigures } from '../realfigures/figureImages'
import { FieldView } from './FieldView'

/**
 * A drill's field, fitted into its box (top view, read-only). Tap to play the animation once
 * more; it starts by itself when the drill changes.
 */
export function DrillPlayer({ drill: given }: { drill: Drill }) {
  const drill = useMemo(() => withDrillDurations(given), [given])
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [time, setTime] = useState(0)
  const [run, setRun] = useState(0)
  const length = totalDuration(drill.scenes)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Plays from the start once per "run" (drill change or tap), then stays on the last scene.
  useEffect(() => {
    if (length <= 0) return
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
  }, [drill, run, length])

  usePreloadFigures(drill.scenes, drill.pitch.orientation, { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })
  const viewport = getViewport(drill.fieldType, drill.pitch.area, drill.pitch.surround)
  const vr = viewRect(viewport, drill.pitch.orientation)
  const scale = size.width > 0 && size.height > 0 ? Math.min(size.width / vr.width, size.height / vr.height) : 0
  const frame = frameAt(drill.scenes, Math.min(time, length), { steps: drill.stepTiming === true, face: drill.faceRun === true, pose: drill.autoPose === true })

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
      {length > 0 && time >= length && <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/80 px-3 py-1 text-sm text-slate-200">▶ nochmal</span>}
    </div>
  )
}
