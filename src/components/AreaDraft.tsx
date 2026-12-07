import { Circle, Line } from 'react-konva'
import { flatten } from '../lines/geometry'
import type { Point } from '../model/types'
import { useToolStore } from '../store/toolStore'

/** How near the first corner (screen pixels) a tap closes the area. */
export const AREA_CLOSE_PX = 16

/**
 * The unfinished area of "Fläche zeichnen": the edges tapped so far, a dashed edge to the
 * mouse, and the corners; the first corner is bigger once a tap on it closes the area.
 */
export function AreaDraft({ scale, hover }: { scale: number; hover: Point | null }) {
  const points = useToolStore((s) => s.areaPoints)
  const color = useToolStore((s) => s.areaColor)
  if (points.length === 0) return null
  const width = Math.max(0.12, 2 / scale)
  const dot = Math.max(0.3, 5 / scale)
  const canClose = points.length >= 3
  const last = points[points.length - 1]
  return (
    <>
      {canClose && <Line points={flatten(points)} closed fill={color} opacity={0.15} listening={false} />}
      <Line points={flatten(points)} stroke={color} strokeWidth={width} lineJoin="round" listening={false} />
      {hover && (
        <Line points={[last.x, last.y, hover.x, hover.y]} stroke={color} strokeWidth={width} dash={[width * 4, width * 3]} listening={false} />
      )}
      {points.map((p, i) => (
        <Circle
          key={i}
          x={p.x}
          y={p.y}
          radius={i === 0 && canClose ? AREA_CLOSE_PX / scale / 1.6 : dot}
          fill={i === 0 && canClose ? color : '#ffffff'}
          stroke={i === 0 && canClose ? '#ffffff' : color}
          strokeWidth={width}
          listening={false}
        />
      ))}
    </>
  )
}
