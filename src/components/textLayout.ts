import Konva from 'konva'
import { TEXT_SCALE } from './MeterText'

export interface TextLayoutInput {
  text: string
  /** Width the lines wrap at (meters) */
  wrapWidth: number
  fontSize: number
  fontStyle: string
  fontFamily: string
  letterSpacing: number
  lineHeight: number
}

export interface TextLayout {
  /** Width of each line (meters) */
  lines: number[]
  /** Widest line and height of all lines (meters) */
  width: number
  height: number
  /** Distance from one line to the next (meters) */
  step: number
}

const cache = new Map<string, TextLayout>()
let measurer: Konva.Text | null = null

/** Lines of a text as Konva lays them out (measured drawn TEXT_SCALE times larger, like MeterText). */
export function measureText(input: TextLayoutInput): TextLayout {
  const key = JSON.stringify(input)
  const hit = cache.get(key)
  if (hit) return hit
  measurer ??= new Konva.Text({})
  measurer.setAttrs({
    text: input.text,
    width: input.wrapWidth * TEXT_SCALE,
    fontSize: input.fontSize * TEXT_SCALE,
    fontStyle: input.fontStyle,
    fontFamily: input.fontFamily,
    letterSpacing: input.letterSpacing * TEXT_SCALE,
    lineHeight: input.lineHeight,
    wrap: 'word',
  })
  const arr = (measurer as unknown as { textArr: { width: number }[] }).textArr
  const lines = arr.map((l) => l.width / TEXT_SCALE)
  const step = input.fontSize * input.lineHeight
  const layout: TextLayout = {
    lines,
    width: Math.max(input.fontSize * 0.5, ...lines),
    height: Math.max(1, lines.length) * step,
    step,
  }
  if (cache.size > 500) cache.clear()
  cache.set(key, layout)
  return layout
}
