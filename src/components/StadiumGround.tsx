import { Group, Line, Rect } from 'react-konva'
import type { Rect as ViewRect } from '../field/dimensions'
import { readableRotation } from '../field/surround'
import {
  BOARD_THICKNESS,
  CONCRETE_COLOR,
  DEFAULT_STAND_COLORS,
  finishLineX,
  ringLine,
  SAND_COLOR,
  shade,
  STADIUM_LANE_WIDTH,
  stadiumLayout,
  standBands,
  startLineX,
  STAND_PROFILE,
  type StadiumOptions,
} from '../field/stadium'
import { MeterText } from './MeterText'

const APRON_COLOR = '#35703a'
const RIM_COLOR = '#aab2bf'
const BOARD_ACCENT = '#a3e635'
/** Big enough to reach the corners of any view. */
const HUGE = 400

/**
 * Stadium lying flat on the ground (it goes with the 3D view): apron, stand seen from above,
 * boards, and the oval track of red sand with lanes, numbers, start and finish line.
 * The standing parts (high boards, stand) come on top in 3D, see StadiumUpright.
 */
export function StadiumGround({
  surround,
  viewport,
  size,
  upright,
}: {
  surround: StadiumOptions & { colors?: [string, string] }
  viewport: ViewRect
  size: { length: number; width: number }
  upright: number
}) {
  const layout = stadiumLayout(size, surround)
  const [colorA, colorB] = surround.colors ?? DEFAULT_STAND_COLORS
  const ring = (offset: number) => ringLine(layout, offset)
  const kindColor = { a: colorA, b: colorB, rim: RIM_COLOR }
  const lane = STADIUM_LANE_WIDTH
  const y0 = layout.cy + layout.radius
  const finishX = finishLineX(layout)
  const startX = startLineX(layout)
  const hasTrack = layout.lanes > 0 && layout.c >= 2
  const numberRotation = readableRotation(0, upright)
  const squares = layout.lanes * 2
  const square = lane / 2

  return (
    <Group listening={false} clipX={viewport.x} clipY={viewport.y} clipWidth={viewport.width} clipHeight={viewport.height}>
      {/* Concrete behind everything outside the boards */}
      <Line points={ring(layout.boardOffset + HUGE / 2)} closed stroke={CONCRETE_COLOR} strokeWidth={HUGE} lineJoin="round" />
      {/* Apron between track and boards */}
      {layout.lanes > 0 && (
        <Line points={ring((layout.trackWidth + layout.boardOffset) / 2)} closed stroke={APRON_COLOR} strokeWidth={layout.boardOffset - layout.trackWidth + 0.05} />
      )}
      {/* Stand seen from above: tiers, rims and rows of seats with fans */}
      {layout.stand &&
        standBands(layout).map((band, i) => {
          const step = STAND_PROFILE[i]
          const color = kindColor[band.kind]
          const mid = (band.from + band.to) / 2
          const rows = step.rows
          return (
            <Group key={`band-${i}`}>
              <Line points={ring(mid)} closed stroke={color} strokeWidth={band.to - band.from + 0.02} />
              {Array.from({ length: rows }, (_, r) => {
                const o = band.from + ((r + 0.5) * (band.to - band.from)) / rows
                return (
                  <Line
                    key={r}
                    points={ring(o)}
                    closed
                    stroke={r % 2 === 0 ? 'rgba(255,255,255,0.55)' : shade(color, 0.55)}
                    strokeWidth={((band.to - band.from) / rows) * 0.55}
                    dash={[0.3, 0.45 + (r % 3) * 0.1]}
                    dashOffset={r * 0.37}
                    opacity={0.7}
                  />
                )
              })}
            </Group>
          )
        })}
      {/* Boards */}
      {layout.board && (
        <>
          <Line points={ring(layout.boardOffset + BOARD_THICKNESS / 2)} closed stroke="#0b1220" strokeWidth={BOARD_THICKNESS} />
          <Line points={ring(layout.boardOffset + 0.04)} closed stroke={BOARD_ACCENT} strokeWidth={0.08} />
        </>
      )}
      {/* Track of red sand */}
      {layout.lanes > 0 && (
        <>
          <Line points={ring(layout.trackWidth / 2)} closed stroke={SAND_COLOR} strokeWidth={layout.trackWidth} />
          {Array.from({ length: layout.lanes - 1 }, (_, i) => (
            <Line key={i} points={ring((i + 1) * lane)} closed stroke="rgba(255,255,255,0.8)" strokeWidth={0.07} />
          ))}
          <Line points={ring(0.07)} closed stroke="#ffffff" strokeWidth={0.14} />
          <Line points={ring(layout.trackWidth - 0.05)} closed stroke="rgba(255,255,255,0.8)" strokeWidth={0.1} />
        </>
      )}
      {/* Finish line (chequered, lower straight) and start line (upper straight) */}
      {hasTrack && (
        <>
          {Array.from({ length: squares * 2 }, (_, k) => {
            const row = k % squares
            const col = Math.floor(k / squares)
            return (
              <Rect
                key={k}
                x={finishX + col * square}
                y={y0 + row * square}
                width={square}
                height={square}
                fill={(row + col) % 2 === 0 ? '#0f172a' : '#ffffff'}
              />
            )
          })}
          <Rect x={startX} y={layout.cy - layout.radius - layout.trackWidth} width={0.22} height={layout.trackWidth} fill="#ffffff" />
          {/* Lane numbers just before the finish line */}
          {Array.from({ length: layout.lanes }, (_, i) => (
            <MeterText
              key={i}
              text={String(i + 1)}
              x={finishX - 3.2}
              y={y0 + (i + 0.5) * lane}
              width={1.4}
              height={1}
              align="center"
              verticalAlign="middle"
              fontSize={0.9}
              fontStyle="bold"
              fill="rgba(255,255,255,0.9)"
              rotation={numberRotation}
              offsetX={0.7}
              offsetY={0.5}
              wrap="none"
            />
          ))}
        </>
      )}
    </Group>
  )
}
