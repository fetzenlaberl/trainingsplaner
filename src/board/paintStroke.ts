import { paintArrow } from './arrows'
import { widthAt, type Stroke } from './board'

/** Draws one stroke onto a canvas context: the pen segment by segment (width follows the pressure), the marker in one go. */
export function paintStroke(c: CanvasRenderingContext2D, stroke: Pick<Stroke, 'tool' | 'color' | 'width' | 'points' | 'arrow'>): void {
  if (stroke.tool === 'arrow') {
    paintArrow(c, stroke)
    return
  }
  const p = stroke.points
  if (p.length < 3) return
  c.save()
  c.strokeStyle = stroke.color
  c.fillStyle = stroke.color
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (p.length === 3) {
    // A single tap is a dot.
    c.beginPath()
    c.arc(p[0], p[1], widthAt(stroke, p[2]) / 2, 0, Math.PI * 2)
    c.globalAlpha = stroke.tool === 'marker' ? 0.35 : 1
    c.fill()
    c.restore()
    return
  }
  if (stroke.tool === 'marker') {
    c.globalAlpha = 0.35
    c.lineWidth = stroke.width
    c.beginPath()
    c.moveTo(p[0], p[1])
    for (let i = 3; i < p.length; i += 3) c.lineTo(p[i], p[i + 1])
    c.stroke()
  } else {
    for (let i = 3; i < p.length; i += 3) {
      c.beginPath()
      c.lineWidth = widthAt(stroke, (p[i - 1] + p[i + 2]) / 2)
      c.moveTo(p[i - 3], p[i - 2])
      c.lineTo(p[i], p[i + 1])
      c.stroke()
    }
  }
  c.restore()
}
