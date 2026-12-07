import { clampItemSize } from '../items/palette'
import type { Item } from '../model/types'
import { editAllScenes, recorded, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Look of texts on the pitch; null removes a setting. */
export interface TextLook {
  textGlow?: number | null
  textOutline?: string | null
  textThin?: boolean
  glowColor?: string | null
}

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
  if (look.textThin !== undefined) {
    if (look.textThin) next.textThin = true
    else delete next.textThin
  }
  if (look.glowColor !== undefined) {
    if (look.glowColor) next.glowColor = look.glowColor
    else delete next.glowColor
  }
  return next
}

/** Text look ("Aa Schrift"): the same in every scene. */
export function textActions(set: SetDrill): Pick<DrillState, 'setTextLook' | 'setItemSizeLive'> {
  return {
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
