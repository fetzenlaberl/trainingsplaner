import { Group, Line } from 'react-konva'
import type { TurfPaint } from '../field/pitchStyle'

/** Faint lines between the cells while a mowing pattern is painted by hand. */
export function TurfPaintGrid({ paint, size, scale }: { paint: TurfPaint; size: { length: number; width: number }; scale: number }) {
  const width = 1 / scale
  const lines: number[][] = []
  for (let c = 0; c <= paint.columns; c++) lines.push([(c * size.length) / paint.columns, 0, (c * size.length) / paint.columns, size.width])
  for (let r = 0; r <= paint.rows; r++) lines.push([0, (r * size.width) / paint.rows, size.length, (r * size.width) / paint.rows])
  return (
    <Group listening={false}>
      {lines.map((points) => (
        <Line key={points.join(' ')} points={points} stroke="#ffffff" opacity={0.28} strokeWidth={width} />
      ))}
    </Group>
  )
}
