import { isOnGrass } from '../perspective/upright'
import { ItemSpots } from './ItemSpots'
import type { ReactNode } from 'react'
import { ImagesContext } from './imagesContext'
import { Circle, Group, Line as KonvaLine } from 'react-konva'
import type { FieldType, Rect as ViewRect } from '../field/dimensions'
import { viewRect, viewRotation } from '../field/orientation'
import type { PitchStyle } from '../field/pitchStyle'
import type { Ghosts, Trail } from '../animation/ghosts'
import type { Item, Line, Zone } from '../model/types'
import { FieldItems } from './FieldItems'
import { FieldLines } from './FieldLines'
import { FieldZones } from './FieldZones'
import { Pitch } from './Pitch'
import { PitchColorContext } from './pitchColorContext'
import { ViewRotationContext } from './viewRotationContext'

const NO_IMAGES: Record<string, string> = {}

interface FieldViewProps {
  fieldType: FieldType
  pitch: PitchStyle
  items: (Item & { opacity?: number; glow?: number })[]
  /** Items whose spotlights are drawn (missing = `items`); in 3D also the standing ones */
  spots?: (Item & { opacity?: number })[]
  lines: Line[]
  zones: (Zone & { opacity?: number })[]
  viewport: ViewRect
  /** Pixels per meter */
  scale: number
  /** Pixel position of the visible area's top-left corner (after rotation in portrait) */
  offsetX: number
  offsetY: number
  /** False for the export: no selection, no dragging */
  interactive: boolean
  /** Extra content drawn on top, in meter units (e.g. drawing preview, handles) */
  children?: ReactNode
  /** Imported pictures of the drill (id → data URL) */
  images?: Record<string, string>
  /** Faded start positions and paths of earlier scenes, under the current ones (never interactive) */
  ghosts?: Ghosts
  /** Dashed trails from the previous scene's places (editor only, never interactive) */
  trails?: Trail[]
}

/** Pitch, lines and items, converted from meters to pixels. Used on screen and for export. */
export function FieldView({
  fieldType,
  pitch,
  items,
  spots,
  lines,
  zones,
  viewport,
  scale,
  offsetX,
  offsetY,
  interactive,
  children,
  images = NO_IMAGES,
  ghosts,
  trails,
}: FieldViewProps) {
  // In portrait the field is drawn rotated; positions are fitted in view coordinates.
  const vr = viewRect(viewport, pitch.orientation)
  const rotation = viewRotation(pitch.orientation)
  return (
    <Group
      x={offsetX - vr.x * scale}
      y={offsetY - vr.y * scale}
      rotation={rotation}
      scaleX={scale}
      scaleY={scale}
      clipX={viewport.x}
      clipY={viewport.y}
      clipWidth={viewport.width}
      clipHeight={viewport.height}
    >
      <ImagesContext.Provider value={images}>
      <PitchColorContext.Provider value={pitch.color}>
        <ViewRotationContext.Provider value={rotation}>
          <Pitch fieldType={fieldType} pitch={pitch} viewport={viewport} scale={scale} />
          {/* Texts painted on the grass lie under zones, lines and objects. */}
          <FieldItems items={items.filter(isOnGrass)} viewport={viewport} scale={scale} interactive={interactive} />
          <ItemSpots items={spots ?? items} />
          <FieldZones zones={zones} viewport={viewport} scale={scale} interactive={interactive} />
          {ghosts && (ghosts.items.length > 0 || ghosts.lines.length > 0) && (
            <Group listening={false}>
              <FieldLines lines={ghosts.lines} scale={scale} interactive={false} />
              <FieldItems items={ghosts.items} viewport={viewport} scale={scale} interactive={false} />
            </Group>
          )}
          {trails && trails.length > 0 && <Trails trails={trails} scale={scale} markers={!ghosts} />}
          <FieldLines lines={lines} scale={scale} interactive={interactive} />
          <FieldItems items={items.filter((i) => !isOnGrass(i))} viewport={viewport} scale={scale} interactive={interactive} />
          {children}
        </ViewRotationContext.Provider>
      </PitchColorContext.Provider>
      </ImagesContext.Provider>
    </Group>
  )
}

/** Faint circle at the previous place and a dashed line to the current one (tactics-board look). */
function Trails({ trails, scale, markers }: { trails: Trail[]; scale: number; markers: boolean }) {
  const width = Math.max(0.12, 1.4 / scale)
  return (
    <Group listening={false}>
      {trails.map((t) => (
        <Group key={t.id}>
          <KonvaLine
            points={[t.from.x, t.from.y, t.to.x, t.to.y]}
            stroke="#ffffff"
            opacity={0.4}
            strokeWidth={width}
            dash={[width * 2.5, width * 3]}
            lineCap="round"
          />
          {markers && (
            <Circle x={t.from.x} y={t.from.y} radius={t.radius} fill="#ffffff" opacity={0.16} stroke="#ffffff" strokeWidth={width * 0.8} />
          )}
        </Group>
      ))}
    </Group>
  )
}
