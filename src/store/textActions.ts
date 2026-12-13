import { LYING_TYPES } from '../perspective/upright'
import { clampItemSize } from '../items/palette'
import type { TextFamily } from '../items/fonts'
import type { Item, TextAlign } from '../model/types'
import { clampBandAlpha, clampLineHeight, clampTilt } from '../items/textLook'
import { canBeMono } from '../items/mono'
import { canTypeIn } from '../animation/typeIn'
import { canLabelTilt, canTilt } from '../items/tilt'
import { editAllScenes, recorded, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Look of texts on the pitch; null removes a setting. */
export interface TextLook {
  textGlow?: number | null
  textOutline?: string | null
  textThin?: boolean
  glowColor?: string | null
  textFamily?: TextFamily | null
  textItalic?: boolean
  textCaps?: boolean
  textSpacing?: number | null
  textFlat?: boolean
  /** null = centered */
  textAlign?: TextAlign | null
  /** null or 1 = normal */
  textLineHeight?: number | null
  /** null = no band */
  textBand?: string | null
  textBandAlpha?: number | null
  /** Also the color, opacity and size (for the quick styles) */
  color?: string
  size?: number
  alpha?: number | null
}

const FLAGS = ['textThin', 'textItalic', 'textCaps', 'textFlat'] as const

/** Applies a text look to an item (only texts change). */
function withLook(item: Item, look: TextLook): Item {
  if (item.type !== 'text') return item
  const next: Item = { ...item }
  if (look.textGlow !== undefined) {
    if (look.textGlow === null || look.textGlow <= 0) delete next.textGlow
    else next.textGlow = Math.min(1, Math.max(0.1, Math.round(look.textGlow * 100) / 100))
  }
  if (look.textOutline !== undefined) {
    if (look.textOutline) next.textOutline = look.textOutline
    else delete next.textOutline
  }
  for (const flag of FLAGS) {
    if (look[flag] === undefined) continue
    if (look[flag]) next[flag] = true
    else delete next[flag]
  }
  if (look.textFamily !== undefined) {
    if (look.textFamily) next.textFamily = look.textFamily
    else delete next.textFamily
  }
  if (look.textSpacing !== undefined) {
    if (look.textSpacing === null || look.textSpacing <= 0) delete next.textSpacing
    else next.textSpacing = Math.min(1, Math.max(0.05, Math.round(look.textSpacing * 100) / 100))
  }
  if (look.textAlign !== undefined) {
    if (look.textAlign) next.textAlign = look.textAlign
    else delete next.textAlign
  }
  if (look.textLineHeight !== undefined) {
    const v = look.textLineHeight === null ? 1 : clampLineHeight(look.textLineHeight)
    if (v === 1) delete next.textLineHeight
    else next.textLineHeight = v
  }
  if (look.textBand !== undefined) {
    if (look.textBand) next.textBand = look.textBand
    else delete next.textBand
  }
  if (look.textBandAlpha !== undefined) {
    if (look.textBandAlpha === null) delete next.textBandAlpha
    else next.textBandAlpha = clampBandAlpha(look.textBandAlpha)
  }
  if (look.color !== undefined) next.color = look.color
  if (look.size !== undefined) next.size = clampItemSize(look.size, 'text')
  if (look.alpha !== undefined) {
    if (look.alpha === null || look.alpha >= 1) delete next.alpha
    else next.alpha = Math.max(0.05, Math.round(look.alpha * 100) / 100)
  }
  if (look.glowColor !== undefined) {
    if (look.glowColor) next.glowColor = look.glowColor
    else delete next.glowColor
  }
  return next
}

/** Text look ("Aa Schrift"): the same in every scene. */
export function textActions(set: SetDrill): Pick<DrillState, 'setTextLook' | 'setItemSizeLive' | 'setPictureFlat' | 'setItemsMono' | 'setItemsTypeIn' | 'setItemsTilt'> {
  return {
    setItemsTilt: (ids, tilt, record = true, which = 'tilt') =>
      set((s) => ({
        ...(record ? recorded(s) : {}),
        // Same lean in every scene; only items that can lean.
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => {
            if (!ids.includes(item.id) || !(which === 'tilt' ? canTilt(item) : canLabelTilt(item))) return item
            const next: Item = { ...item }
            const v = clampTilt(tilt)
            if (v === 0) delete next[which]
            else next[which] = v
            return next
          }),
        })),
      })),
    setItemsTypeIn: (ids, on) =>
      set((s) => ({
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => {
            if (!ids.includes(item.id) || !canTypeIn(item.type)) return item
            const next: Item = { ...item }
            if (on) next.typeIn = true
            else delete next.typeIn
            return next
          }),
        })),
      })),
    setItemsMono: (ids, mono) =>
      set((s) => ({
        ...recorded(s),
        // Same look in every scene; only texts, text boxes, crests and pictures.
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => {
            if (!ids.includes(item.id) || !canBeMono(item.type)) return item
            const next: Item = { ...item }
            if (mono) next.mono = true
            else delete next.mono
            return next
          }),
        })),
      })),
    setPictureFlat: (ids, flat) =>
      set((s) => ({
        ...recorded(s),
        // Same layer in every scene.
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => {
            if (!ids.includes(item.id) || (item.type !== 'image' && item.type !== 'crest' && !LYING_TYPES.includes(item.type))) return item
            const next: Item = { ...item }
            if (flat) next.flat = true
            else delete next.flat
            return next
          }),
        })),
      })),
    setItemSizeLive: (id, size) =>
      set((s) => ({
        // Same size in every scene; the slider records one undo step around its moves.
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => (item.id === id ? { ...item, size: clampItemSize(size, item.type) } : item)),
        })),
      })),
    setTextLook: (ids, look, record = true) =>
      set((s) => ({
        ...(record ? recorded(s) : {}),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((item) => (ids.includes(item.id) ? withLook(item, look) : item)),
        })),
      })),
  }
}
