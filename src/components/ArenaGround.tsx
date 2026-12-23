import { Circle, Group, Line, Rect } from 'react-konva'
import type { Rect as ViewRect } from '../field/dimensions'
import { arenaLayout, arenaRingLine, ARENA_ROW, ARENA_SEAT, ARENA_SEAT_GAP, DEFAULT_ARENA_COLORS, type ArenaColors } from '../field/arena'
import { shade } from '../field/stadium'

/** Big enough to reach the corners of any view. */
const HUGE = 400
const MOAT_COLOR = '#0c0f11'
const WALK_COLOR = '#5b6168'
const CONCOURSE_COLOR = '#d5d8da'
const ENTRANCE_COLOR = '#14171a'
const OUTSIDE_COLOR = '#0b0e10'

/**
 * Football stadium lying flat on the ground (it goes with the 3D view): boards, moat, lower and
 * upper tier with dashed rows of seats (one path per row), stairs, entrances in the concourse,
 * roof ring with floodlights, and a faint floodlight glow over the grass. The grass itself with
 * its mowing pattern is drawn underneath by Pitch. The standing tiers come on top in 3D.
 */
export function ArenaGround({
  surround,
  viewport,
  size,
}: {
  surround: { arenaColors?: ArenaColors }
  viewport: ViewRect
  size: { length: number; width: number }
}) {
  const layout = arenaLayout(size)
  const colors = surround.arenaColors ?? DEFAULT_ARENA_COLORS
  const ring = (offset: number) => arenaRingLine(layout, offset)
  const band = (from: number, to: number, color: string, key: string) => (
    <Line key={key} points={ring((from + to) / 2)} closed stroke={color} strokeWidth={to - from + 0.02} />
  )
  const { grass } = layout
  const glowRadius = Math.max(grass.width, grass.height) * 0.62
  const lastRows = layout.rows.filter((r) => r.tier === 'upper' && r.index >= 4)

  return (
    <Group listening={false} clipX={viewport.x} clipY={viewport.y} clipWidth={viewport.width} clipHeight={viewport.height}>
      {/* Floodlight glow over the grass: lighter in the middle, darker at the edge */}
      <Rect
        x={grass.x}
        y={grass.y}
        width={grass.width}
        height={grass.height}
        cornerRadius={layout.radius}
        fillRadialGradientStartPoint={{ x: grass.width / 2, y: grass.height / 2 }}
        fillRadialGradientEndPoint={{ x: grass.width / 2, y: grass.height / 2 }}
        fillRadialGradientStartRadius={0}
        fillRadialGradientEndRadius={glowRadius}
        fillRadialGradientColorStops={[0, 'rgba(255,255,240,0.10)', 0.55, 'rgba(255,255,240,0.02)', 1, 'rgba(0,0,0,0.22)']}
      />
      {/* Everything outside the grass */}
      <Line points={ring(HUGE / 2)} closed stroke={OUTSIDE_COLOR} strokeWidth={HUGE} lineJoin="round" />
      {band(layout.board.from, layout.board.to, colors.board, 'board')}
      {band(layout.moat.from, layout.moat.to, MOAT_COLOR, 'moat')}
      {band(layout.walk.from, layout.walk.to, WALK_COLOR, 'walk')}
      {band(layout.lower.from, layout.lower.to, shade(colors.seatB, 0.55), 'lower')}
      {band(layout.concourse.from, layout.concourse.to, CONCOURSE_COLOR, 'concourse')}
      {band(layout.upper.from, layout.upper.to, shade(colors.seatB, 0.55), 'upper')}
      {band(layout.roof.from, layout.roof.to, colors.roof, 'roof')}
      {/* Rows of seats: one dashed path per row, colors taking turns */}
      {layout.rows.map((r, i) => (
        <Line
          key={`row-${i}`}
          points={ring(r.offset)}
          closed
          stroke={r.index % 2 === 0 ? colors.seatA : colors.seatB}
          strokeWidth={ARENA_ROW * 0.62}
          dash={[ARENA_SEAT, ARENA_SEAT_GAP]}
          dashOffset={(i % 2) * 0.5}
        />
      ))}
      {/* Shade of the roof over the last rows */}
      {lastRows.length > 0 && (
        <Line
          points={ring((lastRows[0].offset - ARENA_ROW / 2 + layout.upper.to) / 2)}
          closed
          stroke="rgba(0,0,0,0.32)"
          strokeWidth={layout.upper.to - lastRows[0].offset + ARENA_ROW / 2}
        />
      )}
      {/* Stairs through both tiers and the entrances in the concourse */}
      {layout.stairs.map((s, i) => (
        <Line key={`stair-${i}`} points={[s.from.x, s.from.y, s.to.x, s.to.y]} stroke={colors.stairs} strokeWidth={1.1} />
      ))}
      {layout.stairs.map((s, i) => {
        const half = (layout.concourse.to - layout.concourse.from) * 0.32
        return (
          <Line
            key={`door-${i}`}
            points={[s.entrance.x - s.nx * half, s.entrance.y - s.ny * half, s.entrance.x + s.nx * half, s.entrance.y + s.ny * half]}
            stroke={ENTRANCE_COLOR}
            strokeWidth={1.7}
          />
        )
      })}
      {/* Edge of the roof towards the pitch */}
      <Line points={ring(layout.roof.from + 0.1)} closed stroke="rgba(255,255,255,0.35)" strokeWidth={0.2} />
      {/* Floodlights: a bar with five lamps in every roof corner, facing the middle of the pitch */}
      {layout.lights.map((l, i) => (
        <Group key={`light-${i}`}>
          <Line
            points={[l.x - (l.ux * l.length) / 2, l.y - (l.uy * l.length) / 2, l.x + (l.ux * l.length) / 2, l.y + (l.uy * l.length) / 2]}
            stroke="#2b3036"
            strokeWidth={1.3}
            lineCap="round"
          />
          {l.lamps.map((p, j) => (
            <Circle key={j} x={p.x} y={p.y} radius={0.5} fill="#fffbe8" shadowColor="#fff6c8" shadowBlur={6} shadowOpacity={0.9} />
          ))}
        </Group>
      ))}
    </Group>
  )
}
