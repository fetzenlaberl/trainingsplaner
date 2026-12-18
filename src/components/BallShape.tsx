import { Shape } from 'react-konva'
import type { Context } from 'konva/lib/Context'
import { BALL_GEOMETRY } from '../items/ballGeometry'
import { ballLookOf, drawBallLook } from '../items/ballLooks'
import { TRAINING_BALL } from '../items/palette'

/** Colors of the training ball's panels */
const TRAINING_PANELS = ['#2563eb', '#facc15', '#dc2626']

function path(ctx: Context, points: number[], r: number, closed: boolean): void {
  ctx.moveTo(points[0] * r, points[1] * r)
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i] * r, points[i + 1] * r)
  if (closed) ctx.closePath()
}

/** Dark panel color that suits the ball color. */
function panelColor(color: string): string {
  return color.toLowerCase() === '#ffffff' ? '#111827' : '#1e1b4b'
}

/**
 * Football drawn as a sphere (phase "schönere Bälle"): real pentagon and hexagon pattern,
 * shading to the rim, a soft highlight and a thin outline. Drawn as vectors, so it stays
 * sharp at every zoom and in the export.
 */
export function BallShape({ color, radius }: { color: string; radius: number }) {
  const training = color === TRAINING_BALL
  const base = training ? '#ffffff' : color
  const look = ballLookOf(color)
  return (
    <Shape
      sceneFunc={(ctx, node) => {
        const r = radius
        const c = ctx._context
        if (look) {
          drawBallLook(c, look, r, () => node.getLayer()?.batchDraw())
        } else {
        c.save()
        // Base and clip to the ball
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.fillStyle = base
        c.fill()
        c.clip()
        // Seams between the hexagons
        c.lineWidth = r * 0.035
        c.lineJoin = 'round'
        c.lineCap = 'round'
        c.strokeStyle = 'rgba(15,23,42,0.35)'
        for (const seam of BALL_GEOMETRY.seams) {
          c.beginPath()
          path(ctx, seam, r, false)
          c.stroke()
        }
        // Pentagons
        BALL_GEOMETRY.pentagons.forEach((panel, i) => {
          c.beginPath()
          path(ctx, panel.points, r, true)
          c.fillStyle = training ? TRAINING_PANELS[i % TRAINING_PANELS.length] : panelColor(color)
          c.fill()
        })
        // Shading: lit from the top left, darker towards the rim
        const shade = c.createRadialGradient(-0.35 * r, -0.4 * r, 0.1 * r, 0, 0, r * 1.05)
        shade.addColorStop(0, 'rgba(255,255,255,0.18)')
        shade.addColorStop(0.55, 'rgba(0,0,0,0)')
        shade.addColorStop(0.85, 'rgba(15,23,42,0.22)')
        shade.addColorStop(1, 'rgba(15,23,42,0.5)')
        c.fillStyle = shade
        c.fillRect(-r, -r, 2 * r, 2 * r)
        // Soft highlight
        const shine = c.createRadialGradient(-0.38 * r, -0.42 * r, 0, -0.38 * r, -0.42 * r, 0.42 * r)
        shine.addColorStop(0, 'rgba(255,255,255,0.75)')
        shine.addColorStop(1, 'rgba(255,255,255,0)')
        c.fillStyle = shine
        c.fillRect(-r, -r, 2 * r, 2 * r)
        c.restore()
        }
        // Thin outline, and the hit area for selecting
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.closePath()
        ctx.strokeShape(node)
      }}
      hitFunc={(ctx, node) => {
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.closePath()
        ctx.fillStrokeShape(node)
      }}
      stroke="#0f172a"
      strokeWidth={radius * 0.06}
    />
  )
}
