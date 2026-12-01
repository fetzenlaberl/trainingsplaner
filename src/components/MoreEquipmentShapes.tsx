// More training equipment, drawn in meter units centered at (0, 0): shooting target sheet,
// row of mini hurdles, medicine ball, ball net, bibs, water bottle, bench, plyo box, whistle
// and footprints. All shapes are drawn here from simple forms (no outside graphics).

import { Circle, Ellipse, Group, Line, Rect } from 'react-konva'
import { HurdleShape } from './EquipmentShapes'

const EDGE = 'rgba(15,23,42,0.6)'
const HOLE = 'rgba(15,23,42,0.75)'

/** Shooting target sheet seen from the front: a panel with holes in the corners, on short legs. */
export function TargetSheetShape({ color }: { color: string }) {
  const half = 1.5
  const top = -0.9
  const bottom = 0.6
  const holes = [
    [-1.05, -0.5],
    [1.05, -0.5],
    [-1.05, 0.22],
    [1.05, 0.22],
  ]
  return (
    <Group>
      <Line points={[-half + 0.15, bottom, -half + 0.05, 0.95]} stroke={EDGE} strokeWidth={0.08} lineCap="round" />
      <Line points={[half - 0.15, bottom, half - 0.05, 0.95]} stroke={EDGE} strokeWidth={0.08} lineCap="round" />
      <Rect x={-half} y={top} width={half * 2} height={bottom - top} fill={color} stroke={EDGE} strokeWidth={0.06} cornerRadius={0.06} />
      {holes.map(([x, y]) => (
        <Circle key={`${x},${y}`} x={x} y={y} radius={0.27} fill={HOLE} stroke="#ffffff" strokeWidth={0.04} />
      ))}
    </Group>
  )
}

/** Five mini hurdles in a row, one meter apart (running direction along the facing). */
export function HurdleRowShape({ color, rotation }: { color: string; rotation: number }) {
  return (
    <Group rotation={rotation}>
      {[-2, -1, 0, 1, 2].map((x) => (
        <Group key={x} x={x}>
          <HurdleShape color={color} rotation={0} />
        </Group>
      ))}
    </Group>
  )
}

/** Medicine ball: a heavy ball with seams. */
export function MedicineBallShape({ color }: { color: string }) {
  const r = 0.45
  return (
    <Group>
      <Circle radius={r} fill={color} stroke="#111827" strokeWidth={0.06} />
      <Ellipse radiusX={r * 0.42} radiusY={r * 0.97} stroke="rgba(0,0,0,0.45)" strokeWidth={0.04} />
      <Line points={[-r * 0.97, 0, r * 0.97, 0]} stroke="rgba(0,0,0,0.45)" strokeWidth={0.04} />
      <Circle x={-r * 0.35} y={-r * 0.4} radius={r * 0.18} fill="rgba(255,255,255,0.25)" />
    </Group>
  )
}

/** Net bag full of balls, tied at the top. */
export function BallNetShape({ color }: { color: string }) {
  const balls = [
    [-0.3, 0.3],
    [0.3, 0.3],
    [0, -0.05],
    [-0.32, -0.25],
    [0.32, -0.25],
  ]
  return (
    <Group>
      {balls.map(([x, y]) => (
        <Circle key={`${x},${y}`} x={x} y={y} radius={0.25} fill="#ffffff" stroke="#111827" strokeWidth={0.03} />
      ))}
      {/* Bag outline narrowing to the knot */}
      <Line
        points={[0, -0.85, 0.35, -0.55, 0.62, -0.1, 0.6, 0.45, 0.3, 0.68, -0.3, 0.68, -0.6, 0.45, -0.62, -0.1, -0.35, -0.55]}
        closed
        tension={0.35}
        stroke={color}
        strokeWidth={0.06}
      />
      {/* Mesh */}
      {[-0.3, 0, 0.3].map((x) => (
        <Line key={`v${x}`} points={[0, -0.85, x * 1.6, 0.68]} stroke={color} strokeWidth={0.03} opacity={0.8} />
      ))}
      {[-0.1, 0.3].map((y) => (
        <Line key={`h${y}`} points={[-0.6, y, 0.6, y]} stroke={color} strokeWidth={0.03} opacity={0.8} tension={0.4} />
      ))}
      <Circle y={-0.88} radius={0.08} fill={color} />
    </Group>
  )
}

