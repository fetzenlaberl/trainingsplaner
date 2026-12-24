import { Group } from 'react-konva'
import { ImagesContext } from '../components/imagesContext'
import { ItemShape } from '../components/ItemShape'
import { PitchColorContext } from '../components/pitchColorContext'
import { textBoxLayout } from '../components/textBoxLayout'
import { measureText } from '../components/textLayout'
import { loadImage } from '../import/imageCache'
import { konvaFontStyle, fontStack } from '../items/fonts'
import { grayBox, toGray } from '../items/mono'
import { CREST_SIZE, IMAGE_BASE_WIDTH } from '../items/palette'
import { LABEL_ACCENT, textBoxStroke } from '../items/textBoxStyle'
import { TEXT_SIZE, textWrapWidth } from '../items/textExtent'
import type { Item } from '../model/types'
import type { SignPicture, SignTail } from '../stage3d/signs'
import { renderOffscreen } from './renderDrill'

// One text, text box, crest or picture as a finished picture for the 3D figure view, drawn with
// the same shapes as on the flat pitch.

/** Pixels per meter in the 3D view up to which a sign is drawn sharp */
const SHARPNESS = 80

/** Half width and half height (meters at size 1) that surely hold the whole drawing. */
async function roughHalf(item: Item, images: Record<string, string>): Promise<{ x: number; y: number }> {
  if (item.type === 'text') {
    const { label, textFamily, textCaps, textSpacing } = item
    const size = measureText({
      text: textCaps ? label.toUpperCase() : label,
      wrapWidth: textWrapWidth(label, { textFamily, textCaps, textSpacing }),
      fontSize: TEXT_SIZE,
      fontStyle: konvaFontStyle(!item.textThin, item.textItalic === true),
      fontFamily: fontStack(textFamily),
      letterSpacing: (textSpacing ?? 0) * TEXT_SIZE,
      lineHeight: item.textLineHeight ?? 1,
    })
    // band, glow and shadow reach a little further than the letters
    return { x: size.width / 2 + 2.5, y: size.height / 2 + 2.5 }
  }
  if (item.type === 'textbox') {
    const { width, height, body, fontFactor, tail } = textBoxLayout(item.label, item.box)
    const pad = 1.5 * Math.max(1, fontFactor)
    const xs = tail ? [tail.tip.x, ...tail.bubbles.map((b) => b.x)] : [0]
    const ys = tail ? [tail.tip.y, ...tail.bubbles.map((b) => b.y)] : [0]
    return {
      x: Math.max(width / 2, body.rx * 1.2, ...xs.map(Math.abs)) + pad,
      y: Math.max(height / 2, body.ry * 1.2, ...ys.map(Math.abs)) + pad,
    }
  }
  if (item.type === 'crest') return { x: CREST_SIZE / 2 + 0.2, y: CREST_SIZE / 2 + 0.2 }
  const img = images[item.label] ? await loadImage(images[item.label]).catch(() => null) : null
  const ratio = img ? (img.naturalHeight || 1) / (img.naturalWidth || 1) : 0.6
  return { x: IMAGE_BASE_WIDTH / 2 + 0.2, y: (IMAGE_BASE_WIDTH * ratio) / 2 + 0.2 }
}

/** First and last row / column with something in it, or null for an empty picture. */
export function inkBounds(data: Uint8ClampedArray, width: number, height: number): { x: number; y: number; width: number; height: number } | null {
  let x1 = width, y1 = height, x2 = -1, y2 = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue
      if (x < x1) x1 = x
      if (x > x2) x2 = x
      if (y < y1) y1 = y
      if (y > y2) y2 = y
    }
  }
  return x2 < 0 ? null : { x: x1, y: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 }
}

function tailOf(item: Item): SignTail {
  const box = item.mono ? grayBox(item.box) : item.box
  const { body, fontFactor } = textBoxLayout(item.label, box)
  const pointer = box?.shape === 'label'
  return {
    kind: pointer ? 'pointer' : box?.tailKind === 'thought' ? 'thought' : 'speech',
    body,
    fontFactor,
    fill: box?.noFill ? null : item.mono ? (toGray(item.color) ?? item.color) : item.color,
    stroke: pointer ? { color: box?.border ?? LABEL_ACCENT, width: 0 } : textBoxStroke(box, fontFactor),
  }
}

export async function drawSign(item: Item, images: Record<string, string>, ownTail: boolean, maxPixels: number): Promise<SignPicture | null> {
  // with an own tail (drawn in 3D) the picture holds only the box, as wide as with its tail
  const shown: Item =
    ownTail && item.box ? { ...item, box: { ...item.box, w: textBoxLayout(item.label, item.box).width, tail: undefined, tailTip: undefined } } : item
  const src = item.type === 'image' || item.type === 'crest' ? images[item.label] : undefined
  if (src) await loadImage(src).catch(() => undefined)
  const half = await roughHalf(shown, images)
  const scale = Math.min(SHARPNESS * Math.max(0.5, item.size), maxPixels / (2 * Math.max(half.x, half.y)))
  const width = Math.ceil(half.x * 2 * scale)
  const height = Math.ceil(half.y * 2 * scale)
  const drawn = await renderOffscreen(
    width,
    height,
    <ImagesContext.Provider value={images}>
      {/* the turf of the 3D view is always green */}
      <PitchColorContext.Provider value="grass">
        <Group x={width / 2} y={height / 2} scaleX={scale} scaleY={scale}>
          <ItemShape {...shown} rotation={0} glow={0} />
        </Group>
      </PitchColorContext.Provider>
    </ImagesContext.Provider>,
  )
  const ctx = drawn.getContext('2d')
  const ink = ctx && inkBounds(ctx.getImageData(0, 0, width, height).data, width, height)
  if (!ink) return null
  // one clear pixel around it keeps the edges smooth
  const canvas = document.createElement('canvas')
  canvas.width = ink.width + 2
  canvas.height = ink.height + 2
  canvas.getContext('2d')?.drawImage(drawn, 1 - ink.x, 1 - ink.y)
  return {
    canvas,
    x: (ink.x - 1 - width / 2) / scale,
    y: (ink.y - 1 - height / 2) / scale,
    width: canvas.width / scale,
    height: canvas.height / scale,
    ...(ownTail ? { tail: tailOf(item) } : {}),
  }
}
