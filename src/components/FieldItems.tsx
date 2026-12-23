import { usePictureExtent } from './PictureShapes'
import { textExtent } from '../items/textExtent'
import { dropOnTrash } from './trashDrop'
import { useContext, useRef } from 'react'
import { Circle, Ellipse, Group, Line, Rect, Shape } from 'react-konva'
import { isLyingDisc } from '../perspective/upright'
import { shadeColor } from '../items/colors'

/** Radius of the soft halo under a disc lying on the grass (meters at size 1) */
const DISC_HALO = 1.45
import type { Rect as ViewRect } from '../field/dimensions'
import { clampToRect } from '../field/layout'
import { canRotate, ITEM_EXTENT } from '../items/palette'
import { inDepthOrder, realFigureOf } from '../realfigures/figureList'
import { ballsAtFoot } from '../realfigures/ballAtFoot'
import { RealFigureFrame } from './RealFigureShape'
import { ballLiftScale } from '../lines/ballHeight'
import { ViewRotationContext } from './viewRotationContext'
import type { Item } from '../model/types'
import { useDrillStore, type DrillContent } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'
import { endGuideSnap, snapDrag } from './guideSnap'
import { beginGroupDrag, endGroupDrag, selectOnClick, selectOnPointerDown, updateGroupDrag } from './groupDrag'
import { ItemShape } from './ItemShape'
import { TextBoxHandles } from './TextBoxHandles'
import { cancelLongPress, startLongPress } from './longPress'
import { startRightPress } from './rightPress'
import { setCursor } from './konvaUtils'
import { useFollowStore } from '../store/followStore'
import { useSelectionStyle } from '../settings/selectionLook'

/** Minimum grab radius in pixels so small items stay easy to touch. */
export const MIN_HIT_RADIUS_PX = 18
/** Rotation snaps to multiples of this angle when close to it. */
const ROTATION_SNAP = 15
const ROTATION_SNAP_TOLERANCE = 4

interface FieldItemsProps {
  /** Items to draw; opacity is used while fading in or out during the animation */
  items: (Item & { opacity?: number; glow?: number; lift?: number; typed?: number })[]
  viewport: ViewRect
  /** Pixels per meter */
  scale: number
  /** When false (e.g. while a line tool is active), items cannot be selected or dragged. */
  interactive: boolean
}

/** In the flat view a ball in the air is drawn above its shadow (half its height, towards the top of the screen). */
function liftedBall(lift: number, upright: number): { x: number; y: number } {
  if (lift <= 0) return { x: 0, y: 0 }
  const rad = (upright * Math.PI) / 180
  return { x: Math.sin(rad) * lift * 0.5, y: -Math.cos(rad) * lift * 0.5 }
}

function snapAngle(degrees: number): number {
  const snapped = Math.round(degrees / ROTATION_SNAP) * ROTATION_SNAP
  return Math.abs(snapped - degrees) <= ROTATION_SNAP_TOLERANCE ? snapped : degrees
}

