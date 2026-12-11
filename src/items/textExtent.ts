// Size of a plain text on the pitch (type 'text'): letters TEXT_SIZE meters high, wrapped at
// TEXT_BOX_WIDTH meters (or wider for a long single word), both times the item size. Used for
// the grip and the selection frame, so a big headline is picked where its letters are, not in a
// huge circle around it.

import { LETTER_WIDTH, type TextFamily } from './fonts'

export const TEXT_SIZE = 2
export const TEXT_BOX_WIDTH = 16

type TextLook = { textFamily?: TextFamily; textCaps?: boolean; textSpacing?: number; textLineHeight?: number }

/** Average width of one letter (meters, at size 1); capitals are a bit wider, spacing adds to every letter. */
function letterWidth(look: TextLook): number {
  return TEXT_SIZE * (LETTER_WIDTH[look.textFamily ?? 'standard'] * (look.textCaps ? 1.15 : 1) + (look.textSpacing ?? 0))
}

/** Width the text wraps at (meters, at size 1): wide enough that no single word is broken apart. */
export function textWrapWidth(label: string, look: TextLook = {}): number {
  const longest = Math.max(0, ...label.split(/\s+/).map((word) => word.length))
  return Math.max(TEXT_BOX_WIDTH, Math.ceil(longest * letterWidth(look) * 1.15 + TEXT_SIZE))
}

/** Width and height (meters, at size 1) of the area the letters cover. */
export function textExtent(label: string, look: TextLook = {}): { width: number; height: number } {
  const letter = letterWidth(look)
  const wrap = textWrapWidth(label, look)
  let lines = 0
  let widest = 0
  for (const line of label.split('\n')) {
    const width = Math.max(1, line.length) * letter
    lines += Math.max(1, Math.ceil(width / wrap))
    widest = Math.max(widest, Math.min(wrap, width))
  }
  return { width: Math.max(TEXT_SIZE, widest), height: lines * TEXT_SIZE * (look.textLineHeight ?? 1) }
}
