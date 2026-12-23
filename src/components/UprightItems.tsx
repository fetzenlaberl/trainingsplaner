import { ballsAtFoot } from '../realfigures/ballAtFoot'
import { Group, Rect, Shape } from 'react-konva'
import { viewRotation, type Orientation } from '../field/orientation'
import { PITCH_COLORS, type PitchColor } from '../field/pitchStyle'
import { hazeStops, liftShadow, SHADOW_ALPHA, shadowShape } from '../perspective/shadows'
import type { Item } from '../model/types'
import { isStanding, labelCircle, leanFactor, projectedRotation, projectedTailTip, type FieldProjector } from '../perspective/upright'
import { canTilt } from '../items/tilt'
import { LabelLeanContext } from './labelLeanContext'
import { ImagesContext } from './imagesContext'
import { ItemShape } from './ItemShape'
import { PitchColorContext } from './pitchColorContext'
import { ViewRotationContext } from './viewRotationContext'

const NO_IMAGES: Record<string, string> = {}
/** Signs (text, crest) keep their own rotation; everything else turns with the tilted field. */
const OWN_ROTATION = new Set(['text', 'textbox', 'crest'])
/** Goals drawn in perspective already show their view; standing, they do not tilt on screen. */
const NO_ROTATION = new Set(['goalFront', 'minigoalFront'])

interface UprightItemsProps {
  items: (Item & { opacity?: number; glow?: number; lift?: number; typed?: number })[]
  project: FieldProjector
  pitchColor: PitchColor
  /** Orientation of the flat field, which the freely dragged tails of speech bubbles refer to */
  orientation: Orientation
  images?: Record<string, string>
  /** Size of the field (meters): with depth designs, items at its back edge look a little paler */
  field?: { length: number; width: number }
}

/**
 * Standing items of the perspective view, drawn untilted in screen pixels at the projected
 * spot of each item, back to front so near items cover far ones.
 */
export function UprightItems({ items, project, pitchColor, orientation, images = NO_IMAGES, field }: UprightItemsProps) {
  const atFoot = ballsAtFoot(items)
  const placed = items
    .filter((item) => isStanding(item))
    .map((item) => ({ item, at: project(item.x + (atFoot.get(item.id)?.x ?? 0), item.y + (atFoot.get(item.id)?.y ?? 0)) }))
    .sort((a, b) => a.at.y - b.at.y)
  // Tails of bubbles must not cover these numbers.
  const labels = items.map((item) => labelCircle(project, item)).filter((c) => c !== null)
  // Screen height of the front and back edge of the field, for the haze over far items
  let haze: { near: number; far: number } | null = null
  if (field && PITCH_COLORS[pitchColor]?.depth) {
    const ys = [project(0, 0), project(field.length, 0), project(0, field.width), project(field.length, field.width)].map((p) => p.y)
    const near = Math.max(...ys)
    const far = Math.min(...ys)
    if (near - far > 1) haze = { near, far }
  }
  return (
    <ImagesContext.Provider value={images}>
      <PitchColorContext.Provider value={pitchColor}>
        <ViewRotationContext.Provider value={0}>
          <Group listening={false}>
            {/* Soft shadows on the ground, all under the standing items */}
            {placed.map(({ item, at }) => {
              const shape = shadowShape(item)
              if (!shape) return null
              // A ball in the air leaves its shadow on the ground, smaller and lighter.
              const lifted = liftShadow(item.lift ?? 0)
              const alpha = SHADOW_ALPHA * lifted.alpha
              const rx = shape.rx * lifted.size
              return (
                <Group key={`shadow-${item.id}`} x={at.x} y={at.y} scaleX={at.scale * item.size} scaleY={at.scale * item.size}>
                  <Shape
                    x={shape.cx}
                    y={shape.cy}
                    scaleY={shape.ry / shape.rx}
                    opacity={(item.opacity ?? 1) * (item.alpha ?? 1)}
                    sceneFunc={(ctx) => {
                      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
                      g.addColorStop(0, `rgba(0,0,0,${alpha})`)
                      g.addColorStop(0.6, `rgba(0,0,0,${alpha * 0.75})`)
                      g.addColorStop(1, 'rgba(0,0,0,0)')
                      ctx.beginPath()
                      ctx.arc(0, 0, rx, 0, Math.PI * 2)
                      ctx.setAttr('fillStyle', g)
                      ctx.fill()
                    }}
                  />
                </Group>
              )
            })}
            {placed.map(({ item, at }) => (
              <Group key={item.id}>
              <LabelLeanContext.Provider value={item.labelTilt ? leanFactor(project, item.x, item.y, item.labelTilt) : 1}>
              <Group
                // The real height in the same scale as the standing players.
                x={at.x}
                y={at.y - (item.lift ?? 0) * at.scale}
                scaleX={at.scale * item.size}
                // Leaning back ("⟋ Neigen") looks shorter, the more the camera looks down on it.
                scaleY={at.scale * item.size * (canTilt(item) ? leanFactor(project, item.x, item.y, item.tilt ?? 0) : 1)}
                opacity={(item.opacity ?? 1) * (item.alpha ?? 1)}
              >
                <ItemShape
                  type={item.type}
                  color={item.color}
                  label={item.label}
                  rotation={
                    NO_ROTATION.has(item.type)
                      ? 0
                      : OWN_ROTATION.has(item.type)
                        ? item.rotation
                        : projectedRotation(project, item.x, item.y, item.rotation)
                  }
                  shape={item.shape}
                  facing={item.facing}
                  pose={item.pose}
                  real={item.real}
                  box={
                    item.box?.tailTip
                      ? { ...item.box, tailTip: projectedTailTip(project, item, item.box.tailTip, viewRotation(orientation), labels) }
                      : item.box
                  }
                  lean={item.lean}
                  view={item.view}
                  symbol={item.symbol}
                  kit={item.kit}
                  position={item.position}
                  badgeText={item.badgeText}
                  rim={item.rim}
                  glowColor={item.glowColor}
                  glowStyle={item.glowStyle}
                  glowSize={item.glowSize}
                  glowShade={item.glowShade}
                  textGlow={item.textGlow}
                  textOutline={item.textOutline}
                  textThin={item.textThin}
                  textFamily={item.textFamily}
                  textItalic={item.textItalic}
                  textCaps={item.textCaps}
                  textSpacing={item.textSpacing}
                  textAlign={item.textAlign}
                  textLineHeight={item.textLineHeight}
                  textBand={item.textBand}
                  textBandAlpha={item.textBandAlpha}
                  mono={item.mono}
                  name={item.name}
                  glow={item.glow ?? (item.highlight ? 1 : 0)}
                  typed={item.typed}
                />
              </Group>
              </LabelLeanContext.Provider>
              </Group>
            ))}
            {haze && (
              // Far items look a little paler, like the ground behind them. Only tints what is
              // already drawn on this layer (the items and their shadows), not the field below.
              <Rect
                x={-1e5}
                y={-1e5}
                width={2e5}
                height={2e5}
                globalCompositeOperation="source-atop"
                fillLinearGradientStartPoint={{ x: 0, y: haze.near + 1e5 }}
                fillLinearGradientEndPoint={{ x: 0, y: haze.far + 1e5 }}
                fillLinearGradientColorStops={hazeStops()}
              />
            )}
          </Group>
        </ViewRotationContext.Provider>
      </PitchColorContext.Provider>
    </ImagesContext.Provider>
  )
}

/** Items lying on the ground (drawn in the tilted picture). */
export function groundItems<T extends Item>(items: T[]): T[] {
  return items.filter((item) => !isStanding(item))
}
