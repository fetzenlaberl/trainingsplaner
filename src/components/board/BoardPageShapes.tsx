import type Konva from 'konva'
import { Group, Line, Rect, Shape } from 'react-konva'
import { getViewport } from '../../field/dimensions'
import { viewRect } from '../../field/orientation'
import { emptyDrill } from '../../model/serialize'
import { fitInPage, pageSize, type BoardPage, type Stroke } from '../../board/board'
import { paintStroke } from '../../board/paintStroke'
import { FieldView } from '../FieldView'

const GRID_STEP = 40
const LINE_STEP = 48
const PAPER_LINE = '#93c5fd'
const NO_ITEMS: never[] = []

export function StrokeShape({ stroke }: { stroke: Stroke }) {
  return <Shape listening={false} perfectDrawEnabled={false} sceneFunc={(ctx: Konva.Context) => paintStroke(ctx._context, stroke)} />
}

/** Background of a page: paper (blank, squared, lined) or a pitch, in page pixels. */
export function PageBackground({ page }: { page: BoardPage }) {
  const { width, height } = pageSize(page.orientation)
  const bg = page.background
  if (bg.kind === 'pitch') {
    const pitch = { ...emptyDrill().pitch, color: bg.color, orientation: page.orientation }
    const viewport = getViewport(bg.fieldType, pitch.area)
    const vr = viewRect(viewport, page.orientation)
    const fit = fitInPage(vr, { width, height })
    return (
      <Group listening={false}>
        <Rect width={width} height={height} fill={bg.color === 'white' ? '#ffffff' : '#1e4d2b'} />
        <FieldView
          fieldType={bg.fieldType}
          pitch={pitch}
          items={NO_ITEMS}
          lines={NO_ITEMS}
          zones={NO_ITEMS}
          viewport={viewport}
          scale={fit.scale}
          offsetX={fit.x}
          offsetY={fit.y}
          interactive={false}
        />
      </Group>
    )
  }
  const lines: number[][] = []
  if (bg.kind === 'grid') {
    for (let x = GRID_STEP; x < width; x += GRID_STEP) lines.push([x, 0, x, height])
    for (let y = GRID_STEP; y < height; y += GRID_STEP) lines.push([0, y, width, y])
  } else if (bg.kind === 'lined') {
    for (let y = LINE_STEP * 2; y < height; y += LINE_STEP) lines.push([0, y, width, y])
  }
  return (
    <Group listening={false}>
      <Rect width={width} height={height} fill="#ffffff" />
      {lines.map((pts, i) => (
        <Line key={i} points={pts} stroke={PAPER_LINE} strokeWidth={1} perfectDrawEnabled={false} />
      ))}
      {bg.kind === 'lined' && <Line points={[96, 0, 96, height]} stroke="#fca5a5" strokeWidth={1.5} />}
    </Group>
  )
}

/** A whole page: background and all strokes (page pixels). */
export function BoardPageShapes({ page }: { page: BoardPage }) {
  return (
    <>
      <PageBackground page={page} />
      {page.strokes.map((s) => (
        <StrokeShape key={s.id} stroke={s} />
      ))}
    </>
  )
}