/** All placed items; they can be selected, dragged and rotated. */
export function FieldItems({ items, viewport, scale, interactive }: FieldItemsProps) {
  const selection = useSelectionStyle()
  const upright = -useContext(ViewRotationContext)
  const showLocked = useToolStore((s) => s.showLocked)
  const selectedId = useDrillStore((s) => s.selectedId)
  const selectedIds = useDrillStore((s) => s.selectedIds)
  const select = useDrillStore((s) => s.select)
  const moveItem = useDrillStore((s) => s.moveItem)
  const draggingId = useToolStore((s) => s.draggingId)
  const setDraggingId = useToolStore((s) => s.setDraggingId)

  // Shown at the foot of a realistic figure; dragging still works with the ball's own place.
  const atFoot = ballsAtFoot(items)

  const selectedItem = interactive ? items.find((i) => i.id === selectedId) : undefined

  return (
    <Group listening={interactive}>
      {inDepthOrder(items, -upright).map((item) => {
        const real = realFigureOf(item) !== undefined
        const selected = interactive && selectedIds.includes(item.id)
        const extent = ITEM_EXTENT[item.type] * item.size
        const openQuickMenu = (x: number, y: number) => {
          select(item.id)
          useToolStore.getState().setQuickMenu({ itemId: item.id, x, y })
        }
        return (
          <Group
            key={item.id}
            id={item.id}
            // Fixed elements let taps and drags go through to the pitch.
            listening={!item.locked || showLocked}
            x={item.x}
            y={item.y}
            // Fading in the animation; the own opacity only applies to the shape (not the selection ring).
            opacity={item.opacity ?? 1}
            draggable={interactive && !item.locked}
            onPointerDown={(e) => {
              selectOnPointerDown(e, item.id)
              if (e.evt.pointerType === 'touch') startLongPress(e.evt, openQuickMenu)
              else if (e.evt.button === 2) startRightPress(e.evt, openQuickMenu)
            }}
            onContextMenu={(e) => {
              e.evt.preventDefault()
              openQuickMenu(e.evt.clientX, e.evt.clientY)
            }}
            onClick={(e) => selectOnClick(e, item.id)}
            onTap={(e) => selectOnClick(e, item.id)}
            onDblClick={() => openTextEditor(item)}
            onDblTap={() => openTextEditor(item)}
            onMouseEnter={(e) => setCursor(e, 'grab')}
            onMouseLeave={(e) => setCursor(e, '')}
            onDragStart={(e) => {
              cancelLongPress()
              setCursor(e, 'grabbing')
              if (!useDrillStore.getState().selectedIds.includes(item.id)) select(item.id)
              setDraggingId(item.id)
              beginGroupDrag(e.target, item.id)
            }}
            onDragMove={(e) => {
              snapDrag(e.target, scale)
              updateGroupDrag(e.target)
            }}
            onDragEnd={(e) => {
              endGuideSnap()
              setDraggingId(null)
              setCursor(e, 'grab')
              if (dropOnTrash(e.target, item.id)) return
              if (endGroupDrag(e.target)) return
              const pos = clampToRect(viewport, e.target.x(), e.target.y())
              e.target.position(pos)
              // Alt while dragging: only this scene, even with "Mitziehen" on.
              moveItem(item.id, pos.x, pos.y, useFollowStore.getState().on && !e.evt.altKey)
            }}
          >
            <Group {...atFoot.get(item.id)}>
            {real ? (
              <RealFigureFrame item={item} scale={scale} minSize={2 * MIN_HIT_RADIUS_PX} selected={selected} selection={selection} />
            ) : item.type === 'text' ? (
              <TextFrame item={item} size={item.size} rotation={item.rotation + upright} scale={scale} selected={selected} selection={selection} />
            ) : item.type === 'image' || item.type === 'crest' ? (
              <PictureFrame item={item} type={item.type} rotation={item.rotation + upright} scale={scale} selected={selected} selection={selection} />
            ) : (
            <Circle
              radius={Math.max(extent / 2, MIN_HIT_RADIUS_PX / scale)}
              fill="transparent"
            />
            )}
            {selected && !real && item.type !== 'text' && item.type !== 'image' && item.type !== 'crest' && (
              <Circle
                radius={extent / 2 + (selection.dashed ? 0.3 : 0.45)}
                stroke={selection.color}
                strokeWidth={selection.dashed ? Math.max(0.12, 2 / scale) : Math.max(0.15, 2.5 / scale)}
                dash={selection.dashed ? [0.5, 0.35] : undefined}
                listening={false}
              />
            )}
            {isLyingDisc(item) && (
              // Disc on the grass: soft dark halo, so it sits in the turf like a marking
              <Shape
                listening={false}
                opacity={item.alpha ?? 1}
                sceneFunc={(ctx) => {
                  const r = DISC_HALO * item.size
                  const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r)
                  g.addColorStop(0, 'rgba(0,0,0,0.38)')
                  g.addColorStop(1, 'rgba(0,0,0,0)')
                  ctx.beginPath()
                  ctx.arc(0, 0, r, 0, Math.PI * 2)
                  ctx.setAttr('fillStyle', g)
                  ctx.fill()
                }}
              />
            )}
            {item.lift ? (
              // Shadow on the ground (the line) below a ball in the air
              <Ellipse radiusX={0.75 * item.size} radiusY={0.45 * item.size} fill="rgba(0,0,0,0.45)" listening={false} />
            ) : null}
            <Group
              {...liftedBall(item.lift ?? 0, upright)}
              scaleX={item.size * ballLiftScale(item.lift ?? 0)}
              scaleY={item.size * ballLiftScale(item.lift ?? 0)}
              opacity={item.alpha ?? 1}
            >
              <ItemShape
                type={item.type}
                color={item.color}
                label={item.label}
                rotation={item.rotation}
                shape={item.shape}
                facing={item.facing}
                pose={item.pose}
                real={item.real}
                box={item.box}
                lean={item.lean}
                view={item.view}
                symbol={item.symbol}
                kit={item.kit}
                position={item.position}
                badgeText={item.badgeText}
                rim={item.rim ?? (isLyingDisc(item) && item.symbol === undefined ? shadeColor(item.color, 0.55) : undefined)}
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
            </Group>
          </Group>
        )
      })}
      {selectedItem &&
        !selectedItem.locked &&
        draggingId !== selectedItem.id &&
        canRotate(selectedItem) && (
          <RotationHandle item={selectedItem} scale={scale} />
        )}
      {selectedItem && !selectedItem.locked && draggingId !== selectedItem.id && selectedItem.type === 'textbox' && (
        <TextBoxHandles item={selectedItem} scale={scale} />
      )}
    </Group>
  )
}

