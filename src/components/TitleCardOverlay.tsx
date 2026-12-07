import { useEffect, useRef } from 'react'
import { stampTitleCard } from '../animation/titleCard'
import type { TitleCard } from '../model/types'

/**
 * The title card in the editor: drawn with the same code as in exported pictures and videos,
 * on a canvas over the picture area (left, top, width, height in container pixels).
 */
export function TitleCardOverlay({
  card,
  title,
  subtitle,
  box,
}: {
  card: TitleCard
  title: string
  subtitle: string
  box: { left: number; top: number; width: number; height: number }
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.round(box.width * ratio))
    canvas.height = Math.max(1, Math.round(box.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    stampTitleCard(ctx, canvas.width, canvas.height, card, title, subtitle)
  }, [card, title, subtitle, box.width, box.height])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    />
  )
}
