// Texts and symbols (players, ball, cones, goals …) on drawing-board pages. Positions and text
// sizes are page pixels; symbols are drawn with the editor's item graphics, sized in meters
// with the page's pixels per meter (the pitch scale on pitch pages, a fixed scale on paper).

import { ITEM_EXTENT, ITEM_TEMPLATES, KEEPER_LABEL, TEAM_COLORS, type NewItem } from '../items/palette'
import type { Item } from '../model/types'

export interface BoardText {
  id: string
  kind: 'text'
  x: number
  y: number
  text: string
  color: string
  /** Font size in page pixels */
  size: number
  bold: boolean
}

export interface BoardSymbol {
  id: string
  kind: 'symbol'
  /** Key of BOARD_SYMBOLS */
  symbol: BoardSymbolKey
  x: number
  y: number
  color: string
  /** Shirt number of players ('' = none) */
  label: string
  /** Size factor, 1 = normal */
  size: number
}

export type BoardElement = BoardText | BoardSymbol

export const TEXT_SIZES: { value: number; name: string }[] = [
  { value: 28, name: 'Klein' },
  { value: 44, name: 'Mittel' },
  { value: 72, name: 'Groß' },
]
export const MIN_TEXT_PX = 12
export const MAX_TEXT_PX = 300
export const MIN_SYMBOL_SIZE = 0.4
export const MAX_SYMBOL_SIZE = 4
export const MAX_TEXT_LENGTH = 200
/** Pixels per meter on paper pages (no pitch to measure against) */
export const PAPER_PX_PER_METER = 18

export type BoardSymbolKey = 'player-red' | 'player-blue' | 'player-yellow' | 'keeper' | 'ball' | 'cone' | 'pole' | 'minigoal' | 'goal' | 'dummy' | 'flag'

function template(key: string): NewItem {
  const t = ITEM_TEMPLATES.find((x) => x.key === key)
  if (!t) throw new Error(`missing item template ${key}`)
  return t.item
}

const SMALL_EQUIPMENT_BOOST = 2
const bigger = (item: NewItem): NewItem => ({ ...item, size: (item.size ?? 1) * SMALL_EQUIPMENT_BOOST })

/** Symbols offered on the drawing board, with the item they are drawn as. */
export const BOARD_SYMBOLS: { key: BoardSymbolKey; name: string; item: NewItem }[] = [
  { key: 'player-red', name: 'Spieler Rot', item: { ...template('player-red'), facing: false } },
  { key: 'player-blue', name: 'Spieler Blau', item: { ...template('player-blue'), facing: false } },
  { key: 'player-yellow', name: 'Spieler Gelb', item: { ...template('player-red'), color: TEAM_COLORS.keeper, facing: false } },
  { key: 'keeper', name: 'Torwart', item: { ...template('keeper'), facing: false } },
  // Small equipment is drawn about twice its real size, so it stays visible on a full pitch.
  { key: 'ball', name: 'Ball', item: bigger(template('ball')) },
  { key: 'cone', name: 'Hütchen', item: bigger(template('cone')) },
  { key: 'pole', name: 'Stange', item: bigger(template('pole')) },
  { key: 'minigoal', name: 'Minitor', item: template('minigoal') },
  { key: 'goal', name: 'Großtor', item: template('goal') },
  { key: 'dummy', name: 'Dummy', item: bigger(template('dummy')) },
  { key: 'flag', name: 'Fahne', item: bigger(template('flag')) },
]

export function symbolInfo(key: BoardSymbolKey) {
  return BOARD_SYMBOLS.find((s) => s.key === key) ?? BOARD_SYMBOLS[0]
}

/** Players get numbers counting up per color (the keeper keeps "TM"). */
export function isNumbered(key: BoardSymbolKey): boolean {
  return key === 'player-red' || key === 'player-blue' || key === 'player-yellow'
}

export function nextNumber(elements: BoardElement[], key: BoardSymbolKey): string {
  const used = new Set(elements.filter((e): e is BoardSymbol => e.kind === 'symbol' && e.symbol === key).map((e) => e.label))
  let n = 1
  while (used.has(String(n))) n++
  return String(n)
}

/** A new symbol of the given kind at a page position. */
export function makeSymbol(id: string, key: BoardSymbolKey, x: number, y: number, elements: BoardElement[]): BoardSymbol {
  const info = symbolInfo(key)
  const label = isNumbered(key) ? nextNumber(elements, key) : key === 'keeper' ? KEEPER_LABEL : ''
  return { id, kind: 'symbol', symbol: key, x, y, color: info.item.color, label, size: 1 }
}

