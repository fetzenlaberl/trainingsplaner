// "Schwarz-Weiß" for texts, text boxes, crests and pictures: colors become greys of the same
// brightness. The colors themselves stay saved, switching it off brings them back.

import type { TextBoxStyle } from './textBoxStyle'

/** Types that can be switched to black and white. */
export const MONO_TYPES = ['text', 'textbox', 'crest', 'image'] as const

export function canBeMono(type: string): boolean {
  return (MONO_TYPES as readonly string[]).includes(type)
}

/** Grey of the same brightness (Rec. 709 weights); other color texts stay as they are. */
export function toGray(color: string): string
export function toGray(color: string | undefined): string | undefined
export function toGray(color: string | undefined): string | undefined {
  if (!color) return color
  let hex = color.trim()
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex)
  if (short) hex = `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (m) {
    const v = grayValue(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16))
    const h = v.toString(16).padStart(2, '0')
    return `#${h}${h}${h}`
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(hex)
  if (rgb) {
    const v = grayValue(Number(rgb[1]), Number(rgb[2]), Number(rgb[3]))
    return rgb[4] !== undefined ? `rgba(${v},${v},${v},${rgb[4]})` : `rgb(${v},${v},${v})`
  }
  return color
}

export function grayValue(r: number, g: number, b: number): number {
  return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
}

/** Border and text color of a text box in grey. */
export function grayBox(box: TextBoxStyle | undefined): TextBoxStyle | undefined {
  if (!box) return box
  return { ...box, ...(box.border ? { border: toGray(box.border) } : {}), ...(box.textColor ? { textColor: toGray(box.textColor) } : {}) }
}
