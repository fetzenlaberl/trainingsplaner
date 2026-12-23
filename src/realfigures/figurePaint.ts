// Colors a figure sheet: grey clothes take the chosen colors, folds and light stay.

export interface PixelBox {
  x: number
  y: number
  width: number
  height: number
}

export interface PaintResult {
  /** RGBA pixels of one field */
  pixels: Uint8ClampedArray<ArrayBuffer>
  /** Part of the field that shows anything (figure and shadow); null = empty */
  box: PixelBox | null
  /** Part covered by the figure without its shadow; null = empty */
  body: PixelBox | null
}

/** `#rgb` or `#rrggbb` as channels; anything else is a neutral grey. */
export function channels(color: string): [number, number, number] {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color)
  const hex = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : color
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return [139, 144, 152]
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

/** Factors for the grey of the clothes; a small lift keeps the folds of black clothes visible. */
function factors(color: string): number[] {
  const c = channels(color)
  const lift = 34 * (1 - Math.max(...c) / 255)
  return c.map((x) => (x + lift) / 185)
}

class Bounds {
  x1 = Infinity
  y1 = Infinity
  x2 = -Infinity
  y2 = -Infinity
  add(x: number, y: number) {
    if (x < this.x1) this.x1 = x
    if (x > this.x2) this.x2 = x
    if (y < this.y1) this.y1 = y
    if (y > this.y2) this.y2 = y
  }
  box(): PixelBox | null {
    return this.x2 < this.x1 ? null : { x: this.x1, y: this.y1, width: this.x2 - this.x1 + 1, height: this.y2 - this.y1 + 1 }
  }
}

/**
 * `sheet`: RGBA pixels of the whole sheet with `colors.length + 2` fields of `width` × `height`
 * (base, one mask per color, figure mask).
 */
export function paintFigure(sheet: Uint8ClampedArray, width: number, height: number, colors: string[], shadow: boolean): PaintResult {
  const fields = colors.length + 2
  const stride = width * fields * 4
  const ks = colors.map(factors)
  const pixels = new Uint8ClampedArray(width * height * 4)
  const box = new Bounds()
  const body = new Bounds()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = y * stride + x * 4
      let alpha = sheet[from + 3]
      if (!alpha) continue
      const cover = sheet[from + (fields - 1) * width * 4]
      if (cover > 127) body.add(x, y)
      // Without shadow only the figure's own part stays; its color is not darkened by the shadow.
      let f = 1
      if (!shadow) {
        if (cover < 3) continue
        f = alpha / cover
        alpha = cover
      }
      const to = (y * width + x) * 4
      for (let j = 0; j < 3; j++) {
        const base = sheet[from + j] * f
        let value = base
        for (let n = 0; n < ks.length; n++) {
          const t = sheet[from + (n + 1) * width * 4] / 255
          if (t) value += t * (Math.min(255, base * ks[n][j]) - base)
        }
        pixels[to + j] = value
      }
      pixels[to + 3] = alpha
      if (alpha > 2) box.add(x, y)
    }
  }
  return { pixels, box: box.box(), body: body.box() }
}
