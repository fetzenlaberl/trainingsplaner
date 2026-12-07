import { linePath } from '../lines/arc'
import { Group, Line as KonvaLine } from 'react-konva'
import {
  arrowHead,
  endDirection,
  flatten,
  offsetPolyline,
  polylineLength,
  startDirection,
  trimEnd,
  trimStart,
  wavePolyline,
} from '../lines/geometry'
import { useContext } from 'react'
import { Circle } from 'react-konva'
import { MeterText } from './MeterText'
import { pointAtDistance } from '../lines/geometry'
import { ViewRotationContext } from './viewRotationContext'
import { displayColor } from '../field/pitchStyle'
import { dashStyle, lineHead, lineTail, weightFactor } from '../lines/styles'
import type { BallHeight, Line, LineEnd, Point } from '../model/types'
import { ballHeightAt, hasBallHeight } from '../lines/ballHeight'
import { PitchColorContext } from './pitchColorContext'

type LineShapeProps = Pick<Line, 'type' | 'points' | 'smooth' | 'arc' | 'color' | 'pattern' | 'weight' | 'head' | 'tail' | 'height'> & {
  /** Action step number shown on the line */
  step?: number | null
  /** Pixels per meter, used to keep lines readable at small sizes */
  scale: number
  opacity?: number
}

/** Draws a line in meter units: pattern and weight as chosen, with an arrowhead except for plain lines. */
export function LineShape({
  type,
  points,
  smooth,
  arc,
  color: chosenColor,
  pattern,
  weight,
  head,
  tail,
  height,
  step = null,
  scale,
  opacity = 1,
}: LineShapeProps) {
  const upright = -useContext(ViewRotationContext)
  const color = displayColor(chosenColor, useContext(PitchColorContext))
  const path = linePath({ points, smooth, arc })
  const end = path[path.length - 1]
  const total = polylineLength(path)
  if (total === 0) return null

  const strokeWidth = Math.max(0.22, 2 / scale) * weightFactor(weight)
  const headKind = lineHead({ type, head })
  const tailKind = lineTail({ tail })
  const shotGap = Math.max(0.25, 2.5 / scale)
  // Both ends share the line's length, so a short line with two arrowheads keeps some body.
  const arrowLength = Math.min(
    Math.max(1.2, 10 / scale) * (type === 'shot' ? 1.3 : 1) * Math.sqrt(weightFactor(weight)),
    total * (tailKind === 'none' ? 0.5 : 0.3),
  )
  const arrowWidth = type === 'shot' ? 2 * shotGap + arrowLength * 0.8 : arrowLength * 0.8
  const endShape = { length: arrowLength, width: arrowWidth, color, strokeWidth }
  const body = trimStart(
    trimEnd(path, endTrim(headKind, arrowLength, strokeWidth, type)),
    endTrim(tailKind, arrowLength, strokeWidth, type),
  )
  const start = path[0]
  const { dash, lineCap } = dashStyle(pattern, strokeWidth)

  const stroke = {
    stroke: color,
    strokeWidth,
    lineCap,
    dash,
    lineJoin: 'round' as const,
  }

  let bodyShapes
  switch (type) {
    case 'pass':
    case 'run':
    case 'line':
    case 'free':
    case 'freeArrow':
      bodyShapes = <KonvaLine points={flatten(body)} {...stroke} />
      break
    case 'dribble':
      bodyShapes = (
        <KonvaLine
          points={flatten(
            wavePolyline(body, Math.max(0.35, 3 / scale), Math.max(1.5, 12 / scale)),
          )}
          {...stroke}
        />
      )
      break
    case 'shot':
      bodyShapes = (
        <>
          <KonvaLine points={flatten(offsetPolyline(body, shotGap))} {...stroke} />
          <KonvaLine points={flatten(offsetPolyline(body, -shotGap))} {...stroke} />
        </>
      )
      break
  }

  return (
    <Group listening={false} opacity={opacity}>
      {bodyShapes}
      {step !== null && (
        <StepBadge step={step} at={pointAtDistance(path, total / 2)} radius={Math.max(0.9, 9 / scale)} rotation={upright} />
      )}
      {height && height !== 'flat' && hasBallHeight(type) && (
        <KonvaLine points={flatten(flightArc(path, total, height, upright))} stroke={color} strokeWidth={strokeWidth * 0.7} opacity={0.8} lineCap="round" lineJoin="round" />
      )}
      <EndShape kind={headKind} tip={end} dir={endDirection(path)} {...endShape} />
      <EndShape kind={tailKind} tip={start} dir={startDirection(path)} {...endShape} />
    </Group>
  )
}

