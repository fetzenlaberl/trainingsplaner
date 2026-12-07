import { Circle, Line } from 'react-konva'
import type { Point } from '../model/types'
import { useToolStore } from '../store/toolStore'
import { AREA_CLOSE_PX } from './AreaDraft'

const COLOR = '#10b981'
const flatten = (points: Point[]) => points.flatMap((p) => [p.x, p.y])

/** The lasso being drawn: dashed outline, tapped corners, the freehand part and a hint line to the pointer. */
export function LassoDraft({ scale, hover, stroke }: { scale: number; hover: Point | null; stroke: Point[] }) {
  const corners = useToolStore((s) => s.lassoPoints)
  const points = [...corners, ...stroke]
  if (points.length === 0) return null
  const width = Math.max(0.1, 2 / scale)
  const dash = [width * 4, width * 3]
  const dot = Math.max(0.25, 4 / scale)
  const canClose = corners.length >= 3 && stroke.length === 0
  const last = points[points.length - 1]
  return (
    <>
      {points.length >= 3 && <Line points={flatten(points)} closed fill={COLOR} opacity={0.08} listening={false} />}
      <Line points={flatten(points)} stroke={COLOR} strokeWidth={width} dash={dash} lineJoin="round" listening={false} />
      {hover && stroke.length === 0 && (
        <Line points={[last.x, last.y, hover.x, hover.y, points[0].x, points[0].y]} stroke={COLOR} strokeWidth={width} dash={dash} opacity={0.5} listening={false} />
      )}
      {corners.map((p, i) => (
        <Circle
          key={i}
          x={p.x}
          y={p.y}
          radius={i === 0 && canClose ? AREA_CLOSE_PX / scale / 1.6 : dot}
          fill={i === 0 && canClose ? COLOR : '#ffffff'}
          stroke={i === 0 && canClose ? '#ffffff' : COLOR}
          strokeWidth={width}
          listening={false}
        />
      ))}
    </>
  )
}
