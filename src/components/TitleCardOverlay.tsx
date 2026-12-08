import { useEffect, useRef, useState } from 'react'
import { cardLookOf, stampTitleCards, titleCardBoxes, withCardLook, type CardBox } from '../animation/titleCard'
import type { CardLook, TitleCard } from '../model/types'
import { useDrillStore, type DrillContent } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'

type Box = { left: number; top: number; width: number; height: number }

/**
 * The title card and info cards in the editor: drawn with the same code as in exported pictures
 * and videos, on a canvas over the picture area (left, top, width, height in container pixels).
 * With "Karten bearbeiten" each card gets a frame: drag to move, ↻ to turn, ⤡ to zoom,
 * two fingers on a card zoom and turn it at once.
 */
export function TitleCardOverlay({ card, title, subtitle, box, sceneNumber }: { card: TitleCard; title: string; subtitle: string; box: Box; sceneNumber: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const editing = useToolStore((s) => s.editCards)
  const [boxes, setBoxes] = useState<CardBox[]>([])
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.round(box.width * ratio))
    canvas.height = Math.max(1, Math.round(box.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    stampTitleCards(ctx, canvas.width, canvas.height, card, title, subtitle, sceneNumber)
    if (editing) {
      const found = titleCardBoxes(ctx, canvas.width, canvas.height, card, title, subtitle, sceneNumber)
      setBoxes(found.map((b) => ({ ...b, x: b.x / ratio, y: b.y / ratio, width: b.width / ratio, height: b.height / ratio })))
    }
  }, [card, title, subtitle, box.width, box.height, sceneNumber, editing])
  return (
    <>
      <canvas
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute"
        style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      />
      {editing && (
        <div className="pointer-events-none absolute" style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
          {boxes.map((b) => (
            <CardFrame key={b.key} cardBox={b} picture={box} />
          ))}
        </div>
      )}
    </>
  )
}

/** One card's frame with its handles. */
function CardFrame({ cardBox: b, picture }: { cardBox: CardBox; picture: Box }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ look: CardLook; points: Map<number, { x: number; y: number }> } | null>(null)

  // Live changes while dragging; one undo step from the first touch to the last release.
  const before = useRef<DrillContent | null>(null)
  const begin = () => {
    before.current ??= useDrillStore.getState().snapshot()
  }
  const finish = () => {
    if (before.current) useDrillStore.getState().pushHistory(before.current)
    before.current = null
  }
  const update = (change: Partial<CardLook>) => {
    const card = useDrillStore.getState().titleCard
    if (card) useDrillStore.getState().setTitleCard(withCardLook(card, b.key, change), true)
  }
  const startLook = (): CardLook => {
    const card = useDrillStore.getState().titleCard
    return (card && cardLookOf(card, b.key)) ?? {}
  }
  /** Middle of the card in screen pixels. */
  const middle = () => {
    const rect = frameRef.current?.parentElement?.getBoundingClientRect()
    return { x: (rect?.left ?? 0) + b.x + b.width / 2, y: (rect?.top ?? 0) + b.y + b.height / 2 }
  }

  function onDown(e: React.PointerEvent) {
    e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    begin()
    gesture.current = { look: startLook(), points: new Map(pointers.current) }
  }
  function onMove(e: React.PointerEvent) {
    const g = gesture.current
    if (!g || !pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const ids = [...g.points.keys()].filter((id) => pointers.current.has(id))
    if (ids.length >= 2) {
      // Two fingers: zoom by their distance, turn by their angle.
      const [a0, b0] = [g.points.get(ids[0])!, g.points.get(ids[1])!]
      const [a1, b1] = [pointers.current.get(ids[0])!, pointers.current.get(ids[1])!]
      const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1
      const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y)
      const turn = (Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x)) * (180 / Math.PI)
      update({ scale: (g.look.scale ?? 1) * (d1 / d0), rotation: (g.look.rotation ?? 0) + turn })
      return
    }
    const start = g.points.get(e.pointerId)
    if (!start) return
    update({
      x: (g.look.x ?? 0) + (e.clientX - start.x) / picture.width,
      y: (g.look.y ?? 0) + (e.clientY - start.y) / picture.height,
    })
  }
  function onUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    gesture.current = pointers.current.size > 0 ? { look: startLook(), points: new Map(pointers.current) } : null
    if (!gesture.current) finish()
  }

  /** ↻ and ⤡: turn or zoom around the middle of the card. */
  function handle(kind: 'turn' | 'zoom') {
    return (e: React.PointerEvent) => {
      e.stopPropagation()
      e.preventDefault()
      const target = e.currentTarget as HTMLElement
      target.setPointerCapture(e.pointerId)
      begin()
      const look = startLook()
      const c = middle()
      const angle0 = Math.atan2(e.clientY - c.y, e.clientX - c.x)
      const dist0 = Math.hypot(e.clientX - c.x, e.clientY - c.y) || 1
      const move = (ev: PointerEvent) => {
        if (kind === 'turn') update({ rotation: (look.rotation ?? 0) + (Math.atan2(ev.clientY - c.y, ev.clientX - c.x) - angle0) * (180 / Math.PI) })
        else update({ scale: (look.scale ?? 1) * (Math.hypot(ev.clientX - c.x, ev.clientY - c.y) / dist0) })
      }
      const up = () => {
        finish()
        target.removeEventListener('pointermove', move)
        target.removeEventListener('pointerup', up)
        target.removeEventListener('pointercancel', up)
      }
      target.addEventListener('pointermove', move)
      target.addEventListener('pointerup', up)
      target.addEventListener('pointercancel', up)
    }
  }

  const knob = 'pointer-events-auto absolute flex h-8 w-8 touch-none items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-sm text-white shadow'
  return (
    <div
      ref={frameRef}
      role="group"
      aria-label={b.key === 'title' ? 'Titelkarte verschieben' : 'Unterkarte verschieben'}
      title="Ziehen = verschieben · zwei Finger = zoomen und drehen"
      className="pointer-events-auto absolute cursor-move touch-none rounded border-2 border-dashed border-emerald-400"
      style={{ left: b.x, top: b.y, width: b.width, height: b.height, transform: `rotate(${b.rotation}deg)` }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <span className={knob} style={{ right: -16, top: -16 }} title="Drehen (Doppelklick = gerade)" onPointerDown={handle('turn')} onDoubleClick={() => {
          const card = useDrillStore.getState().titleCard
          if (card) useDrillStore.getState().setTitleCard(withCardLook(card, b.key, { rotation: undefined }))
        }}>
        ↻
      </span>
      <span className={knob} style={{ right: -16, bottom: -16 }} title="Größer oder kleiner ziehen" onPointerDown={handle('zoom')}>
        ⤡
      </span>
    </div>
  )
}
