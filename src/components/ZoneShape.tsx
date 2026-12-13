import { useContext } from 'react'
import { Ellipse, Group, Line, Rect, Shape } from 'react-konva'
import type Konva from 'konva'
import { traceRounded } from '../items/zoneDrawing'
import type { Point } from '../model/types'
import { MeterText } from './MeterText'
import { spotStops, withAlpha } from '../items/spotlight'
import { displayColor } from '../field/pitchStyle'
import { MINIGOAL } from '../items/equipment'
import { ELLIPSE_TENSION, zoneCorners, zoneCornerRadius, zoneExtent, zoneGoalPositions, zonePattern } from '../items/zones'
import { flatten } from '../lines/geometry'
import { dashStyle, weightFactor } from '../lines/styles'
import type { Zone } from '../model/types'
import { GoalShape } from './EquipmentShapes'
import { PitchColorContext } from './pitchColorContext'
import { ViewRotationContext } from './viewRotationContext'

type ZoneShapeProps = Pick<
  Zone,
  'shape' | 'width' | 'height' | 'corners' | 'color' | 'fillColor' | 'fillOpacity' | 'dashed' | 'label' | 'goals'
> &
  Partial<Pick<Zone, 'pattern' | 'weight' | 'rounded' | 'spot'>> & {
  /** Pixels per meter, keeps the outline visible at small sizes */
  scale: number
}

/** Draws a zone centered at (0, 0) in meter units (rotation is applied by the parent). */
export function ZoneShape({
  shape,
  width,
  height,
  corners,
  color: chosenColor,
  fillColor: chosenFill,
  fillOpacity,
  dashed,
  pattern: chosenPattern,
  weight,
  rounded,
  spot,
  label,
  goals,
  scale,
}: ZoneShapeProps) {
  const pitchColor = useContext(PitchColorContext)
  const color = displayColor(chosenColor, pitchColor)
  const fill = displayColor(chosenFill, pitchColor)
  const extent = zoneExtent({ shape, width, height, corners })
  // In portrait the label turns back upright; its box then spans the zone's height.
  const upright = -useContext(ViewRotationContext)
  const labelWidth = upright === 0 ? extent.width : extent.height
  const strokeWidth = Math.max(0.15, 1.5 / scale) * weightFactor(weight ?? 'medium')
  const pattern = zonePattern({ dashed, pattern: chosenPattern })
  const { dash, lineCap } = dashStyle(pattern, strokeWidth)
  // Fill and outline are separate shapes: only the fill is see-through.
  const outline = {
    stroke: color,
    strokeWidth,
    // The usual dashes of a zone are a little longer than those of a line.
    dash: pattern === 'dashed' ? [strokeWidth * 5, strokeWidth * 3] : dash,
    lineCap,
  }
  const radius = zoneCornerRadius({ shape, width, height, corners, rounded })
  // A reshaped circle is a smooth curve through its points.
  const smooth = shape === 'ellipse' ? ELLIPSE_TENSION : 0
  const outlineCorners = zoneCorners({ shape, width, height, corners })
  const outlinePoints = flatten(outlineCorners)
  // A spotlight: soft circle without a hard edge, the label bigger inside.
  const soft = spot === true && shape === 'ellipse' && !corners
  const fontSize = Math.min(
    soft ? 3 : 2,
    (upright === 0 ? extent.height : extent.width) / 3,
    labelWidth / Math.max(label.length * 0.6, 1),
  )

  return (
    <>
      {soft ? (
        <Shape
          scaleX={width / 2}
          scaleY={height / 2}
          sceneFunc={(ctx) => {
            // Unit circle, stretched to the zone by the scale
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
            for (const [at, a] of spotStops(Math.max(fillOpacity, 0.05))) g.addColorStop(at, withAlpha(fill, a))
            ctx.beginPath()
            ctx.arc(0, 0, 1, 0, Math.PI * 2)
            ctx.setAttr('fillStyle', g)
            ctx.fill()
          }}
        />
      ) : radius > 0 && (corners || shape !== 'rect') ? (
        <>
          {/* Free corners, triangle, rhombus …: straight edges with rounded corners */}
          <Shape sceneFunc={(ctx, node) => roundedPath(ctx, node, outlineCorners, radius)} fill={fill} opacity={fillOpacity} />
          <Shape sceneFunc={(ctx, node) => roundedPath(ctx, node, outlineCorners, radius)} {...outline} lineJoin="round" />
        </>
      ) : radius > 0 ? (
        <>
          <Rect x={-width / 2} y={-height / 2} width={width} height={height} cornerRadius={radius} fill={fill} opacity={fillOpacity} />
          <Rect x={-width / 2} y={-height / 2} width={width} height={height} cornerRadius={radius} {...outline} />
        </>
      ) : shape === 'ellipse' && !corners ? (
        <>
          <Ellipse radiusX={width / 2} radiusY={height / 2} fill={fill} opacity={fillOpacity} />
          <Ellipse radiusX={width / 2} radiusY={height / 2} {...outline} />
        </>
      ) : (
        <>
          <Line points={outlinePoints} closed tension={smooth} fill={fill} opacity={fillOpacity} />
          <Line points={outlinePoints} closed tension={smooth} {...outline} lineJoin="round" />
        </>
      )}
      {shape === 'rect' &&
        zoneGoalPositions(zoneCorners({ shape, width, height, corners }), goals).map((goal, i) => (
          <Group key={i} x={goal.x} y={goal.y}>
            <GoalShape
              width={MINIGOAL.width}
              depth={MINIGOAL.depth}
              color="#ffffff"
              rotation={goal.rotation}
              anchor="posts"
            />
          </Group>
        ))}
      {label && (
        <MeterText
          text={label}
          rotation={upright}
          width={labelWidth}
          offsetX={labelWidth / 2}
          // Inside a regular triangle the label sits lower, where there is more room.
          y={shape === 'triangle' && !corners ? height / 6 - fontSize / 2 : -fontSize / 2}
          align="center"
          fontSize={fontSize}
          fontStyle="bold"
          fill={color}
          listening={false}
        />
      )}
    </>
  )
}

function roundedPath(ctx: Konva.Context, node: Konva.Shape, corners: Point[], radius: number): void {
  ctx.beginPath()
  traceRounded(ctx, corners, radius)
  ctx.fillStrokeShape(node)
}
