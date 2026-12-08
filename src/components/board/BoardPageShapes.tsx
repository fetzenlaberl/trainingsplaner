import type Konva from 'konva'
import { Group, Image as KonvaImage, Line, Rect, Shape, Text } from 'react-konva'
import { useLoadedImage } from '../../import/imageCache'
import { pageSize, type BoardPage, type Stroke } from '../../board/board'
import { BOARD_FONT, symbolItem, type BoardElement } from '../../board/elements'
import { pageAreas, pageField, pageFields, pagePxPerMeter } from '../../board/pageGeometry'
import { PITCH_COLORS } from '../../field/pitchColors'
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

const SHEET_INK = '#374151'
const SHEET_GRID = '#e5e7eb'

/** Header lines (Thema, Datum, Gegner) and the squared notes box of a tactics sheet. */
function TacticsSheet({ header, notes }: { header: RectArea; notes: RectArea }) {
  const lines: number[][] = []
  for (let x = notes.x + 20; x < notes.x + notes.width; x += 20) lines.push([x, notes.y, x, notes.y + notes.height])
  for (let y = notes.y + 20; y < notes.y + notes.height; y += 20) lines.push([notes.x, y, notes.x + notes.width, y])
  const row = (label: string, x: number, y: number, w: number) => (
    <Group key={label}>
      <Text x={x} y={y - 26} text={label} fontSize={24} fontFamily={BOARD_FONT} fill={SHEET_INK} />
      <Line points={[x + label.length * 13 + 14, y, x + w, y]} stroke={SHEET_INK} strokeWidth={1.5} />
    </Group>
  )
  const w = header.width
  return (
    <Group listening={false}>
      <Text x={header.x} y={header.y + 4} text="TAKTIKBLATT" fontSize={18} letterSpacing={3} fontStyle="bold" fontFamily={BOARD_FONT} fill="#6b7280" />
      {row('Thema:', header.x, header.y + 80, w)}
      {row('Datum:', header.x, header.y + 135, w * 0.42)}
      {row('Gegner:', header.x + w * 0.48, header.y + 135, w * 0.52)}
      {lines.map((pts, i) => (
        <Line key={i} points={pts} stroke={SHEET_GRID} strokeWidth={1} perfectDrawEnabled={false} />
      ))}
      <Rect x={notes.x} y={notes.y} width={notes.width} height={notes.height} stroke="#9ca3af" strokeWidth={2} />
      <Rect x={notes.x + 10} y={notes.y + 8} width={84} height={26} fill="#ffffff" />
      <Text x={notes.x + 16} y={notes.y + 12} text="Notizen" fontSize={18} fontStyle="bold" fontFamily={BOARD_FONT} fill="#4b5563" />
    </Group>
  )
}

type RectArea = { x: number; y: number; width: number; height: number }

/** A picture background (e.g. a PDF page), as large as fits, centred on white. */
function ImageBackground({ src, width, height }: { src: string; width: number; height: number }) {
  const img = useLoadedImage(src)
  const factor = img ? Math.min(width / img.naturalWidth, height / img.naturalHeight) : 1
  return (
    <Group listening={false}>
      <Rect width={width} height={height} fill="#ffffff" />
      {img && (
        <KonvaImage
          image={img}
          x={(width - img.naturalWidth * factor) / 2}
          y={(height - img.naturalHeight * factor) / 2}
          width={img.naturalWidth * factor}
          height={img.naturalHeight * factor}
        />
      )}
    </Group>
  )
}

/** Background of a page: paper (blank, squared, lined), one or more pitches, or a drill scene, in page pixels. */
export function PageBackground({ page }: { page: BoardPage }) {
  const { width, height } = pageSize(page.orientation)
  const bg = page.background
  if (bg.kind === 'image') return <ImageBackground src={bg.src} width={width} height={height} />
  const fields = pageFields(page)
  if (fields.length > 0) {
    const several = bg.kind === 'pitches'
    const areas = several ? pageAreas(bg, page.orientation) : null
    return (
      <Group listening={false}>
        <Rect width={width} height={height} fill={several || fields[0].pitch.color === 'white' ? '#ffffff' : '#1e4d2b'} />
        {areas?.header && areas.notes && <TacticsSheet header={areas.header} notes={areas.notes} />}
        {fields.map((field, i) => (
          <Group
            key={i}
            clipX={several ? field.cell.x : undefined}
            clipY={several ? field.cell.y : undefined}
            clipWidth={several ? field.cell.width : undefined}
            clipHeight={several ? field.cell.height : undefined}
          >
            {several && (
              <Rect x={field.cell.x} y={field.cell.y} width={field.cell.width} height={field.cell.height} fill={PITCH_COLORS[field.pitch.color].base} />
            )}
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
        ))}
        {several &&
          fields.map((field, i) =>
            field.pitch.color === 'white' ? (
              <Rect key={`b${i}`} x={field.cell.x} y={field.cell.y} width={field.cell.width} height={field.cell.height} stroke="#d1d5db" strokeWidth={1.5} />
            ) : null,
          )}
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
