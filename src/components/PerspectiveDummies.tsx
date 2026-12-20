import { Circle, Ellipse, Group, Line, Rect } from 'react-konva'
import { contrastTextColor, shadeColor } from '../items/colors'
import { MeterText } from './MeterText'

// Training dummies seen slightly from above (own drawings). They always stand upright
// on screen; the caller turns them back against the view rotation.

const SHADOW = 'rgba(0,0,0,0.28)'

/** Side lighting: light on the left, dark on the right. */
function sideGradient(color: string, x1: number, x2: number) {
  return {
    fillLinearGradientStartPoint: { x: x1, y: 0 },
    fillLinearGradientEndPoint: { x: x2, y: 0 },
    fillLinearGradientColorStops: [0, shadeColor(color, 0.35), 0.45, color, 1, shadeColor(color, -0.45)],
  }
}

/** Pole dummy: weighted foot, pole with reflective bands, shadow on the ground. */
export function PoleDummyShape({ color }: { color: string }) {
  const half = 0.13
  const top = -1.35
  const bottom = 1.05
  return (
    <Group>
      <Ellipse x={0.45} y={bottom + 0.05} radiusX={0.75} radiusY={0.2} fill={SHADOW} rotation={-8} />
      <Ellipse y={bottom} radiusX={0.5} radiusY={0.18} fill="#1f2937" />
      <Ellipse y={bottom - 0.08} radiusX={0.42} radiusY={0.14} fill="#374151" />
      <Rect x={-half} y={top} width={half * 2} height={bottom - top} {...sideGradient(color, -half, half)} />
      {[-0.95, -0.35].map((y) => (
        <Rect key={y} x={-half} y={y} width={half * 2} height={0.16} fill="rgba(255,255,255,0.85)" />
      ))}
      <Ellipse y={top} radiusX={half} radiusY={0.05} fill={shadeColor(color, 0.4)} />
    </Group>
  )
}

/**
 * Standing cone seen slightly from above: base plate, tapering body with two bands. Colored
 * with white bands; "Vollfarbe" (`plain`) leaves the bands out.
 */
export function ConeStandingShape({ color, plain = false }: { color: string; plain?: boolean }) {
  const ground = 1.05
  const height = 0.62
  const baseHalf = 0.26
  const topHalf = 0.05
  const top = ground - height
  // Half width of the cone body at a height t (0 = base, 1 = top)
  const halfAt = (t: number) => baseHalf + (topHalf - baseHalf) * t
  const yAt = (t: number) => ground - 0.04 - (height - 0.04) * t
  const band = (t1: number, t2: number) => [-halfAt(t1), yAt(t1), -halfAt(t2), yAt(t2), halfAt(t2), yAt(t2), halfAt(t1), yAt(t1)]
  return (
    <Group>
      <Ellipse x={0.22} y={ground + 0.02} radiusX={0.5} radiusY={0.12} fill={SHADOW} rotation={-6} />
      <Ellipse y={ground - 0.01} radiusX={baseHalf + 0.06} radiusY={0.09} fill={shadeColor(color, -0.35)} />
      <Line
        points={band(0, 1)}
        closed
        {...sideGradient(color, -baseHalf, baseHalf)}
        stroke="rgba(0,0,0,0.3)"
        strokeWidth={0.014}
        lineJoin="round"
      />
      <Ellipse y={yAt(0)} radiusX={baseHalf} radiusY={0.07} fill="rgba(0,0,0,0)" />
      {!plain &&
        [
          [0.3, 0.46],
          [0.64, 0.8],
        ].map(([a, b]) => <Line key={a} points={band(a, b)} closed fill="rgba(255,255,255,0.92)" />)}
      <Ellipse y={top} radiusX={topHalf} radiusY={0.02} fill={shadeColor(color, 0.4)} />
    </Group>
  )
}

/**
 * Figure dummy (mannequin): head, shoulders and body on a foot, with shadow. With `outline`
 * only the torso is colored; head and legs are thin outlines, like a training dummy on a stand.
 */
export function FigureDummyShape({ color, label = '', outline = false }: { color: string; label?: string; outline?: boolean }) {
  const bottom = 1.1
  if (outline) return <OutlineDummy color={color} label={label} />
  const body = [-0.42, -0.55, 0.42, -0.55, 0.3, 0.75, 0.12, 0.75, 0.12, bottom - 0.05, -0.12, bottom - 0.05, -0.12, 0.75, -0.3, 0.75]
  return (
    <Group>
      <Ellipse x={0.5} y={bottom + 0.05} radiusX={0.85} radiusY={0.22} fill={SHADOW} rotation={-8} />
      <Ellipse y={bottom} radiusX={0.5} radiusY={0.17} fill="#1f2937" />
      <Line points={body} closed tension={0.15} {...sideGradient(color, -0.42, 0.42)} stroke="rgba(0,0,0,0.35)" strokeWidth={0.03} />
      <Circle y={-0.85} radius={0.24} {...sideGradient(color, -0.24, 0.24)} stroke="rgba(0,0,0,0.35)" strokeWidth={0.03} />
      {/* Number or letter on the chest, as on a shirt */}
      {label && (
        <MeterText
          text={label}
          x={-0.4}
          y={-0.5}
          width={0.8}
          height={0.7}
          align="center"
          verticalAlign="middle"
          fontSize={label.length > 1 ? 0.42 : 0.52}
          fontStyle="bold"
          fill={contrastTextColor(color)}
          stroke={contrastTextColor(color) === '#ffffff' ? 'rgba(15,23,42,0.55)' : 'rgba(255,255,255,0.5)'}
          strokeWidth={0.04}
          fillAfterStrokeEnabled
          wrap="none"
        />
      )}
    </Group>
  )
}

/** Dummy with a colored torso and head and legs as thin outlines. */
function OutlineDummy({ color, label }: { color: string; label: string }) {
  const ground = 1.1
  const line = { stroke: '#1f2937', strokeWidth: 0.035, lineJoin: 'round' as const }
  const text = contrastTextColor(color)
  return (
    <Group>
      <Ellipse x={0.3} y={ground + 0.03} radiusX={0.55} radiusY={0.12} fill={SHADOW} />
      {/* legs: two long, thin outlines */}
      <Line points={[-0.17, 0.5, -0.19, ground, -0.07, ground, -0.04, 0.5]} closed fill="rgba(255,255,255,0.12)" {...line} />
      <Line points={[0.04, 0.5, 0.07, ground, 0.19, ground, 0.17, 0.5]} closed fill="rgba(255,255,255,0.12)" {...line} />
      {/* neck and head */}
      <Line points={[-0.05, -0.62, -0.05, -0.5, 0.05, -0.5, 0.05, -0.62]} closed fill="rgba(255,255,255,0.12)" {...line} />
      <Ellipse y={-0.85} radiusX={0.17} radiusY={0.24} fill="rgba(255,255,255,0.15)" {...line} />
      {/* colored torso */}
      <Line
        points={[-0.33, -0.52, 0.33, -0.52, 0.31, 0.55, -0.31, 0.55]}
        closed
        tension={0.12}
        {...sideGradient(color, -0.33, 0.33)}
        stroke="#1f2937"
        strokeWidth={0.035}
        lineJoin="round"
      />
      {label && (
        <MeterText
          text={label}
          x={-0.3}
          y={-0.4}
          width={0.6}
          height={0.7}
          align="center"
          verticalAlign="middle"
          fontSize={label.length > 1 ? 0.36 : 0.46}
          fontStyle="bold"
          fill={text}
          wrap="none"
        />
      )}
    </Group>
  )
}
