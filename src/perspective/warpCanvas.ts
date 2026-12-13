import { groundView, sharedGroundRenderer, type GroundEffects } from './glWarp'
import { affineFromTriangles, cameraDistance, fitProjected, projectPoint, warpedSize, type Point2 } from './perspective'

/** Grid cells per side; more cells = more exact perspective, fewer = faster. */
const GRID = 20
/** Triangles are drawn this much larger to hide hairline seams between them. */
const SEAM_OVERLAP = 0.6

function expand(points: [Point2, Point2, Point2], amount: number): Point2[] {
  const cx = (points[0].x + points[1].x + points[2].x) / 3
  const cy = (points[0].y + points[1].y + points[2].y) / 3
  return points.map((p) => {
    const dx = p.x - cx
    const dy = p.y - cy
    const len = Math.hypot(dx, dy) || 1
    return { x: p.x + (dx / len) * amount, y: p.y + (dy / len) * amount }
  })
}

/**
 * Draws \`source\` tilted in perspective, fitted into the output area (outWidth × outHeight).
 * Uses WebGL 2 when available (see glWarp.ts). Otherwise: a canvas can only draw affine (parallel-preserving) images, so the image is split into
 * small triangles that are each drawn with their own affine transform.
 */
export function drawWarped(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource & { width: number; height: number },
  tiltDeg: number,
  outWidth: number,
  outHeight: number,
  turnDeg = 0,
  dist = cameraDistance(source.width, source.height),
  effects?: GroundEffects,
): void {
  const w = source.width
  const h = source.height
  // Graphics card first: perspective-correct and smoothed towards the back.
  const gl = sharedGroundRenderer()
  if (gl && gl.draw(source as TexImageSource & { width: number; height: number }, groundView(w, h, tiltDeg, outWidth, outHeight, turnDeg, dist), null, effects)) {
    ctx.drawImage(gl.canvas, 0, 0, outWidth, outHeight)
    return
  }
  const fit = fitProjected(w, h, tiltDeg, outWidth, outHeight, turnDeg, dist)
  const toOutput = (x: number, y: number): Point2 => {
    const p = projectPoint(x, y, w, h, tiltDeg, turnDeg, dist)
    return { x: outWidth / 2 + fit.offsetX + p.x * fit.scale, y: outHeight / 2 + fit.offsetY + p.y * fit.scale }
  }

  const src: Point2[][] = []
  const dst: Point2[][] = []
  for (let row = 0; row <= GRID; row++) {
    src.push([])
    dst.push([])
    for (let col = 0; col <= GRID; col++) {
      const x = (col / GRID) * w
      const y = (row / GRID) * h
      src[row].push({ x, y })
      dst[row].push(toOutput(x, y))
    }
  }

  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const triangles: [number, number][][] = [
        [
          [row, col],
          [row, col + 1],
          [row + 1, col],
        ],
        [
          [row, col + 1],
          [row + 1, col + 1],
          [row + 1, col],
        ],
      ]
      for (const tri of triangles) {
        const s = tri.map(([r, c]) => src[r][c]) as [Point2, Point2, Point2]
        const d = tri.map(([r, c]) => dst[r][c]) as [Point2, Point2, Point2]
        const clip = expand(d, SEAM_OVERLAP)
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(clip[0].x, clip[0].y)
        ctx.lineTo(clip[1].x, clip[1].y)
        ctx.lineTo(clip[2].x, clip[2].y)
        ctx.closePath()
        ctx.clip()
        const [a, b, c, dd, e, f] = affineFromTriangles(s, d)
        ctx.setTransform(a, b, c, dd, e, f)
        ctx.drawImage(source, 0, 0)
        ctx.restore()
      }
    }
  }
}

/** Returns a new canvas with the image in perspective; background null = transparent. */
export function warpCanvas(
  source: HTMLCanvasElement,
  tiltDeg: number,
  background: string | null,
  turnDeg = 0,
  dist = cameraDistance(source.width, source.height),
  effects?: GroundEffects,
): HTMLCanvasElement {
  const { width, height } = warpedSize(source.width, source.height, tiltDeg, turnDeg, dist)
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')
  if (!ctx) return source
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
  }
  drawWarped(ctx, source, tiltDeg, width, height, turnDeg, dist, effects)
  return out
}
