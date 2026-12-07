// Size of a plain text on the pitch (type 'text'): letters TEXT_SIZE meters high, wrapped at
// TEXT_BOX_WIDTH meters, both times the item size. Used for the grip and the selection frame,
// so a big headline is picked where its letters are, not in a huge circle around it.

export const TEXT_SIZE = 2
export const TEXT_BOX_WIDTH = 16
/** Average width of a bold letter relative to its height */
const LETTER_WIDTH = 0.62

/** Width and height (meters, at size 1) of the area the letters cover. */
export function textExtent(label: string): { width: number; height: number } {
  let lines = 0
  let widest = 0
  for (const line of label.split('\n')) {
    const width = Math.max(1, line.length) * TEXT_SIZE * LETTER_WIDTH
    lines += Math.max(1, Math.ceil(width / TEXT_BOX_WIDTH))
    widest = Math.max(widest, Math.min(TEXT_BOX_WIDTH, width))
  }
  return { width: Math.max(TEXT_SIZE, widest), height: lines * TEXT_SIZE }
}