/** The editor item a symbol is drawn as (position 0, 0; the caller places and scales it). */
export function symbolItem(s: BoardSymbol): Item {
  const base = symbolInfo(s.symbol).item
  return {
    id: s.id,
    type: base.type,
    x: 0,
    y: 0,
    rotation: 0,
    size: base.size ?? 1,
    shape: base.shape ?? 'circle',
    color: s.color,
    label: s.label,
    name: '',
    highlight: false,
    ...(base.facing === false ? { facing: false } : {}),
  }
}

/** Font of board texts (also used for drawing them). */
export const BOARD_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

let measureContext: CanvasRenderingContext2D | null | undefined

/** Width of a text in page pixels: measured in the browser, estimated elsewhere (tests). */
export function textWidth(text: string, size: number, bold: boolean): number {
  if (measureContext === undefined) measureContext = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!measureContext) return Math.max(1, text.length) * size * (bold ? 0.6 : 0.55)
  measureContext.font = `${bold ? 'bold ' : ''}${size}px ${BOARD_FONT}`
  return Math.max(size * 0.5, measureContext.measureText(text).width)
}

/** Half width/height of an element's box in page pixels (for selecting and erasing). */
export function elementExtent(e: BoardElement, pxPerMeter: number): { halfWidth: number; halfHeight: number; dx: number } {
  if (e.kind === 'text') {
    const width = textWidth(e.text, e.size, e.bold)
    // Texts are anchored at their left edge, vertically centered.
    return { halfWidth: width / 2, halfHeight: (e.size * 1.2) / 2, dx: width / 2 }
  }
  const item = symbolInfo(e.symbol).item
  const half = (ITEM_EXTENT[item.type] * (item.size ?? 1) * e.size * pxPerMeter) / 2
  return { halfWidth: half, halfHeight: half, dx: 0 }
}

/** Box of an element in page pixels. */
export function elementBox(e: BoardElement, pxPerMeter: number): { x: number; y: number; width: number; height: number } {
  const { halfWidth, halfHeight, dx } = elementExtent(e, pxPerMeter)
  return { x: e.x + dx - halfWidth, y: e.y - halfHeight, width: halfWidth * 2, height: halfHeight * 2 }
}

export function elementHit(e: BoardElement, x: number, y: number, pxPerMeter: number, pad = 0): boolean {
  const b = elementBox(e, pxPerMeter)
  return x >= b.x - pad && x <= b.x + b.width + pad && y >= b.y - pad && y <= b.y + b.height + pad
}

/** Grows (factor > 1) or shrinks an element within its limits. */
export function resizeElement(e: BoardElement, factor: number): BoardElement {
  if (e.kind === 'text') return { ...e, size: Math.round(Math.min(MAX_TEXT_PX, Math.max(MIN_TEXT_PX, e.size * factor))) }
  return { ...e, size: Math.round(Math.min(MAX_SYMBOL_SIZE, Math.max(MIN_SYMBOL_SIZE, e.size * factor)) * 100) / 100 }
}

const COLOR = /^#[0-9a-fA-F]{6}$/
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Validates a stored element; null if broken. */
export function elementFromData(v: unknown): BoardElement | null {
  if (typeof v !== 'object' || v === null) return null
  const r = v as Record<string, unknown>
  if (typeof r.id !== 'string' || !isNum(r.x) || !isNum(r.y) || typeof r.color !== 'string' || !COLOR.test(r.color)) return null
  if (r.kind === 'text') {
    if (typeof r.text !== 'string' || r.text.trim() === '' || !isNum(r.size)) return null
    return {
      id: r.id,
      kind: 'text',
      x: r.x,
      y: r.y,
      text: r.text.slice(0, MAX_TEXT_LENGTH),
      color: r.color,
      size: Math.min(MAX_TEXT_PX, Math.max(MIN_TEXT_PX, r.size)),
      bold: r.bold === true,
    }
  }
  if (r.kind === 'symbol') {
    if (!BOARD_SYMBOLS.some((s) => s.key === r.symbol) || !isNum(r.size)) return null
    return {
      id: r.id,
      kind: 'symbol',
      symbol: r.symbol as BoardSymbolKey,
      x: r.x,
      y: r.y,
      color: r.color,
      label: typeof r.label === 'string' ? r.label.slice(0, 3) : '',
      size: Math.min(MAX_SYMBOL_SIZE, Math.max(MIN_SYMBOL_SIZE, r.size)),
    }
  }
  return null
}
