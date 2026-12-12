import { Ellipse, Group } from 'react-konva'
import { viewRotation, type Orientation } from '../field/orientation'
import type { PitchColor } from '../field/pitchStyle'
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
  items: (Item & { opacity?: number; glow?: number; lift?: number })[]
  project: FieldProjector
  pitchColor: PitchColor
  /** Orientation of the flat field, which the freely dragged tails of speech bubbles refer to */
  orientation: Orientation
  images?: Record<string, string>
}

/**
 * Standing items of the perspective view, drawn untilted in screen pixels at the projected
 * spot of each item, back to front so near items cover far ones.
 */
export function UprightItems({ items, project, pitchColor, orientation, images = NO_IMAGES }: UprightItemsProps) {
  const placed = items
    .filter((item) => isStanding(item))
    .map((item) => ({ item, at: project(item.x, item.y) }))
    .sort((a, b) => a.at.y - b.at.y)
  // Tails of bubbles must not cover these numbers.
  const labels = items.map((item) => labelCircle(project, item)).filter((c) => c !== null)
  return (
    <ImagesContext.Provider value={images}>
      <PitchColorContext.Provider value={pitchColor}>
        <ViewRotationContext.Provider value={0}>
          <Group listening={false}>
            {placed.map(({ item, at }) => (
              <Group key={item.id}>
              {item.lift ? (
                // Shadow on the ground below a ball in the air
                <Ellipse
                  x={at.x}
                  y={at.y}
                  radiusX={0.9 * at.scale * item.size}
                  radiusY={0.35 * at.scale * item.size}
                  fill="rgba(0,0,0,0.5)"
                  opacity={item.opacity ?? 1}
                />
              ) : null}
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
                  box={
                    item.box?.tailTip
                      ? { ...item.box, tailTip: projectedTailTip(project, item, item.box.tailTip, viewRotation(orientation), labels) }
                      : item.box
                  }
                  lean={item.lean}
                  view={item.view}
                  symbol={item.symbol}
                  kit={item.kit}
                  rim={item.rim}
                  glowColor={item.glowColor}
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
                />
              </Group>
              </LabelLeanContext.Provider>
              </Group>
            ))}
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
