import { useContext } from 'react'
import { Group, Image as KonvaImage, Line, Rect } from 'react-konva'
import type { Rect as ViewRect } from '../field/dimensions'
import {
  BOARD_COLOR,
  DEFAULT_BOARD_TEXT_COLOR,
  boardLayout,
  boardSlot,
  boardStrips,
  readableRotation,
  surroundGap,
  TRACK_COLOR,
  trackBands,
  type PitchSurround as Surround,
} from '../field/surround'
import { useLoadedImage } from '../import/imageCache'
import { MeterText } from './MeterText'
import { StadiumGround } from './StadiumGround'
import { ArenaGround } from './ArenaGround'
import { ImagesContext } from './imagesContext'

/** Accent line on the field side of the boards */
const BOARD_ACCENT = '#a3e635'
/** Lane lines on the track: distance between lanes in meters */
const LANE_WIDTH = 1.22

/**
 * Track or boards in the run-off around the pitch, lying flat on the ground (so they follow the
 * 3D view). Drawn above the grass and under the markings.
 */
export function PitchSurround(props: SurroundProps) {
  if (props.surround.kind === 'stadium') return <StadiumGround {...props} />
  if (props.surround.kind === 'arena') return <ArenaGround surround={props.surround} viewport={props.viewport} size={props.size} />
  return <FlatSurround {...props} />
}

interface SurroundProps {
  surround: Surround
  viewport: ViewRect
  size: { length: number; width: number }
  upright: number
}

function FlatSurround({
  surround,
  viewport,
  size,
  upright,
}: {
  surround: Surround
  viewport: ViewRect
  size: { length: number; width: number }
  upright: number
}) {
  const images = useContext(ImagesContext)
  const crest = useLoadedImage(surround.kind === 'boards' && surround.crest ? images[surround.crest] : undefined)
  const gap = surroundGap(viewport, size)
  const bands = trackBands(viewport, size, gap)
  const lanes: number[] = []
  const reach = Math.max(-viewport.x, -viewport.y, viewport.x + viewport.width - size.length, viewport.y + viewport.height - size.width)
  for (let d = gap + LANE_WIDTH; d < reach && lanes.length < 8; d += LANE_WIDTH) lanes.push(d)
  return (
    <Group listening={false}>
      {bands.map((b, i) => (
        <Rect key={`band-${i}`} {...b} fill={TRACK_COLOR} />
      ))}
      <Group clipX={viewport.x} clipY={viewport.y} clipWidth={viewport.width} clipHeight={viewport.height}>
        {/* Thin edge where the grass meets the track */}
        <Rect x={-gap} y={-gap} width={size.length + 2 * gap} height={size.width + 2 * gap} stroke="rgba(255,255,255,0.55)" strokeWidth={0.08} />
        {surround.kind === 'track' &&
          lanes.map((d) => (
            <Rect key={`lane-${d}`} x={-d} y={-d} width={size.length + 2 * d} height={size.width + 2 * d} stroke="rgba(255,255,255,0.22)" strokeWidth={0.05} />
          ))}
      </Group>
      {surround.kind === 'boards' && <Boards surround={surround} viewport={viewport} size={size} upright={upright} crest={crest} />}
    </Group>
  )
}

function Boards({
  surround,
  viewport,
  size,
  upright,
  crest,
}: {
  surround: Surround
  viewport: ViewRect
  size: { length: number; width: number }
  upright: number
  crest: HTMLImageElement | null | undefined
}) {
  const { offset, depth } = boardLayout(viewport, size)
  const text = (surround.text ?? '').toUpperCase()
  const hasCrest = !!crest
  const slot = boardSlot(depth, text, hasCrest)
  const strips = boardStrips(viewport, size, offset, depth, slot)
  const font = depth * 0.6
  const textWidth = text.length * font * 0.7
  const crestHeight = depth * 0.78
  const crestWidth = crest ? (crestHeight * (crest.naturalWidth || 1)) / (crest.naturalHeight || 1) : 0
  const space = text && hasCrest ? font * 0.6 : 0
  const total = textWidth + crestWidth + space
  // Rounded ring: only when all four sides are in view; one stroked rounded rectangle instead of four strips.
  const ring = surround.rounded && strips.length === 4
  const outer = { x: -offset - depth, y: -offset - depth, width: size.length + 2 * (offset + depth), height: size.width + 2 * (offset + depth) }
  const radius = Math.min(depth * 4.5, outer.height / 4)
  return (
    <>
      {ring && (
        <>
          <Rect
            x={outer.x + depth / 2}
            y={outer.y + depth / 2}
            width={outer.width - depth}
            height={outer.height - depth}
            cornerRadius={radius - depth / 2}
            stroke={BOARD_COLOR}
            strokeWidth={depth}
          />
          <Rect
            x={-offset}
            y={-offset}
            width={size.length + 2 * offset}
            height={size.width + 2 * offset}
            cornerRadius={Math.max(0, radius - depth)}
            stroke={BOARD_ACCENT}
            strokeWidth={Math.max(0.08, depth * 0.08)}
          />
        </>
      )}
      {strips.map((strip, i) => {
        const { rect } = strip
        const slots = ring
          ? strip.slots.filter((p) =>
              rect.width >= rect.height
                ? p.x >= outer.x + radius + total / 2 && p.x <= outer.x + outer.width - radius - total / 2
                : p.y >= outer.y + radius + total / 2 && p.y <= outer.y + outer.height - radius - total / 2,
            )
          : strip.slots
        const horizontal = rect.width >= rect.height
        // Accent on the side that faces the playing area
        const accent = horizontal
          ? rect.y < 0
            ? [rect.x, rect.y + rect.height, rect.x + rect.width, rect.y + rect.height]
            : [rect.x, rect.y, rect.x + rect.width, rect.y]
          : rect.x < 0
            ? [rect.x + rect.width, rect.y, rect.x + rect.width, rect.y + rect.height]
            : [rect.x, rect.y, rect.x, rect.y + rect.height]
        const rotation = readableRotation(strip.rotation, upright)
        return (
          <Group key={`strip-${i}`}>
            {!ring && <Rect {...rect} fill={BOARD_COLOR} />}
            {!ring && <Line points={accent} stroke={BOARD_ACCENT} strokeWidth={Math.max(0.08, depth * 0.08)} />}
            {(text || hasCrest) &&
              slots.map((p, j) => (
                <Group key={j} x={p.x} y={p.y} rotation={rotation}>
                  {crest && (
                    <KonvaImage image={crest} x={-total / 2} y={-crestHeight / 2} width={crestWidth} height={crestHeight} />
                  )}
                  {text && (
                    <MeterText
                      text={text}
                      x={-total / 2 + crestWidth + space}
                      y={-depth / 2}
                      width={textWidth + font}
                      height={depth}
                      verticalAlign="middle"
                      fontSize={font}
                      fontStyle="bold"
                      letterSpacing={font * 0.04}
                      fill={surround.textColor ?? DEFAULT_BOARD_TEXT_COLOR}
                      wrap="none"
                    />
                  )}
                </Group>
              ))}
          </Group>
        )
      })}
    </>
  )
}
