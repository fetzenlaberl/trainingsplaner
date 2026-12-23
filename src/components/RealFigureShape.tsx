import { useContext, type ReactNode } from 'react'
import { Group, Rect, Shape } from 'react-konva'
import type { Item } from '../model/types'
import { DEFAULT_BODY, figureSpec, usePaintedFigure } from '../realfigures/figureImages'
import { ViewRotationContext } from './viewRotationContext'

type FigureProps = Pick<Item, 'type' | 'color' | 'kit' | 'real' | 'rotation'>

/** The picture for the direction in which the item looks on the screen. */
function useFigure(item: FigureProps) {
  return usePaintedFigure(figureSpec(item, item.rotation + useContext(ViewRotationContext)))
}

/**
 * A realistic figure with its foot point at (0, 0), in meters at size 1. The picture itself is
 * never turned: the closest of the eight sides is shown, also on an upright pitch.
 */
export function RealFigureShape({ loading, ...item }: FigureProps & { /** Shown until the first picture is there */ loading: ReactNode }) {
  const upright = -useContext(ViewRotationContext)
  const figure = useFigure(item)
  if (!figure) return loading
  return (
    <Group rotation={upright} listening={false}>
      <Shape
        listening={false}
        sceneFunc={(context) => {
          const ctx = context._context
          const m = ctx.getTransform()
          const pixels = figure.height * Math.hypot(m.c, m.d)
          // The smallest version that still has enough pixels.
          const level = figure.levels.findLast((c) => c.height >= pixels) ?? figure.levels[0]
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(level, figure.x, figure.y, figure.width, figure.height)
        }}
      />
    </Group>
  )
}

/** Grip and selection frame: only around the figure, not around its shadow. */
export function RealFigureFrame({ item, scale, minSize, selected, selection }: {
  item: Item
  /** Pixels per meter */
  scale: number
  /** Smallest grip in pixels */
  minSize: number
  selected: boolean
  selection: { color: string; dashed: boolean }
}) {
  const upright = -useContext(ViewRotationContext)
  const body = useFigure(item)?.body ?? DEFAULT_BODY
  const x = body.x * item.size
  const y = body.y * item.size
  const width = body.width * item.size
  const height = body.height * item.size
  const growX = Math.max(0, minSize / scale - width) / 2
  const growY = Math.max(0, minSize / scale - height) / 2
  const gap = 0.2
  return (
    <Group rotation={upright}>
      <Rect x={x - growX} y={y - growY} width={width + 2 * growX} height={height + 2 * growY} fill="transparent" />
      {selected && (
        <Rect
          x={x - gap}
          y={y - gap}
          width={width + 2 * gap}
          height={height + 2 * gap}
          cornerRadius={0.3}
          stroke={selection.color}
          strokeWidth={selection.dashed ? Math.max(0.12, 2 / scale) : Math.max(0.15, 2.5 / scale)}
          dash={selection.dashed ? [0.5, 0.35] : undefined}
          listening={false}
        />
      )}
    </Group>
  )
}
