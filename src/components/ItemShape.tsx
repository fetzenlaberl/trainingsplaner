import { LabelLeanContext } from './labelLeanContext'
import { fontStack, konvaFontStyle } from '../items/fonts'
import { TEXT_SIZE, textWrapWidth } from '../items/textExtent'
import { badgeFontSize } from '../items/badge'
import { useContext, useMemo } from 'react'
import { Circle, Ellipse, Group, Line, Rect, RegularPolygon, Shape, Wedge } from 'react-konva'
import { MeterText } from './MeterText'
import { measureText } from './textLayout'
import { grayBox, toGray } from '../items/mono'
import { DEFAULT_BAND_ALPHA } from '../items/textLook'
import { ConeStandingShape, FigureDummyShape, PoleDummyShape } from './PerspectiveDummies'
import { BIG_GOAL, DiscPoleShape, FlagPoleShape, GoalPerspectiveShape, MINI_GOAL } from './PerspectiveEquipment'
import { figureMirrored, OfficialFlag, PlayerFigureShape } from './PlayerFigures'
import { CrestItem, PictureItem } from './PictureShapes'
import { displayColor, isLightPitch, ON_WHITE_PITCH_COLOR } from '../field/pitchStyle'
import { contrastTextColor, outlineTextColor } from '../items/colors'
import { AGILITY_SQUARE } from '../items/palette'
import { MINIGOAL } from '../items/equipment'
import { realFigureOf } from '../realfigures/figureList'
import { RealFigureShape } from './RealFigureShape'
import {
  DiscShape,
  DummyShape,
  FlagShape,
  GoalShape,
  HurdleShape,
  LadderShape,
  PoleShape,
  ReboundShape,
  RingShape,
  SlalomShape,
  WallShape,
} from './EquipmentShapes'
import {
  BallNetShape,
  BenchShape,
  BibsShape,
  BottleShape,
  FootprintsShape,
  HurdleRowShape,
  JumpBoxShape,
  MedicineBallShape,
  TargetSheetShape,
  WhistleShape,
} from './MoreEquipmentShapes'
import { PitchColorContext } from './pitchColorContext'
import { ViewRotationContext } from './viewRotationContext'
import type { GlowStyle, Item, Kit } from '../model/types'
import { LABEL_ACCENT, textBoxStroke, type TextBoxStyle } from '../items/textBoxStyle'
import { dashStyle } from '../lines/styles'
import { traceTextBoxBody } from '../items/textBoxGeometry'
import { textBoxLayout, type TextBoxLayout } from './textBoxLayout'
import { BallShape } from './BallShape'
import { TypeReveal } from './TypeReveal'
import { blockRows } from '../animation/typeIn'

const PLAYER_RADIUS = 1
const TRIANGLE_RADIUS = 1.3
const CROSS_HALF = 0.85
/** Half height of the jersey in meters */
const SHIRT_SIZE = 1.15
/** Jersey outline in units of SHIRT_SIZE: collar, shoulders, sleeves, body */
const SHIRT_OUTLINE = [
  -0.34, -1, 0, -0.72, 0.34, -1, 0.78, -0.86, 1.08, -0.42, 0.74, -0.18, 0.62, -0.36, 0.62, 1, -0.62, 1, -0.62,
  -0.36, -0.74, -0.18, -1.08, -0.42, -0.78, -0.86,
]
const SHIRT_COLLAR = [-0.34, -1, 0, -0.72, 0.34, -1]
/** Jersey with shorts and socks: the jersey is drawn smaller and higher, so the whole kit keeps the size */
const KIT_SHIRT_SCALE = 0.72
const KIT_SHIRT_Y = -0.32
/** Shorts below the jersey (meters), with a small slit between the legs */
const KIT_SHORTS = [-0.5, 0.44, 0.5, 0.44, 0.55, 0.84, 0.07, 0.84, 0, 0.72, -0.07, 0.84, -0.55, 0.84]
/** Usual dark shorts when only the socks have a color */
export const DEFAULT_SHORTS = '#1f2937'
/** Half side of the coach badge in meters */
const COACH_HALF = 0.95
/** Radius of the referee and assistant badges in meters */
const OFFICIAL_RADIUS = 0.95
const BALL_RADIUS = 0.55
const CONE_RADIUS = 0.5
const GOAL_WIDTH = 5
const GOAL_DEPTH = 2
const NAME_FONT_SIZE = 0.8
const GLOW_COLOR = '#fde047'

type ShapeProps = Pick<Item, 'type' | 'color' | 'label' | 'rotation' | 'shape' | 'facing' | 'pose' | 'real' | 'box' | 'lean' | 'view' | 'symbol' | 'kit' | 'rim' | 'position' | 'badgeText' | 'glowColor' | 'glowStyle' | 'glowSize' | 'glowShade' | 'textGlow' | 'textOutline' | 'textThin' | 'textFamily' | 'textItalic' | 'textCaps' | 'textSpacing' | 'textAlign' | 'textLineHeight' | 'textBand' | 'textBandAlpha' | 'mono'> & {
  /** Player name tag (empty = none) */
  name?: string
  /** Highlight ring strength 0..1 */
  glow?: number
  /** Typing progress of the text in the animation, 0..1 (phase AB4); missing = whole text */
  typed?: number
}

