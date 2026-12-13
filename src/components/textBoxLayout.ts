import Konva from 'konva'
import { fontStack } from '../items/fonts'
import { TEXT_SCALE } from './MeterText'
import { textBoxBody, textBoxTail, textBoxTailTo, type TextBoxBody, type TextBoxTail } from '../items/textBoxGeometry'
import { bubbleWidth, splitLabelText, textBoxFontFactor, type TextBoxStyle } from '../items/textBoxStyle'

const TEXTBOX_PADDING = 0.6
const TEXTBOX_FONT_SIZE = 1.1

export interface TextBoxLayout {
  /** Text area (meters at size 1, centered at 0, 0) */
  width: number
  height: number
  fontSize: number
  padding: number
  fontStyle: string
  fontFamily: string
  fontFactor: number
  body: TextBoxBody
  tail: TextBoxTail | null
  /** Height of the wrapped text itself (with padding), centered in the box */
  textHeight: number
  /** Coaching label: headline and subline, placed from the top of the text area (shape 'label') */
  label?: LabelLayout
}

export interface LabelPart {
  text: string
  fontSize: number
  fontStyle: string
  /** From the top of the text area */
  y: number
  height: number
}

export interface LabelLayout {
  /** Width of the colored bar on the left (meters at size 1) */
  bar: number
  head: LabelPart
  sub: LabelPart | null
}


const heights = new Map<string, number>()

/** Height of the wrapped text, measured once per text and font (cached). */
function measureHeight(text: string, width: number, padding: number, fontSize: number, fontStyle: string, fontFamily: string): number {
  const key = `${width}|${padding}|${fontSize}|${fontStyle}|${fontFamily}|${text}`
  const cached = heights.get(key)
  if (cached !== undefined) return cached
  const measure = new Konva.Text({
    text: text || ' ',
    // Measured at the same enlarged size as it is drawn (see MeterText).
    width: width * TEXT_SCALE,
    padding: padding * TEXT_SCALE,
    fontSize: fontSize * TEXT_SCALE,
    fontStyle,
    fontFamily,
    lineHeight: 1.25,
    wrap: 'word',
  })
  const h = measure.height() / TEXT_SCALE
  measure.destroy()
  if (heights.size > 500) heights.clear()
  heights.set(key, h)
  return h
}

const widths = new Map<string, number>()

/** Width of a single line of text without wrapping (meters, cached). */
function measureWidth(text: string, fontSize: number, fontStyle: string, fontFamily: string): number {
  const key = `${fontSize}|${fontStyle}|${fontFamily}|${text}`
  const cached = widths.get(key)
  if (cached !== undefined) return cached
  const measure = new Konva.Text({ text, fontSize: fontSize * TEXT_SCALE, fontStyle, fontFamily, wrap: 'none' })
  const w = measure.width() / TEXT_SCALE
  measure.destroy()
  if (widths.size > 500) widths.clear()
  widths.set(key, w)
  return w
}

/** Size of a text box or speech bubble, its outline and its tail. */
export function textBoxLayout(text: string, style: TextBoxStyle | undefined): TextBoxLayout {
  const fontFactor = textBoxFontFactor(style)
  const fontSize = TEXTBOX_FONT_SIZE * fontFactor
  const padding = TEXTBOX_PADDING * fontFactor
  const fontStyle = [style?.italic ? 'italic' : '', style?.bold ? 'bold' : ''].filter(Boolean).join(' ') || 'normal'
  const fontFamily = fontStack(style?.family)
  if (style?.shape === 'label') return labelLayout(text, style, fontFactor, fontSize, padding, fontFamily)
  const heightAt = (w: number) => measureHeight(text, w, padding, fontSize, fontStyle, fontFamily)
  const width = bubbleWidth(style, heightAt)
  const textHeight = heightAt(width)
  const height = Math.max(textHeight, style?.h ?? 0)
  const body = textBoxBody(style?.shape ?? 'rounded', width, height, fontFactor)
  const tail = !style?.tail
    ? null
    : style.tailTip
      ? textBoxTailTo(body, style.tailTip, fontFactor)
      : textBoxTail(body, style.tail, fontFactor)
  return { width, height, fontSize, padding, fontStyle, fontFamily, fontFactor, body, tail, textHeight }
}

/** Coaching label: bold headline in capitals, smaller subline, a colored bar on the left. */
function labelLayout(text: string, style: TextBoxStyle, fontFactor: number, fontSize: number, padding: number, fontFamily: string): TextBoxLayout {
  const { head, sub } = splitLabelText(text)
  const bar = 0.45 * fontFactor
  const headSize = fontSize * 1.15
  const subSize = fontSize * 0.82
  const headStyle = style.italic ? 'italic bold' : 'bold'
  const subStyle = style.italic ? 'italic' : style.bold ? 'bold' : 'normal'
  const gap = 0.2 * fontSize
  const measureParts = (w: number) => {
    const inner = Math.max(1, w - bar)
    const headH = measureHeight(head, inner, padding, headSize, headStyle, fontFamily)
    const subH = sub ? measureHeight(sub, inner, padding, subSize, subStyle, fontFamily) : 0
    return { headH, subH, total: sub ? headH + subH - 2 * padding + gap : headH }
  }
  // Words of the headline are never split: the label gets at least as wide as the longest one.
  const longest = Math.max(0, ...head.split(/\s+/).map((word) => measureWidth(word, headSize, headStyle, fontFamily)))
  const minWidth = Math.ceil(longest + 2 * padding + bar + 0.2 * fontFactor)
  const width = Math.max(minWidth, bubbleWidth(style, (w) => measureParts(Math.max(minWidth, w)).total))
  const parts = measureParts(width)
  const height = Math.max(parts.total, style.h ?? 0)
  const top = (height - parts.total) / 2
  const body = textBoxBody('label', width, height, fontFactor)
  const tail = !style.tail ? null : style.tailTip ? textBoxTailTo(body, style.tailTip, fontFactor) : textBoxTail(body, style.tail, fontFactor)
  return {
    width,
    height,
    fontSize,
    padding,
    fontStyle: headStyle,
    fontFamily,
    fontFactor,
    body,
    tail,
    textHeight: parts.total,
    label: {
      bar,
      head: { text: head, fontSize: headSize, fontStyle: headStyle, y: top, height: parts.headH },
      sub: sub ? { text: sub, fontSize: subSize, fontStyle: subStyle, y: top + parts.headH - 2 * padding + gap, height: parts.subH } : null,
    },
  }
}
