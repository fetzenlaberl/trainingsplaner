import type Konva from 'konva'
import { Group, Line, Rect, Shape, Text } from 'react-konva'
import { pageSize, type BoardPage, type Stroke } from '../../board/board'
import { BOARD_FONT, symbolItem, type BoardElement } from '../../board/elements'
import { pageField, pagePxPerMeter } from '../../board/pageGeometry'
import { paintStroke } from '../../board/paintStroke'
import { FieldView } from '../FieldView'
import { ItemShape } from '../ItemShape'
import { PitchColorContext } from '../pitchColorContext'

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
  const field = pageField(page)
  if (field) {
    return (
      <Group listening={false}>
        <Rect width={width} height={height} fill={field.pitch.color === 'white' ? '#ffffff' : '#1e4d2b'} />
        <FieldView
          fieldType={field.fieldType}
          pitch={field.pitch}
          items={field.scene?.items ?? NO_ITEMS}
          lines={field.scene?.lines ?? NO_ITEMS}
          zones={field.scene?.zones ?? NO_ITEMS}
          viewport={field.viewport}
          scale={field.fit.scale}
          offsetX={field.fit.x}
          offsetY={field.fit.y}
          interactive={false}
          images={field.images}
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

/** A text or symbol in page pixels; symbols use the editor's item graphics. */
export function ElementShape({ element, pxPerMeter }: { element: BoardElement; pxPerMeter: number }) {
  if (element.kind === 'text') {
    return (
      <Text
        x={element.x}
        y={element.y - (element.size * 1.2) / 2}
        text={element.text}
        fontSize={element.size}
        lineHeight={1.2}
        fontFamily={BOARD_FONT}
        fontStyle={element.bold ? 'bold' : 'normal'}
        fill={element.color}
        listening={false}
      />
    )
  }
  const item = symbolItem(element)
  const scale = pxPerMeter * item.size * element.size
  return (
    <Group x={element.x} y={element.y} scaleX={scale} scaleY={scale} listening={false}>
      <ItemShape type={item.type} color={item.color} label={item.label} rotation={0} shape={item.shape} facing={item.facing} />
    </Group>
  )
}

export function PageElements({ page, hidden }: { page: BoardPage; hidden?: Set<string> }) {
  const ppm = pagePxPerMeter(page)
  const field = pageField(page)
  return (
    <PitchColorContext.Provider value={field?.pitch.color ?? 'white'}>
      {page.elements
        .filter((e) => !hidden?.has(e.id))
        .map((e) => (
          <ElementShape key={e.id} element={e} pxPerMeter={ppm} />
        ))}
    </PitchColorContext.Provider>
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
      <PageElements page={page} />
    </>
  )
}
