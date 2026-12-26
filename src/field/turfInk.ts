// A picture on the own turf (turf editor): a logo mown into the grass or painted onto it, or a photo
// of real grass as its structure. The calculations work on plain RGBA pixels (tested); only the
// functions at the end need a canvas.

import type { Rect } from './dimensions'
import type { TurfPicture } from './ownTurf'

type Pixels = Uint8ClampedArray

/** Pixels of the same size as the turf picture: where it is mown the other way, or painted over. */
export type TurfInk = { mown: Float32Array } | { painted: Pixels }

const luminance = (p: Pixels, i: number) => (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255

/** Dark parts of a logo are mown against the usual direction (0 = as before … 1 = fully the other way). */
export function mownMask(pixels: Pixels, strength: number, invert: boolean): Float32Array {
  const mask = new Float32Array(pixels.length / 4)
  for (let i = 0, o = 0; i < mask.length; i++, o += 4) {
    if (pixels[o + 3] === 0) continue
    const light = luminance(pixels, o)
    mask[i] = (pixels[o + 3] / 255) * (invert ? light : 1 - light) * strength
  }
  return mask
}

/** The picture as paint. */
export function paintLayer(pixels: Pixels, strength: number): Pixels {
  const out = new Uint8ClampedArray(pixels)
  for (let o = 3; o < out.length; o += 4) out[o] *= strength
  return out
}

const GROUND = 1
const EDGE = 2

/** Lettering or a logo in a single color: the white inside its letters is ground as well. */
function hasOneColor(pixels: Pixels): boolean {
  const sum = [0, 0, 0]
  let count = 0
  const isInk = (o: number) => pixels[o + 3] > 200 && Math.min(pixels[o], pixels[o + 1], pixels[o + 2]) < 100
  for (let o = 0; o < pixels.length; o += 4) {
    if (!isInk(o)) continue
    count++
    for (let k = 0; k < 3; k++) sum[k] += pixels[o + k]
  }
  if (count === 0) return false
  let other = 0
  for (let o = 0; o < pixels.length; o += 4) if (isInk(o) && [0, 1, 2].some((k) => Math.abs(pixels[o + k] - sum[k] / count) > 80)) other++
  return other < count * 0.03
}

/**
 * Takes away the white around a logo: only what is connected with the border. White parts inside
 * stay, except in lettering of a single color. The two pixels next to it are a mix of logo and white; without the white no pale rim is left.
 */
export function withoutWhiteGround(pixels: Pixels, width: number, height: number): Pixels {
  const out = new Uint8ClampedArray(pixels)
  const darkest = (i: number) => Math.min(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2])
  const seen = new Uint8Array(width * height)
  const open: number[] = []
  const visit = (i: number) => {
    if (seen[i] !== 0 || (pixels[i * 4 + 3] > 0 && darkest(i) <= 232)) return
    seen[i] = GROUND
    open.push(i)
  }
  const neighbors = (i: number, each: (n: number) => void) => {
    const x = i % width
    if (x > 0) each(i - 1)
    if (x < width - 1) each(i + 1)
    if (i >= width) each(i - width)
    if (i < width * (height - 1)) each(i + width)
  }
  for (let x = 0; x < width; x++) {
    visit(x)
    visit((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    visit(y * width)
    visit(y * width + width - 1)
  }
  if (hasOneColor(pixels)) for (let i = 0; i < seen.length; i++) visit(i)
  for (let i = open.pop(); i !== undefined; i = open.pop()) {
    out[i * 4 + 3] = 0
    neighbors(i, visit)
  }
  for (let ring = 0; ring < 2; ring++) {
    const touched: number[] = []
    for (let i = 0; i < seen.length; i++) if (seen[i] === 0) {
      let beside = false
      neighbors(i, (n) => (beside ||= seen[n] !== 0))
      if (beside) touched.push(i)
    }
    for (const i of touched) {
      seen[i] = EDGE
      const cover = Math.min(1, (255 - darkest(i)) / 195)
      for (let o = i * 4; o < i * 4 + 3; o++) out[o] = cover > 0 ? (pixels[o] - 255 * (1 - cover)) / cover : 255
      out[i * 4 + 3] = pixels[i * 4 + 3] * cover
    }
  }
  return out
}

/** A logo on a white ground without transparency (typical JPG): the white is better left out. */
export function hasWhiteGround(pixels: Pixels, width: number, height: number): boolean {
  let border = 0
  let white = 0
  const look = (x: number, y: number) => {
    const o = (y * width + x) * 4
    border++
    if (pixels[o + 3] === 255 && Math.min(pixels[o], pixels[o + 1], pixels[o + 2]) > 235) white++
  }
  for (let x = 0; x < width; x++) {
    look(x, 0)
    look(x, height - 1)
  }
  for (let y = 1; y < height - 1; y++) {
    look(0, y)
    look(width - 1, y)
  }
  return white > border * 0.8
}

const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** Bands closer together than this would hardly be seen, and neither would a logo mown into them. */
const MIN_BAND_STEP = 0.09

/**
 * Colors for the light and dark bands from a photo: averages of its lighter and darker parts, without
 * extremes. An evenly green photo gives nearly the same color twice; then both move apart around it.
 */
export function photoColors(pixels: Pixels): { light: string; dark: string } | null {
  const seen: number[][] = []
  for (let o = 0; o < pixels.length; o += 4) if (pixels[o + 3] > 200) seen.push([luminance(pixels, o), pixels[o], pixels[o + 1], pixels[o + 2]])
  if (seen.length < 16) return null
  seen.sort((a, b) => a[0] - b[0])
  const average = (from: number, to: number) => {
    const part = seen.slice(Math.floor(seen.length * from), Math.ceil(seen.length * to))
    return [0, 1, 2, 3].map((k) => part.reduce((sum, p) => sum + p[k], 0) / part.length)
  }
  const [darkLight, ...dark] = average(0.15, 0.45)
  const [lightLight, ...light] = average(0.55, 0.85)
  const missing = MIN_BAND_STEP - (lightLight - darkLight)
  if (missing <= 0) return { dark: hex(dark), light: hex(light) }
  // Brighter or darker by a factor, so the shade of green stays the same.
  const shade = (color: number[], from: number, to: number) => hex(color.map((v) => Math.min(255, (v * Math.max(0, to)) / Math.max(0.01, from))))
  return { dark: shade(dark, darkLight, darkLight - missing / 2), light: shade(light, lightLight, lightLight + missing / 2) }
}

/**
 * Structure of a photo as a light and dark veil: only the fine differences stay, large shadows and
 * the color go, so it can lie over any turf. The result has an even strength for every photo.
 */
export function structureVeil(pixels: Pixels, n: number): Pixels {
  const light = new Float32Array(n * n)
  for (let i = 0; i < light.length; i++) light[i] = luminance(pixels, i * 4)
  const smooth = blur(blur(light, n, 1), n, n)
  let sum = 0
  for (let i = 0; i < light.length; i++) {
    light[i] -= smooth[i]
    sum += light[i] * light[i]
  }
  const spread = Math.sqrt(sum / light.length)
  const out = new Uint8ClampedArray(n * n * 4)
  // A plain area has no structure to show.
  if (spread < 0.004) return out
  for (let i = 0, o = 0; i < light.length; i++, o += 4) {
    const v = light[i] / spread
    const bright = v > 0
    out[o] = bright ? 245 : 0
    out[o + 1] = bright ? 255 : 18
    out[o + 2] = bright ? 215 : 0
    out[o + 3] = Math.min(0.6, Math.abs(v) * 0.24) * 255
  }
  return out
}

/** Running average over an eighth of the picture, along x (step 1) or y (step n). */
function blur(values: Float32Array, n: number, step: 1 | number): Float32Array {
  const out = new Float32Array(values.length)
  const radius = Math.max(1, Math.round(n / 16))
  const next = step === 1 ? n : 1
  for (let line = 0; line < n; line++) {
    const start = line * next
    const at = (k: number) => values[start + Math.min(n - 1, Math.max(0, k)) * step]
    let sum = 0
    for (let k = -radius; k <= radius; k++) sum += at(k)
    for (let k = 0; k < n; k++) {
      out[start + k * step] = sum / (2 * radius + 1)
      sum += at(k + radius + 1) - at(k - radius)
    }
  }
  return out
}

/** Height of a picture on the pitch for its width in meters */
export function pictureHeight(picture: Pick<TurfPicture, 'size'>, img: { naturalWidth: number; naturalHeight: number }): number {
  return (picture.size * (img.naturalHeight || 1)) / (img.naturalWidth || 1)
}

// --- With a canvas -------------------------------------------------------------------------------

function context(width: number, height: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { willReadFrequently: true })
}

const cuts = new WeakMap<HTMLImageElement, HTMLCanvasElement>()

/** The picture without its white ground, worked out once for each picture. */
function cutOut(img: HTMLImageElement): HTMLCanvasElement | null {
  const known = cuts.get(img)
  if (known) return known
  const width = img.naturalWidth || 1
  const height = img.naturalHeight || 1
  const ctx = context(width, height)
  if (!ctx) return null
  ctx.drawImage(img, 0, 0)
  const { data } = ctx.getImageData(0, 0, width, height)
  ctx.putImageData(new ImageData(new Uint8ClampedArray(withoutWhiteGround(data, width, height)), width, height), 0, 0)
  cuts.set(img, ctx.canvas)
  return ctx.canvas
}

/** The picture laid out over the visible area, in the size of the turf picture. */
export function turfInk(picture: TurfPicture, img: HTMLImageElement, area: Rect, width: number, height: number): TurfInk | null {
  if (picture.mode === 'grass') return null
  const ctx = context(width, height)
  if (!ctx) return null
  const perMeter = width / area.width
  ctx.translate((picture.x - area.x) * perMeter, (picture.y - area.y) * perMeter)
  ctx.rotate(((picture.turn ?? 0) * Math.PI) / 180)
  const w = picture.size * perMeter
  const h = pictureHeight(picture, img) * perMeter
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage((picture.mode === 'paint' && picture.cut && cutOut(img)) || img, -w / 2, -h / 2, w, h)
  const { data } = ctx.getImageData(0, 0, width, height)
  return picture.mode === 'mow' ? { mown: mownMask(data, picture.strength, picture.invert === true) } : { painted: paintLayer(data, picture.strength) }
}

const TILE_PX = 384
const veils = new WeakMap<HTMLImageElement, HTMLCanvasElement>()

/** Middle square of a photo as pixels */
export function photoSquare(img: HTMLImageElement, n: number): Pixels | null {
  const ctx = context(n, n)
  if (!ctx) return null
  const w = img.naturalWidth || 1
  const h = img.naturalHeight || 1
  const side = Math.min(w, h)
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, n, n)
  return ctx.getImageData(0, 0, n, n).data
}

/** Photo of grass as a repeating texture; every second tile is mirrored, so no seams show. */
export function photoTexture(img: HTMLImageElement, meters: number): { image: HTMLCanvasElement; meters: number; px: number } | null {
  let image = veils.get(img)
  if (!image) {
    const square = photoSquare(img, TILE_PX)
    const single = context(TILE_PX, TILE_PX)
    const four = context(TILE_PX * 2, TILE_PX * 2)
    if (!square || !single || !four) return null
    single.putImageData(new ImageData(new Uint8ClampedArray(structureVeil(square, TILE_PX)), TILE_PX, TILE_PX), 0, 0)
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      four.setTransform(sx, 0, 0, sy, sx < 0 ? TILE_PX * 2 : 0, sy < 0 ? TILE_PX * 2 : 0)
      four.drawImage(single.canvas, 0, 0)
    }
    image = four.canvas
    veils.set(img, image)
  }
  return { image, meters: meters * 2, px: TILE_PX * 2 }
}
