import { grayValue } from '../items/mono'

const MAX_SIDE = 2048
const cache = new WeakMap<HTMLImageElement, HTMLCanvasElement | HTMLImageElement>()

/** A grey copy of a picture (made once per picture); the picture itself if that is not possible. */
export function grayscaleImage(img: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
  const hit = cache.get(img)
  if (hit) return hit
  let result: HTMLCanvasElement | HTMLImageElement = img
  try {
    const w0 = img.naturalWidth || img.width
    const h0 = img.naturalHeight || img.height
    const shrink = Math.min(1, MAX_SIDE / Math.max(w0, h0, 1))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w0 * shrink))
    canvas.height = Math.max(1, Math.round(h0 * shrink))
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const px = data.data
      for (let i = 0; i < px.length; i += 4) {
        const v = grayValue(px[i], px[i + 1], px[i + 2])
        px[i] = v
        px[i + 1] = v
        px[i + 2] = v
      }
      ctx.putImageData(data, 0, 0)
      result = canvas
    }
  } catch {
    // e.g. a picture the browser does not let us read: keep the colors.
  }
  cache.set(img, result)
  return result
}