/** Draws an item centered at (0, 0) in meter units. */
export function ItemShape({ type, color, label, rotation, shape, facing = true, name = '', glow = 0, pose, real, box, lean, view, symbol, kit, rim, position, badgeText, glowColor, glowStyle, glowSize, glowShade, textGlow, textOutline, textThin, textFamily, textItalic, textCaps, textSpacing, textAlign, textLineHeight, textBand, textBandAlpha, mono, typed }: ShapeProps) {
  // Black and white: every color of the item as a grey of the same brightness.
  if (mono) {
    color = toGray(color)
    glowColor = toGray(glowColor)
    textOutline = toGray(textOutline)
    textBand = toGray(textBand)
    box = grayBox(box)
  }
  const pitchColor = useContext(PitchColorContext)
  const upright = -useContext(ViewRotationContext)
  const onWhite = isLightPitch(pitchColor)
  if (real && realFigureOf({ type, real })) {
    // A former position icon keeps showing its code.
    const tag = [label || (shape === 'badge' ? position : ''), name].filter(Boolean).join(' ')
    return (
      <Group>
        {glow > 0 && (
          // Lying on the grass around the feet
          <Group rotation={upright}>
            <Group scaleY={0.45}>
              <HighlightRing strength={glow} color={glowColor} look={{ style: glowStyle, size: glowSize, shade: glowShade }} />
            </Group>
          </Group>
        )}
        <RealFigureShape
          type={type}
          color={color}
          kit={kit}
          real={real}
          rotation={rotation}
          loading={<ItemShape type={type} color={color} label={label || (type === 'coach' ? 'TR' : '')} rotation={rotation} shape="circle" facing={false} />}
        />
        {tag && (
          <Group scaleX={0.6} scaleY={0.6}>
            <NameTag name={tag} top={0.6} />
          </Group>
        )}
      </Group>
    )
  }
  switch (type) {
    case 'player':
      return (
        <Group>
          {glow > 0 && <HighlightRing strength={glow} color={glowColor} look={{ style: glowStyle, size: glowSize, shade: glowShade }} />}
          {shape === 'badge' ? (
            <PositionBadge color={color} code={position || label} symbol={symbol} rim={rim} textColor={badgeText} strong={glow > 0} />
          ) : (
            <PlayerShapeView color={color} label={label} rotation={rotation} shape={shape} facing={facing} symbol={symbol} kit={kit} rim={rim} />
          )}
          {name && <NameTag name={name} />}
        </Group>
      )
    case 'textbox':
      return <TextBox text={label} background={color} rotation={rotation + upright} style={box} typed={typed} />
    case 'ball':
      return <BallShape color={color} radius={BALL_RADIUS} />
    case 'cone':
      return (
        // Usual cone with edge and opening, fully colored, or only the colored outline.
        <Group rotation={rotation}>
          {symbol === 'outline' ? (
            <>
              <Circle radius={CONE_RADIUS - 0.05} fill="rgba(0,0,0,0)" stroke={color} strokeWidth={0.12} />
              <Circle radius={CONE_RADIUS * 0.4} stroke={color} strokeWidth={0.06} />
            </>
          ) : symbol === 'flat' ? (
            <Circle radius={CONE_RADIUS} fill={color} />
          ) : (
            <>
              <Circle radius={CONE_RADIUS} fill={color} stroke="#9a3412" strokeWidth={0.06} />
              <Circle radius={CONE_RADIUS * 0.45} fill="#fed7aa" />
            </>
          )}
        </Group>
      )
    case 'coneFigure':
      return (
        <Group rotation={upright}>
          <ConeStandingShape color={color} plain={symbol === 'flat'} />
        </Group>
      )
    case 'pole':
      return <PoleShape color={color} />
    case 'goal':
      return <GoalShape width={GOAL_WIDTH} depth={GOAL_DEPTH} color={color} rotation={rotation} />
    case 'minigoal':
      return <GoalShape width={MINIGOAL.width} depth={MINIGOAL.depth} color={color} rotation={rotation} />
    case 'slalom':
      return <SlalomShape color={color} rotation={rotation} />
    case 'poleDummy':
      // Seen from the side, so it always stands upright on screen.
      return (
        <Group rotation={upright}>
          <PoleDummyShape color={color} />
        </Group>
      )
    case 'flagPole':
      return (
        <Group rotation={upright}>
          <FlagPoleShape color={color} />
        </Group>
      )
    case 'discPole':
      return (
        <Group rotation={upright}>
          <DiscPoleShape color={color} lean={lean ?? 'right'} />
        </Group>
      )
    case 'goalFront':
    case 'minigoalFront':
      // Upright on screen like a picture, plus its own rotation (e.g. a goal standing at an angle).
      return (
        <Group rotation={rotation + upright}>
          <GoalPerspectiveShape color={color} view={view ?? 'front'} dims={type === 'goalFront' ? BIG_GOAL : MINI_GOAL} />
        </Group>
      )
    case 'figure':
      return (
        <Group rotation={upright}>
          {glow > 0 && <Ellipse y={1.1} radiusX={1.1} radiusY={0.38} stroke={GLOW_COLOR} strokeWidth={0.14} opacity={glow} listening={false} />}
          <PlayerFigureShape color={color} pose={pose ?? 'stand'} label={label} mirrored={figureMirrored(rotation - upright)} kit={kit} />
          {name && <NameTag name={name} />}
        </Group>
      )
    case 'marker':
      // Round marker with a number or letter; the text always reads upright.
      return (
        <Group rotation={upright}>
          {glow > 0 && <HighlightRing strength={glow * 0.6} color={glowColor} look={{ style: glowStyle, size: glowSize, shade: glowShade }} />}
          {/* As usual with dark edge and shadow, fully colored without edge, or only the colored ring */}
          {symbol === 'outline' ? (
            <Circle radius={0.72} fill="rgba(0,0,0,0)" stroke={color} strokeWidth={0.16} />
          ) : symbol === 'flat' ? (
            <Circle radius={0.78} fill={color} />
          ) : (
            <Circle radius={0.78} fill={color} stroke={rim ?? 'rgba(15,23,42,0.75)'} strokeWidth={rim ? 0.14 : 0.09} shadowColor="#000" shadowOpacity={0.3} shadowBlur={0.15} shadowOffsetY={0.06} />
          )}
          <MeterText
            text={label}
            x={-0.78}
            y={-0.78}
            width={1.56}
            height={1.56}
            align="center"
            verticalAlign="middle"
            fontSize={label.length > 1 ? 0.78 : 0.95}
            fontStyle="bold"
            fill={symbol === 'outline' ? outlineTextColor(color) : contrastTextColor(color)}
            {...(symbol === 'outline' ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
            wrap="none"
          />
        </Group>
      )
    case 'figureDummy':
      return (
        <Group rotation={upright}>
          <FigureDummyShape color={color} label={label} outline={symbol === 'outline'} />
        </Group>
      )
    case 'dummy':
      return (
        <Group rotation={rotation}>
          <DummyShape color={color} />
        </Group>
      )
    case 'wall':
      return <WallShape color={color} rotation={rotation} />
    case 'ladder':
      return <LadderShape color={color} rotation={rotation} />
    case 'hurdle':
      return <HurdleShape color={color} rotation={rotation} />
    case 'ring':
      return <RingShape color={color} symbol={symbol} />
    case 'flag':
      return <FlagShape color={color} rotation={rotation} />
    case 'disc':
      return <DiscShape color={color} symbol={symbol} />
    case 'image':
      // Pictures stay upright on screen in portrait, plus their own rotation.
      return (
        <Group rotation={rotation + upright}>
          <PictureItem id={label} mono={mono} />
        </Group>
      )
    case 'crest':
      // Like pictures: upright on screen in portrait, plus their own rotation.
      return (
        <Group rotation={rotation + upright}>
          <CrestItem id={label} mono={mono} />
        </Group>
      )
    case 'agility':
      return <AgilityGrid color={color} count={label === '4' ? 4 : 3} rotation={rotation} />
    case 'coach':
      return (
        <Group>
          {glow > 0 && <HighlightRing strength={glow} color={glowColor} look={{ style: glowStyle, size: glowSize, shade: glowShade }} />}
          <Group rotation={upright}>
            <Rect
              x={-COACH_HALF}
              y={-COACH_HALF}
              width={COACH_HALF * 2}
              height={COACH_HALF * 2}
              cornerRadius={0.35}
              // With white border (usual), fully colored, or only the colored outline
              {...(symbol === 'outline'
                ? { fill: 'rgba(0,0,0,0)', stroke: color, strokeWidth: 0.2 }
                : symbol === 'flat'
                  ? { fill: color }
                  : { fill: color, stroke: '#ffffff', strokeWidth: 0.15 })}
            />
            <MeterText
              text={label || (real ? 'TR' : '')}
              width={COACH_HALF * 2}
              height={COACH_HALF * 2}
              offsetX={COACH_HALF}
              offsetY={COACH_HALF}
              align="center"
              verticalAlign="middle"
              fontSize={0.85}
              fontStyle="bold"
              fill={symbol === 'outline' ? outlineTextColor(color) : contrastTextColor(color)}
              {...(symbol === 'outline' ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
            />
          </Group>
          {name && <NameTag name={name} />}
        </Group>
      )
    case 'referee':
    case 'assistant':
      return (
        <Group>
          {glow > 0 && <HighlightRing strength={glow} color={glowColor} look={{ style: glowStyle, size: glowSize, shade: glowShade }} />}
          <Group rotation={upright}>
            <OfficialSymbol color={color} label={label} symbol={symbol} flag={type === 'assistant'} />
          </Group>
          {name && <NameTag name={name} />}
        </Group>
      )
    case 'refereeFigure':
    case 'assistantFigure':
      return (
        <Group rotation={upright}>
          {glow > 0 && <Ellipse y={1.1} radiusX={1.1} radiusY={0.38} stroke={GLOW_COLOR} strokeWidth={0.14} opacity={glow} listening={false} />}
          <PlayerFigureShape
            color={color}
            pose="stand"
            label={label}
            mirrored={figureMirrored(rotation - upright)}
            official={type === 'assistantFigure' ? 'assistant' : 'referee'}
            kit={kit}
          />
          {name && <NameTag name={name} />}
        </Group>
      )
    case 'rebounder':
      return <ReboundShape color={color} rotation={rotation} />
    case 'targetSheet':
      return <TargetSheetShape color={color} />
    case 'hurdleRow':
      return <HurdleRowShape color={color} rotation={rotation} />
    case 'medicineBall':
      return <MedicineBallShape color={color} />
    case 'ballNet':
      return <BallNetShape color={color} />
    case 'bibs':
      return <BibsShape color={color} />
    case 'bottle':
      return <BottleShape color={color} />
    case 'bench':
      return <BenchShape color={color} rotation={rotation} />
    case 'jumpBox':
      return <JumpBoxShape color={color} rotation={rotation} />
    case 'whistle':
      return <WhistleShape color={color} />
    case 'footprints':
      return <FootprintsShape color={color} rotation={rotation} />
    case 'text': {
      const wrapWidth = textWrapWidth(label, { textFamily, textCaps, textSpacing })
      const font = {
        text: textCaps ? label.toUpperCase() : label,
        fontSize: TEXT_SIZE,
        fontStyle: konvaFontStyle(!textThin, textItalic === true),
        fontFamily: fontStack(textFamily),
        letterSpacing: (textSpacing ?? 0) * TEXT_SIZE,
        lineHeight: textLineHeight ?? 1,
      }
      // The lines as laid out: the block is as wide as its widest line and centered on the spot.
      const layout = measureText({ ...font, wrapWidth })
      const blockWidth = layout.width + 0.02
      const align = textAlign ?? 'center'
      const common = {
        ...font,
        rotation: rotation + upright,
        width: blockWidth,
        offsetX: blockWidth / 2,
        offsetY: layout.height / 2,
        align,
      }
      const glowFill = glowColor ?? GLOW_COLOR
      const bandPad = TEXT_SIZE * 0.22
      const rows = layout.lines.map((w, i) => ({
        x: align === 'left' ? -blockWidth / 2 : align === 'right' ? blockWidth / 2 - w : -w / 2,
        y: -layout.height / 2 + i * layout.step,
        w,
        h: layout.step,
      }))
      return (
        <TypeReveal rows={rows} progress={typed} step={TEXT_SIZE * 0.5} rotation={rotation + upright}>
          {/* Band: one rounded box behind every line, like a marker pen */}
          {textBand ? (
            <Group rotation={rotation + upright} opacity={textBandAlpha ?? DEFAULT_BAND_ALPHA} listening={false}>
              {layout.lines.map((w, i) =>
                w > 0 ? (
                  <Rect
                    key={i}
                    x={(align === 'left' ? -blockWidth / 2 : align === 'right' ? blockWidth / 2 - w : -w / 2) - bandPad}
                    y={-layout.height / 2 + i * layout.step + layout.step / 2 - TEXT_SIZE * 0.6}
                    width={w + 2 * bandPad}
                    height={TEXT_SIZE * 1.2}
                    cornerRadius={TEXT_SIZE * 0.15}
                    fill={textBand}
                  />
                ) : null,
              )}
            </Group>
          ) : null}
          {/* Glow: the letters twice, blurred in the glow color behind the text */}
          {textGlow
            ? [1.6, 0.7].map((blur) => (
                <MeterText
                  key={blur}
                  {...common}
                  fill={glowFill}
                  stroke={glowFill}
                  strokeWidth={0.12 * textGlow}
                  shadowColor={glowFill}
                  shadowBlur={blur * textGlow}
                  shadowOpacity={1}
                  opacity={0.35 + 0.5 * textGlow}
                  listening={false}
                />
              ))
            : null}
          <MeterText
            {...common}
            fill={displayColor(color, pitchColor)}
            {...(textOutline ? { stroke: textOutline, strokeWidth: 0.18, fillAfterStrokeEnabled: true, lineJoin: 'round' as const } : {})}
            shadowColor="#000000"
            shadowBlur={onWhite || textGlow || textBand ? 0 : 0.3}
            shadowOpacity={0.6}
          />
        </TypeReveal>
      )
    }
  }
}

/** Referee or assistant as a round badge with the short name; the assistant carries a flag. */
function OfficialSymbol({ color, label, symbol, flag }: { color: string; label: string; symbol?: Item['symbol']; flag: boolean }) {
  return (
    <>
      <Circle
        radius={OFFICIAL_RADIUS}
        // With white border (usual), fully colored, or only the colored outline
        {...(symbol === 'outline'
          ? { fill: 'rgba(0,0,0,0)', stroke: color, strokeWidth: 0.2 }
          : symbol === 'flat'
            ? { fill: color }
            : { fill: color, stroke: '#ffffff', strokeWidth: 0.15 })}
      />
      <MeterText
        text={label}
        width={OFFICIAL_RADIUS * 2}
        height={OFFICIAL_RADIUS * 2}
        offsetX={OFFICIAL_RADIUS}
        offsetY={OFFICIAL_RADIUS}
        align="center"
        verticalAlign="middle"
        fontSize={0.8}
        fontStyle="bold"
        fill={symbol === 'outline' ? outlineTextColor(color) : contrastTextColor(color)}
        {...(symbol === 'outline' ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
      />
      {flag && <OfficialFlag x={OFFICIAL_RADIUS * 0.72} y={-OFFICIAL_RADIUS * 0.3} scale={2.2} />}
    </>
  )
}

/** Facing marker in front of a circle or cross player (rotation 0 = facing right). */
function FacingMarker({ color, rotation, distance }: { color: string; rotation: number; distance: number }) {
  return (
    <Group rotation={rotation}>
      <RegularPolygon
        x={distance}
        sides={3}
        radius={0.55}
        rotation={90}
        fill={color}
        stroke="#ffffff"
        strokeWidth={0.1}
      />
    </Group>
  )
}

function PlayerShapeView({ color, label, rotation, shape, facing = true, symbol, kit, rim }: Omit<ShapeProps, 'type'>) {
  const upright = -useContext(ViewRotationContext)
  // Filled with a white border (usual), filled without border, or only the colored outline.
  const outline = symbol === 'outline'
  const body = outline
    ? { fill: 'rgba(0,0,0,0)', stroke: color, strokeWidth: 0.24 }
    : { fill: color, stroke: symbol === 'flat' ? undefined : (rim ?? '#ffffff'), strokeWidth: symbol === 'flat' ? 0 : 0.15 }
  const textColor = outline ? outlineTextColor(color) : contrastTextColor(color)
  if (shape === 'triangle') {
    // The tip of the triangle shows the facing direction, so no extra marker.
    return (
      <Group>
        <RegularPolygon
          sides={3}
          radius={TRIANGLE_RADIUS}
          rotation={rotation + 90}
          {...body}
          lineJoin="round"
        />
        <Group rotation={upright}>
          <PlayerLabel label={label} color={textColor} box={PLAYER_RADIUS * 1.6} outlined={outline} />
        </Group>
      </Group>
    )
  }
  if (shape === 'cross') {
    const arms = [
      [-CROSS_HALF, -CROSS_HALF, CROSS_HALF, CROSS_HALF],
      [-CROSS_HALF, CROSS_HALF, CROSS_HALF, -CROSS_HALF],
    ]
    return (
      <Group>
        {facing && <FacingMarker color={color} rotation={rotation} distance={CROSS_HALF + 0.6} />}
        {symbol === undefined &&
          arms.map((points, i) => <Line key={`outline-${i}`} points={points} stroke={rim ?? '#ffffff'} strokeWidth={0.6} lineCap="round" />)}
        {arms.map((points, i) => (
          <Line key={`arm-${i}`} points={points} stroke={color} strokeWidth={outline ? 0.18 : 0.36} lineCap="round" />
        ))}
        {/* The number sits on the crossing point; a white outline keeps it readable on the arms. */}
        <Group rotation={upright}>
          <MeterText
            text={label}
            width={CROSS_HALF * 2}
            height={CROSS_HALF * 2}
            offsetX={CROSS_HALF}
            offsetY={CROSS_HALF}
            align="center"
            verticalAlign="middle"
            fontSize={0.95}
            fontStyle="bold"
            fill="#111827"
            stroke="#ffffff"
            strokeWidth={0.18}
            fillAfterStrokeEnabled
          />
        </Group>
      </Group>
    )
  }
  if (shape === 'shirt') {
    // Own jersey outline (sleeves, V collar); always upright so it reads like a line-up sheet,
    // and never with a direction arrow.
    // With shorts or socks chosen, the jersey moves up and a small kit is drawn below it.
    const withKit = Boolean(kit?.shorts || kit?.socks)
    return (
      <Group rotation={upright}>
        {withKit && <ShirtKit kit={kit ?? {}} color={color} outline={outline} flat={symbol === 'flat'} rim={rim} />}
        <Group scaleX={withKit ? KIT_SHIRT_SCALE : 1} scaleY={withKit ? KIT_SHIRT_SCALE : 1} y={withKit ? KIT_SHIRT_Y : 0}>
          <Line
            points={SHIRT_OUTLINE.map((v) => v * SHIRT_SIZE)}
            closed
            {...body}
            strokeWidth={outline ? 0.2 : body.strokeWidth * 0.87}
            lineJoin="round"
          />
          <Line
            points={SHIRT_COLLAR.map((v) => v * SHIRT_SIZE)}
            stroke={outline ? color : '#ffffff'}
            strokeWidth={0.1}
            lineJoin="round"
            lineCap="round"
          />
          <MeterText
            text={label}
            width={SHIRT_SIZE * 1.4}
            height={SHIRT_SIZE * 1.2}
            offsetX={SHIRT_SIZE * 0.7}
            offsetY={SHIRT_SIZE * 0.45}
            align="center"
            verticalAlign="middle"
            fontSize={0.95}
            fontStyle="bold"
            fill={textColor}
            {...(outline ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
          />
        </Group>
      </Group>
    )
  }
  return (
    <Group>
      {facing && <FacingMarker color={color} rotation={rotation} distance={PLAYER_RADIUS + 0.3} />}
      <Circle radius={outline ? PLAYER_RADIUS - 0.06 : PLAYER_RADIUS} {...body} />
      {/* Two colors: the right half (as seen on screen) in the second color, border on top */}
      {kit?.half && !outline && (
        <Group rotation={upright} listening={false}>
          <Wedge radius={PLAYER_RADIUS} angle={180} rotation={-90} fill={kit.half} />
          <Line points={[0, -PLAYER_RADIUS, 0, PLAYER_RADIUS]} stroke="rgba(15,23,42,0.25)" strokeWidth={0.04} />
          {body.stroke && <Circle radius={PLAYER_RADIUS} stroke={body.stroke} strokeWidth={body.strokeWidth} />}
        </Group>
      )}
      <Group rotation={upright}>
        <PlayerLabel label={label} color={kit?.half && !outline ? '#ffffff' : textColor} box={PLAYER_RADIUS * 2} outlined={outline || Boolean(kit?.half)} />
      </Group>
    </Group>
  )
}

/**
 * Position icon (shape 'badge'): disc in the team color with a ring (white unless `rim`), a gloss
 * at the top left and a soft shadow, the position code in bold narrow letters in the middle.
 * Highlighted players get a thicker ring. Always upright, never with a direction arrow.
 */
function PositionBadge({ color, code, symbol, rim, textColor, strong }: { color: string; code: string; symbol?: Item['symbol']; rim?: string; textColor?: string; strong: boolean }) {
  const upright = -useContext(ViewRotationContext)
  const lean = useContext(LabelLeanContext)
  const r = PLAYER_RADIUS * 1.05
  const outline = symbol === 'outline'
  const ring = symbol === 'flat' ? 0 : strong ? 0.3 : 0.16
  const letters = textColor ?? (outline ? outlineTextColor(color) : contrastTextColor(color))
  const font = badgeFontSize(code)
  return (
    <Group rotation={upright} listening={false}>
      {/* Soft shadow, a little below and to the right */}
      <Circle
        x={0.12}
        y={0.18}
        radius={r * 1.18}
        fillRadialGradientStartPoint={{ x: 0, y: 0 }}
        fillRadialGradientEndPoint={{ x: 0, y: 0 }}
        fillRadialGradientStartRadius={r * 0.7}
        fillRadialGradientEndRadius={r * 1.18}
        fillRadialGradientColorStops={[0, 'rgba(0,0,0,0.42)', 1, 'rgba(0,0,0,0)']}
      />
      {outline ? (
        <Circle radius={r - 0.12} stroke={color} strokeWidth={0.24} />
      ) : (
        <>
          {ring > 0 && <Circle radius={r} fill={rim ?? '#ffffff'} />}
          <Circle radius={r - ring} fill={color} />
          {/* Gloss at the top left */}
          <Ellipse
            x={-r * 0.28}
            y={-r * 0.4}
            radiusX={r * 0.56}
            radiusY={r * 0.32}
            rotation={-28}
            fillLinearGradientStartPoint={{ x: 0, y: -r * 0.32 }}
            fillLinearGradientEndPoint={{ x: 0, y: r * 0.32 }}
            fillLinearGradientColorStops={[0, 'rgba(255,255,255,0.55)', 1, 'rgba(255,255,255,0)']}
          />
        </>
      )}
      <Group scaleY={lean}>
        <MeterText
          text={code}
          width={r * 2}
          height={r * 2}
          offsetX={r}
          offsetY={r}
          align="center"
          verticalAlign="middle"
          fontSize={font}
          fontStyle="bold"
          fontFamily={fontStack('narrow')}
          fill={letters}
          wrap="none"
          {...(outline ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
        />
      </Group>
    </Group>
  )
}

/** Shorts and socks below a jersey player; a part without a color takes the usual look. */
function ShirtKit({ kit, color, outline, flat, rim }: { kit: Kit; color: string; outline: boolean; flat: boolean; rim?: string }) {
  const shorts = kit.shorts ?? DEFAULT_SHORTS
  const socks = kit.socks ?? color
  const edge = outline ? undefined : flat ? undefined : (rim ?? '#ffffff')
  const part = (fill: string) =>
    outline ? { fill: 'rgba(0,0,0,0)', stroke: fill, strokeWidth: 0.12 } : { fill, stroke: edge, strokeWidth: edge ? 0.08 : 0 }
  return (
    <>
      <Line points={KIT_SHORTS} closed lineJoin="round" {...part(shorts)} />
      {[-1, 1].map((side) => (
        <Rect key={side} x={side * 0.3 - 0.12} y={0.9} width={0.24} height={0.32} cornerRadius={0.05} {...part(socks)} />
      ))}
    </>
  )
}

/** Number or letter on a player; on an outline-only symbol it gets a dark edge so it stays readable on any pitch. */
function PlayerLabel({ label, color, box, outlined = false }: { label: string; color: string; box: number; outlined?: boolean }) {
  const lean = useContext(LabelLeanContext)
  return (
    <Group scaleY={lean} listening={false}>
    <MeterText
      text={label}
      width={box}
      height={box}
      offsetX={box / 2}
      offsetY={box / 2}
      align="center"
      verticalAlign="middle"
      fontSize={1.05}
      fontStyle="bold"
      fill={color}
      {...(outlined ? { stroke: 'rgba(15,23,42,0.75)', strokeWidth: 0.1, fillAfterStrokeEnabled: true } : {})}
    />
    </Group>
  )
}

/** Highlight behind a player: ring (usual), double ring, dashed ring, filled disc or soft halo, optionally with a soft shadow that gets lighter outwards. */
function HighlightRing({ strength, color = GLOW_COLOR, look }: { strength: number; color?: string; look?: { style?: GlowStyle; size?: number; shade?: number } }) {
  const style = look?.style ?? 'ring'
  const k = look?.size ?? 1
  const shade = look?.shade ?? 0
  return (
    <Group listening={false} scaleX={k} scaleY={k}>
      {shade > 0 && (
        // Dark in the middle, fading to nothing at the edge.
        <Circle
          radius={3.4}
          fillRadialGradientStartPoint={{ x: 0, y: 0 }}
          fillRadialGradientEndPoint={{ x: 0, y: 0 }}
          fillRadialGradientStartRadius={0.8}
          fillRadialGradientEndRadius={3.4}
          fillRadialGradientColorStops={[0, `rgba(0,0,0,${(0.75 * shade * Math.min(1, strength)).toFixed(3)})`, 0.55, `rgba(0,0,0,${(0.3 * shade * Math.min(1, strength)).toFixed(3)})`, 1, 'rgba(0,0,0,0)']}
        />
      )}
      {style === 'disc' ? (
        <>
          <Circle radius={1.6} fill={color} opacity={0.45 * strength} />
          <Circle radius={1.6} stroke={color} strokeWidth={0.15} opacity={strength} />
        </>
      ) : style === 'halo' ? (
        <>
          <Circle radius={3} fill={color} opacity={0.08 * strength} />
          <Circle radius={2.5} fill={color} opacity={0.14 * strength} />
          <Circle radius={2} fill={color} opacity={0.22 * strength} />
          <Circle radius={1.5} fill={color} opacity={0.35 * strength} />
        </>
      ) : (
        <>
          <Circle radius={2.3} fill={color} opacity={0.12 * strength} />
          <Circle radius={1.95} fill={color} opacity={0.22 * strength} />
          <Circle radius={1.6} fill={color} opacity={0.35 * strength} />
          <Circle radius={1.45} stroke={color} strokeWidth={0.2} opacity={strength} dash={style === 'dashed' ? [0.5, 0.35] : undefined} />
          {style === 'double' && <Circle radius={1.85} stroke={color} strokeWidth={0.12} opacity={strength * 0.8} />}
        </>
      )}
    </Group>
  )
}

/** Name tag below a player, for line-ups. Not rotated, so it always reads straight. */
function NameTag({ name, top = 1.55 }: { name: string; top?: number }) {
  const upright = -useContext(ViewRotationContext)
  // Leaning back in 3D: squeezed towards the feet, like lying on the grass in front of the player.
  const lean = useContext(LabelLeanContext)
  // Rough text width: average character is about half the font size wide.
  const width = Math.max(name.length <= 2 ? 1.4 : 2, name.length * NAME_FONT_SIZE * 0.55 + 0.8)
  const height = NAME_FONT_SIZE + 0.4
  return (
    <Group listening={false} rotation={upright} scaleY={lean}>
      <Rect
        x={-width / 2}
        y={top}
        width={width}
        height={height}
        cornerRadius={0.25}
        fill="#ffffff"
        opacity={0.92}
        stroke="rgba(15,23,42,0.35)"
        strokeWidth={0.05}
      />
      <MeterText
        text={name}
        x={-width / 2}
        y={top}
        width={width}
        height={height}
        align="center"
        verticalAlign="middle"
        fontSize={NAME_FONT_SIZE}
        fontStyle="bold"
        fill="#111827"
        wrap="none"
        ellipsis
      />
    </Group>
  )
}

/**
 * Colored box with wrapped text for instructions or coaching points, centered at (0, 0):
 * rectangle, rounded, oval or cloud, optionally with a speech tail or thought bubbles.
 */
function TextBox({ text, background, rotation, style, typed }: { text: string; background: string; rotation: number; style?: TextBoxStyle; typed?: number }) {
  const layout = useMemo(() => textBoxLayout(text, style), [text, style])
  if (layout.label) return <CoachingLabel layout={layout} background={background} rotation={rotation} style={style} typed={typed} />
  return <PlainTextBox layout={layout} text={text} background={background} rotation={rotation} style={style} typed={typed} />
}

function PlainTextBox({ layout, text, background, rotation, style, typed }: { layout: TextBoxLayout; text: string; background: string; rotation: number; style?: TextBoxStyle; typed?: number }) {
  const pitchColor = useContext(PitchColorContext)
  const { width, height, fontSize, padding, fontStyle, fontFamily, fontFactor: f, body, tail } = layout
  const round = body.shape === 'oval' || body.shape === 'cloud'
  const border = textBoxStroke(style, f)
  const stroke = border ? displayColor(border.color, pitchColor) : undefined
  const strokeWidth = border?.width ?? 0
  const { dash, lineCap } = dashStyle(style?.borderPattern ?? 'solid', strokeWidth)
  const outline = { stroke, strokeWidth, dash, lineCap, strokeEnabled: border !== null }
  const thought = style?.tailKind === 'thought'
  // Without fill the box stays grabbable: a transparent fill still counts for hits.
  const fill = style?.noFill ? 'transparent' : background
  const textColor = style?.textColor ?? (style?.noFill ? (isLightPitch(pitchColor) ? ON_WHITE_PITCH_COLOR : '#ffffff') : contrastTextColor(background))

  return (
    <Group rotation={rotation}>
      {tail && !thought && (
        <Line points={tail.points} closed={!style?.noFill} fill={fill} {...outline} lineJoin="round" />
      )}
      <Shape
        sceneFunc={(ctx, node) => {
          ctx.beginPath()
          traceTextBoxBody(ctx, body)
          ctx.closePath()
          ctx.fillStrokeShape(node)
        }}
        fill={fill}
        {...outline}
      />
      {/* Covers the border where the speech tail joins the box */}
      {tail && !thought && !style?.noFill && <Line points={tail.points} closed fill={background} />}
      {tail &&
        thought &&
        tail.bubbles.map((b, i) => <Circle key={i} x={b.x} y={b.y} radius={b.r} fill={fill} {...outline} />)}
      <TypeReveal
        progress={typed}
        step={fontSize * 0.5}
        rows={blockRows(-width / 2 + padding, -layout.textHeight / 2 + padding, width - 2 * padding, layout.textHeight - 2 * padding, Math.round((layout.textHeight - 2 * padding) / (fontSize * 1.25)))}
      >
        <MeterText
          text={text}
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          verticalAlign="middle"
          padding={padding}
          fontSize={fontSize}
          fontStyle={fontStyle}
          fontFamily={fontFamily}
          lineHeight={1.25}
          wrap="word"
          align={round ? 'center' : 'left'}
          fill={textColor}
        />
      </TypeReveal>
    </Group>
  )
}

/**
 * Coaching label (phase AB3): box with a colored bar on the left, a headline in capitals and a
 * smaller subline; the tail becomes a thin pointer with a ring at its tip (e.g. at a player).
 */
function CoachingLabel({ layout, background, rotation, style, typed }: { layout: TextBoxLayout; background: string; rotation: number; style?: TextBoxStyle; typed?: number }) {
  const pitchColor = useContext(PitchColorContext)
  const { width, height, padding, fontFamily, fontFactor: f, body, tail } = layout
  const label = layout.label!
  const border = textBoxStroke(style, f)
  const stroke = border ? displayColor(border.color, pitchColor) : undefined
  const strokeWidth = border?.width ?? 0
  const { dash, lineCap } = dashStyle(style?.borderPattern ?? 'solid', strokeWidth)
  const fill = style?.noFill ? 'transparent' : background
  const accent = displayColor(style?.border ?? LABEL_ACCENT, pitchColor)
  const textColor = style?.textColor ?? (style?.noFill ? (isLightPitch(pitchColor) ? ON_WHITE_PITCH_COLOR : '#ffffff') : contrastTextColor(background))
  const left = -width / 2
  const top = -height / 2
  // The pointer starts in the middle of the tail's base, inside the box.
  const base = tail ? { x: (tail.points[0] + tail.points[4]) / 2, y: (tail.points[1] + tail.points[5]) / 2 } : null
  return (
    <Group rotation={rotation}>
      {tail && base && (
        <>
          <Line points={[base.x, base.y, tail.tip.x, tail.tip.y]} stroke="rgba(15,23,42,0.55)" strokeWidth={0.26 * f} lineCap="round" />
          <Line points={[base.x, base.y, tail.tip.x, tail.tip.y]} stroke={accent} strokeWidth={0.14 * f} lineCap="round" />
          <Circle x={tail.tip.x} y={tail.tip.y} radius={0.42 * f} stroke={accent} strokeWidth={0.14 * f} />
          <Circle x={tail.tip.x} y={tail.tip.y} radius={0.16 * f} fill={accent} />
        </>
      )}
      <Shape
        sceneFunc={(ctx, node) => {
          ctx.beginPath()
          traceTextBoxBody(ctx, body)
          ctx.closePath()
          ctx.fillStrokeShape(node)
        }}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        dash={dash}
        lineCap={lineCap}
        strokeEnabled={border !== null}
        shadowColor="#000000"
        shadowOpacity={style?.noFill ? 0 : 0.35}
        shadowBlur={0.6}
        shadowOffsetY={0.15}
      />
      {/* Colored bar along the left edge, inside the rounded corners */}
      <Shape
        sceneFunc={(ctx, node) => {
          ctx.save()
          ctx.beginPath()
          traceTextBoxBody(ctx, body)
          ctx.closePath()
          ctx.clip()
          ctx.beginPath()
          ctx.rect(left, top, label.bar, height)
          ctx.fillShape(node)
          ctx.restore()
        }}
        fill={accent}
        listening={false}
      />
      <TypeReveal progress={typed} step={label.head.fontSize * 0.5} rows={labelRows(left + label.bar, top, width - label.bar, padding, label)}>
        <MeterText
          text={label.head.text}
          x={left + label.bar}
          y={top + label.head.y}
          width={width - label.bar}
          height={label.head.height}
          padding={padding}
          fontSize={label.head.fontSize}
          fontStyle={label.head.fontStyle}
          fontFamily={fontFamily}
          lineHeight={1.25}
          wrap="word"
          fill={textColor}
        />
        {label.sub && (
          <MeterText
            text={label.sub.text}
            x={left + label.bar}
            y={top + label.sub.y}
            width={width - label.bar}
            height={label.sub.height}
            padding={padding}
            fontSize={label.sub.fontSize}
            fontStyle={label.sub.fontStyle}
            fontFamily={fontFamily}
            lineHeight={1.25}
            wrap="word"
            fill={textColor}
            opacity={0.8}
          />
        )}
      </TypeReveal>
    </Group>
  )
}


/** Rows of the headline and subline of a coaching label, for typing them in. */
function labelRows(x: number, top: number, width: number, padding: number, label: NonNullable<TextBoxLayout['label']>) {
  const part = (p: { y: number; height: number; fontSize: number }) => {
    const h = p.height - 2 * padding
    return blockRows(x + padding, top + p.y + padding, width - 2 * padding, h, Math.round(h / (p.fontSize * 1.25)))
  }
  return [...part(label.head), ...(label.sub ? part(label.sub) : [])]
}

/** Coordination grid on the ground: count × count squares with marker discs at the corners. */
function AgilityGrid({ color, count, rotation }: { color: string; count: number; rotation: number }) {
  const half = (count * AGILITY_SQUARE) / 2
  const positions = Array.from({ length: count + 1 }, (_, i) => -half + i * AGILITY_SQUARE)
  return (
    <Group rotation={rotation}>
      <Rect x={-half} y={-half} width={half * 2} height={half * 2} fill="rgba(255,255,255,0.06)" />
      {positions.map((p, i) => (
        <Line key={`v${i}`} points={[p, -half, p, half]} stroke={color} strokeWidth={0.07} />
      ))}
      {positions.map((p, i) => (
        <Line key={`h${i}`} points={[-half, p, half, p]} stroke={color} strokeWidth={0.07} />
      ))}
      {positions.flatMap((x, i) =>
        positions.map((y, j) => (
          <Circle key={`${i}-${j}`} x={x} y={y} radius={0.13} fill={color} stroke="#111827" strokeWidth={0.03} />
        )),
      )}
    </Group>
  )
}