const VEST = [-0.3, -0.5, -0.12, -0.5, 0, -0.36, 0.12, -0.5, 0.3, -0.5, 0.42, -0.18, 0.36, 0.5, -0.36, 0.5, -0.42, -0.18]

/** Small stack of bibs (training vests). */
export function BibsShape({ color }: { color: string }) {
  return (
    <Group>
      <Line x={0.14} y={-0.1} points={VEST} closed fill={color} stroke={EDGE} strokeWidth={0.04} opacity={0.75} />
      <Line points={VEST} closed fill={color} stroke={EDGE} strokeWidth={0.04} />
      <Line points={[-0.12, -0.5, 0, -0.36, 0.12, -0.5]} stroke={EDGE} strokeWidth={0.03} />
    </Group>
  )
}

/** Water bottle seen from the side (drinking break). */
export function BottleShape({ color }: { color: string }) {
  return (
    <Group>
      <Rect x={-0.19} y={-0.36} width={0.38} height={0.86} fill={color} stroke={EDGE} strokeWidth={0.04} cornerRadius={0.09} />
      <Rect x={-0.19} y={-0.02} width={0.38} height={0.2} fill="rgba(255,255,255,0.65)" />
      <Rect x={-0.1} y={-0.52} width={0.2} height={0.17} fill={color} stroke={EDGE} strokeWidth={0.03} />
      <Rect x={-0.13} y={-0.66} width={0.26} height={0.14} fill="#111827" cornerRadius={0.03} />
    </Group>
  )
}

/** Bench seen from above: seat of planks and two legs (long side across the facing). */
export function BenchShape({ color, rotation }: { color: string; rotation: number }) {
  const half = 1.5
  return (
    <Group rotation={rotation}>
      {[-half + 0.2, half - 0.32].map((x) => (
        <Rect key={x} x={x} y={-0.32} width={0.12} height={0.64} fill="rgba(15,23,42,0.8)" />
      ))}
      <Rect x={-half} y={-0.22} width={half * 2} height={0.44} fill={color} stroke={EDGE} strokeWidth={0.04} cornerRadius={0.04} />
      {[-0.073, 0.073].map((y) => (
        <Line key={y} points={[-half + 0.04, y, half - 0.04, y]} stroke="rgba(0,0,0,0.35)" strokeWidth={0.025} />
      ))}
    </Group>
  )
}

/** Plyo box (jump box) seen from above, with a soft pad on top. */
export function JumpBoxShape({ color, rotation }: { color: string; rotation: number }) {
  return (
    <Group rotation={rotation}>
      <Rect x={-0.6} y={-0.4} width={1.2} height={0.8} fill={color} stroke={EDGE} strokeWidth={0.05} cornerRadius={0.05} />
      <Rect x={-0.48} y={-0.28} width={0.96} height={0.56} fill="rgba(255,255,255,0.3)" stroke="rgba(0,0,0,0.25)" strokeWidth={0.03} cornerRadius={0.04} />
    </Group>
  )
}

/** Whistle seen from the side (e.g. "start on the whistle"). */
export function WhistleShape({ color }: { color: string }) {
  return (
    <Group>
      <Rect x={-0.6} y={-0.24} width={0.62} height={0.22} fill={color} stroke={EDGE} strokeWidth={0.04} cornerRadius={0.04} />
      <Circle x={0.12} y={0.06} radius={0.3} fill={color} stroke={EDGE} strokeWidth={0.04} />
      <Rect x={-0.12} y={-0.24} width={0.12} height={0.08} fill="#111827" />
      <Circle x={0.38} y={-0.24} radius={0.1} stroke={EDGE} strokeWidth={0.04} />
      <Circle x={0.04} y={-0.02} radius={0.09} fill="rgba(255,255,255,0.35)" />
    </Group>
  )
}

/** Four footprints, left and right in turn, walking along the facing. */
export function FootprintsShape({ color, rotation }: { color: string; rotation: number }) {
  const steps = [-0.9, -0.3, 0.3, 0.9]
  return (
    <Group rotation={rotation}>
      {steps.map((x, i) => {
        const y = i % 2 === 0 ? 0.2 : -0.2
        return (
          <Group key={x} x={x} y={y}>
            <Ellipse x={0.06} radiusX={0.15} radiusY={0.075} fill={color} />
            <Circle x={-0.17} radius={0.06} fill={color} />
          </Group>
        )
      })}
    </Group>
  )
}
