import { SPOT_TYPES } from '../items/spotlight'
import { cleanPositionCode } from '../model/serialize'
import { applyLookToAllScenes } from '../animation/allScenes'
import { changeTextBoxStyle } from '../items/textBoxStyle'
import { rememberStyle } from '../items/rememberedStyle'
import { clampItemSize, COLORABLE_TYPES, KIT_TYPES, RIM_TYPES } from '../items/palette'
import type { Item, Kit } from '../model/types'
import { MIN_ALPHA, currentScene, contentOf, recorded, editAllScenes, updateItem, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Size, color, kit, highlight, opacity and fixing: everything that applies in every scene. */
export function styleActions(set: SetDrill, get: GetDrill): Pick<DrillState, 'resizeItems' | 'setItemsColor' | 'setItemsKit' | 'setElementsColor' | 'setLocked' | 'applyToAllScenes' | 'setAlphaLive' | 'setItemSize' | 'setItemColor' | 'setTextBoxStyle' | 'setTextBoxStyleLive' | 'setItemHighlight' | 'setAllItemSizes' | 'setItemsRim' | 'setItemsBadge' | 'setItemsSpot' | 'setItemsGlowColor' | 'setItemsGlowLook'> {
  return {
  resizeItems: (ids, step) =>
    set((s) => {
      // New size from the current scene; every scene gets the same size so nothing grows or
      // shrinks during the animation. The next object of the same kind starts with this size.
      const sizes = new Map<string, number>()
      for (const item of currentScene(s).items) {
        if (!ids.includes(item.id)) continue
        sizes.set(item.id, clampItemSize(item.size + step, item.type))
        rememberStyle(item, { size: item.size + step })
      }
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (sizes.has(i.id) ? { ...i, size: sizes.get(i.id)! } : i)),
        })),
      }
    }),
  setItemsColor: (ids, color) =>
    set((s) => {
      for (const item of currentScene(s).items) {
        if (ids.includes(item.id) && COLORABLE_TYPES.includes(item.type)) rememberStyle(item, { color })
      }
      return {
        ...recorded(s),
        // Same color in every scene (also for fixed elements picked with "Fixierte auswählen").
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (ids.includes(i.id) && COLORABLE_TYPES.includes(i.type) ? { ...i, color } : i)),
        })),
      }
    }),
  setItemsKit: (ids, part, color) =>
    set((s) => ({
      ...recorded(s),
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id) || !KIT_TYPES.includes(item.type)) return item
          const kit: Kit = { ...item.kit }
          if (color) kit[part] = color
          else delete kit[part]
          const next: Item = { ...item, kit }
          if (Object.keys(kit).length === 0) delete next.kit
          return next
        }),
      })),
    })),
  setElementsColor: (ids, color) =>
    set((s) => {
      for (const item of currentScene(s).items) {
        if (ids.includes(item.id) && COLORABLE_TYPES.includes(item.type)) rememberStyle(item, { color })
      }
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({
          items: scene.items.map((i) => (ids.includes(i.id) && COLORABLE_TYPES.includes(i.type) ? { ...i, color } : i)),
          lines: scene.lines.map((l) => (ids.includes(l.id) ? { ...l, color } : l)),
          zones: scene.zones.map((z) => (ids.includes(z.id) ? { ...z, color } : z)),
        })),
      }
    }),
  setLocked: (ids, locked) =>
    set((s) => {
      const change = <T extends { id: string; locked?: boolean }>(element: T): T => {
        if (!ids.includes(element.id) || (element.locked === true) === locked) return element
        const next = { ...element }
        if (locked) next.locked = true
        else delete next.locked
        return next
      }
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: scene.items.map(change),
          lines: scene.lines.map(change),
          zones: scene.zones.map(change),
        })),
      }
    }),
  applyToAllScenes: (ids) =>
    set((s) => {
      const scenes = applyLookToAllScenes(s.scenes, s.sceneIndex, ids)
      const changed = scenes.some((scene, i) => JSON.stringify(scene) !== JSON.stringify(s.scenes[i]))
      return changed ? { ...recorded(s), scenes } : {}
    }),
  setAlphaLive: (ids, alpha) =>
    set((s) => {
      const value = Math.round(Math.min(1, Math.max(MIN_ALPHA, alpha)) * 100) / 100
      const change = <T extends { id: string; alpha?: number }>(element: T): T => {
        if (!ids.includes(element.id)) return element
        const next = { ...element }
        if (value < 1) next.alpha = value
        else delete next.alpha
        return next
      }
      return {
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: scene.items.map(change),
          lines: scene.lines.map(change),
          zones: scene.zones.map(change),
        })),
      }
    }),
  setItemSize: (id, size) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { size })
      return {
        ...recorded(s),
        // Same size in every scene (no growing or shrinking during the animation).
        scenes: editAllScenes(s, (scene) => ({
          items: updateItem(scene.items, id, { size: clampItemSize(size, item?.type) }),
        })),
      }
    }),
  setItemColor: (id, color) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { color })
      return {
        ...recorded(s),
        scenes: editAllScenes(s, (scene) => ({ items: updateItem(scene.items, id, { color }) })),
      }
    }),
  setTextBoxStyle: (id, change) => {
    const before = contentOf(get())
    get().setTextBoxStyleLive(id, change)
    // One undo step; the next text box from the same sidebar entry starts like this one.
    set((s) => recorded(s, before))
    const item = currentScene(get()).items.find((i) => i.id === id)
    if (item) rememberStyle(item, { box: item.box ?? null })
  },
  setTextBoxStyleLive: (id, change) =>
    set((s) => ({
      scenes: s.scenes.map((scene) => ({
        ...scene,
        items: scene.items.map((item) => {
          if (item.id !== id) return item
          const { box, ...rest } = item
          const next = changeTextBoxStyle(box, change)
          return next ? { ...rest, box: next } : rest
        }),
      })),
    })),
  setItemHighlight: (id, highlight) =>
    set((s) => ({
      ...recorded(s),
      // Highlighted in every scene, so the player keeps the glow through the whole animation.
      scenes: editAllScenes(s, (scene) => ({ items: updateItem(scene.items, id, { highlight }) })),
    })),
  setItemsSpot: (ids, spot) =>
    set((s) => ({
      ...recorded(s),
      // In every scene, so the spotlight follows the player through the animation.
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id) || !SPOT_TYPES.includes(item.type)) return item
          const next = { ...item }
          if (spot) next.spot = true
          else delete next.spot
          return next
        }),
      })),
    })),
  setItemsRim: (ids, rim) =>
    set((s) => ({
      ...recorded(s),
      // In every scene, like the color, so the border does not change during the animation.
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id) || !RIM_TYPES.includes(item.type)) return item
          const { rim: _old, ...rest } = item
          return rim ? { ...rest, rim } : rest
        }),
      })),
    })),
  setItemsBadge: (ids, change) =>
    set((s) => ({
      ...recorded(s),
      // In every scene, like the color: the code belongs to the player, not to the moment.
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id) || item.type !== 'player') return item
          const next = { ...item }
          if (change.position !== undefined) {
            const code = cleanPositionCode(change.position)
            if (code) next.position = code
            else delete next.position
          }
          if (change.badgeText !== undefined) {
            if (change.badgeText && /^#[0-9a-fA-F]{6}$/.test(change.badgeText)) next.badgeText = change.badgeText.toLowerCase()
            else delete next.badgeText
          }
          return next
        }),
      })),
    })),
  setItemsGlowColor: (ids, glowColor) =>
    set((s) => ({
      ...recorded(s),
      // Picking a color also switches the highlight on; in every scene like the highlight itself.
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id)) return item
          const { glowColor: _old, ...rest } = item
          return glowColor ? { ...rest, glowColor, highlight: true } : { ...rest, highlight: true }
        }),
      })),
    })),
  setItemsGlowLook: (ids, look) =>
    set((s) => ({
      ...recorded(s),
      // In every scene, like the highlight itself; usual values are left out so files stay as before.
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => {
          if (!ids.includes(item.id)) return item
          const next = { ...item, highlight: true }
          if (look.style !== undefined) {
            if (look.style === 'ring') delete next.glowStyle
            else next.glowStyle = look.style
          }
          if (look.size !== undefined) {
            const v = Math.round(Math.min(3, Math.max(0.5, look.size)) * 100) / 100
            if (v === 1) delete next.glowSize
            else next.glowSize = v
          }
          if (look.shade !== undefined) {
            if (look.shade <= 0) delete next.glowShade
            else next.glowShade = Math.round(Math.min(1, Math.max(0.1, look.shade)) * 100) / 100
          }
          return next
        }),
      })),
    })),
  setAllItemSizes: (size) =>
    set((s) => ({
      ...recorded(s),
      scenes: editAllScenes(s, (scene) => ({
        items: scene.items.map((item) => ({ ...item, size: clampItemSize(size) })),
      })),
    })),
  }
}