/** A handle in the item's facing direction; dragging it around the item rotates it. */
function RotationHandle({ item, scale }: { item: Item; scale: number }) {
  const selection = useSelectionStyle()
  const setItemRotation = useDrillStore((s) => s.setItemRotation)
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)

  const reach = item.type === 'text' ? textExtent(item.label, item).width : ITEM_EXTENT[item.type]
  const distance = (reach * item.size) / 2 + Math.max(0.8, 16 / scale)
  const radius = Math.max(0.35, 8 / scale)
  const rad = (item.rotation * Math.PI) / 180
  const hx = item.x + Math.cos(rad) * distance
  const hy = item.y + Math.sin(rad) * distance
  const strokeWidth = Math.max(0.08, 1.5 / scale)

  return (
    <Group>
      <Line
        points={[item.x, item.y, hx, hy]}
        stroke={selection.color}
        strokeWidth={strokeWidth}
        listening={false}
      />
      <Circle
        x={hx}
        y={hy}
        radius={radius}
        fill="#ffffff"
        stroke={selection.color}
        strokeWidth={strokeWidth * 1.5}
        hitStrokeWidth={radius * 2}
        draggable
        onMouseEnter={(e) => setCursor(e, 'alias')}
        onMouseLeave={(e) => setCursor(e, '')}
        onDragStart={() => {
          beforeRef.current = snapshot()
        }}
        onDragMove={(e) => {
          const free = (Math.atan2(e.target.y() - item.y, e.target.x() - item.x) * 180) / Math.PI
          // Realistic figures have eight sides.
          const angle = realFigureOf(item) ? Math.round(free / 45) * 45 : snapAngle(free)
          const a = (angle * Math.PI) / 180
          e.target.position({ x: item.x + Math.cos(a) * distance, y: item.y + Math.sin(a) * distance })
          setItemRotation(item.id, angle)
        }}
        onDragEnd={() => {
          if (beforeRef.current) pushHistory(beforeRef.current)
          beforeRef.current = null
        }}
      />
    </Group>
  )
}

/** Double click or double tap on a text or crest opens its input window. */
function openTextEditor(item: { id: string; type: string }) {
  if (item.type !== 'text' && item.type !== 'textbox' && item.type !== 'crest') return
  useToolStore.getState().setEditingContentId(item.id)
}

/** Grip and selection frame of a text: a box around its letters (also for big headlines). */
function TextFrame({
  item,
  size,
  rotation,
  scale,
  selected,
  selection,
}: {
  item: Item
  size: number
  rotation: number
  scale: number
  selected: boolean
  selection: { color: string; dashed: boolean }
}) {
  const { width, height } = textExtent(item.label, item)
  return <BoxFrame width={width * size} height={height * size} rotation={rotation} scale={scale} selected={selected} selection={selection} />
}

/** Grip and selection frame of a picture or crest: a box around the picture (also when it covers the pitch). */
function PictureFrame({
  item,
  type,
  rotation,
  scale,
  selected,
  selection,
}: {
  item: Item
  type: 'image' | 'crest'
  rotation: number
  scale: number
  selected: boolean
  selection: { color: string; dashed: boolean }
}) {
  const { width, height } = usePictureExtent(type, item.label)
  return <BoxFrame width={width * item.size} height={height * item.size} rotation={rotation} scale={scale} selected={selected} selection={selection} />
}

function BoxFrame({
  width,
  height,
  rotation,
  scale,
  selected,
  selection,
}: {
  width: number
  height: number
  rotation: number
  scale: number
  selected: boolean
  selection: { color: string; dashed: boolean }
}) {
  const w = Math.max(width, (2 * MIN_HIT_RADIUS_PX) / scale)
  const h = Math.max(height, (2 * MIN_HIT_RADIUS_PX) / scale)
  const pad = selection.dashed ? 0.3 : 0.45
  return (
    <Group rotation={rotation}>
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} fill="transparent" />
      {selected && (
        <Rect
          x={-w / 2 - pad}
          y={-h / 2 - pad}
          width={w + 2 * pad}
          height={h + 2 * pad}
          cornerRadius={0.4}
          stroke={selection.color}
          strokeWidth={selection.dashed ? Math.max(0.12, 2 / scale) : Math.max(0.15, 2.5 / scale)}
          dash={selection.dashed ? [0.5, 0.35] : undefined}
          listening={false}
        />
      )}
    </Group>
  )
}