/** On screen the flight arc is drawn a bit lower than the real height, so it stays close to its line. */
const ARC_SCALE = 0.8

/**
 * Arc above a pass or shot through the air: follows the line and rises to its top in the middle,
 * always towards the top of the screen (`upright` turns "up" for portrait views).
 */
function flightArc(path: Point[], total: number, height: BallHeight, upright: number): Point[] {
  const rad = (upright * Math.PI) / 180
  // Screen "up" (0, -1) in the coordinates of the pitch
  const up = { x: Math.sin(rad), y: -Math.cos(rad) }
  const steps = 24
  const arc: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = pointAtDistance(path, t * total)
    const lift = ballHeightAt(height, total, t) * ARC_SCALE
    arc.push({ x: p.x + up.x * lift, y: p.y + up.y * lift })
  }
  return arc
}

/** How much of the line body an end shape covers (meters), so the body does not poke through the tip. */
function endTrim(kind: LineEnd, length: number, strokeWidth: number, type: Line['type']): number {
  switch (kind) {
    case 'arrow':
      return length * 0.8
    case 'slim':
      return length * SLIM_LENGTH * 0.85
    case 'open':
      // The double line of a shot would cross the open arms, so it stops inside them.
      return type === 'shot' ? length * 0.6 : strokeWidth * 0.5
    default:
      return 0
  }
}

/** The slim arrowhead is longer and narrower than the usual one. */
const SLIM_LENGTH = 1.5
const SLIM_WIDTH = 0.55

/** Shape at one end of a line, pointing out of the line along `dir`. */
function EndShape({
  kind,
  tip,
  dir,
  length,
  width,
  color,
  strokeWidth,
}: {
  kind: LineEnd
  tip: Point
  dir: Point
  length: number
  width: number
  color: string
  strokeWidth: number
}) {
  switch (kind) {
    case 'arrow':
      return (
        <KonvaLine
          points={flatten(arrowHead(tip, dir, length, width))}
          closed
          fill={color}
          stroke={color}
          strokeWidth={strokeWidth / 2}
          lineJoin="round"
        />
      )
    case 'slim':
      return (
        <KonvaLine
          points={flatten(arrowHead(tip, dir, length * SLIM_LENGTH, width * SLIM_WIDTH))}
          closed
          fill={color}
          stroke={color}
          strokeWidth={strokeWidth / 2}
          lineJoin="round"
        />
      )
    case 'open': {
      const [point, left, right] = arrowHead(tip, dir, length, width * 1.1)
      return (
        <KonvaLine
          points={flatten([left, point, right])}
          stroke={color}
          strokeWidth={Math.max(strokeWidth * 1.3, length * 0.12)}
          lineCap="round"
          lineJoin="round"
        />
      )
    }
    case 'dot':
      return <Circle x={tip.x} y={tip.y} radius={Math.max(strokeWidth * 1.6, length * 0.28)} fill={color} />
    case 'bar': {
      const half = width * 0.6
      return (
        <KonvaLine
          points={[tip.x - dir.y * half, tip.y + dir.x * half, tip.x + dir.y * half, tip.y - dir.x * half]}
          stroke={color}
          strokeWidth={Math.max(strokeWidth * 1.4, length * 0.14)}
          lineCap="round"
        />
      )
    }
    case 'none':
      return null
  }
}

/** Numbered circle marking the order of actions. */
function StepBadge({
  step,
  at,
  radius,
  rotation,
}: {
  step: number
  at: { x: number; y: number }
  radius: number
  rotation: number
}) {
  return (
    <>
      <Circle x={at.x} y={at.y} radius={radius} fill="#111827" stroke="#ffffff" strokeWidth={radius * 0.15} />
      <MeterText
        text={String(step)}
        x={at.x}
        y={at.y}
        rotation={rotation}
        width={radius * 2}
        height={radius * 2}
        offsetX={radius}
        offsetY={radius}
        align="center"
        verticalAlign="middle"
        fontSize={radius * (step > 9 ? 1 : 1.25)}
        fontStyle="bold"
        fill="#ffffff"
      />
    </>
  )
}
