import { rememberStyle } from '../items/rememberedStyle'
import { hasBallHeight } from '../lines/ballHeight'
import { changeLineType } from '../lines/lineType'
import { clampStep, renumberSteps, withStepStyle } from '../lines/steps'
import { clampFillOpacity, clampZoneSize } from '../items/zones'
import type { Item, Line, Zone } from '../model/types'
import { SYMBOL_TYPES } from '../items/palette'
import { currentScene, normalizeAngle, recorded, editScene, updateItem, updateLine, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Properties that belong to the current scene: item shape, pose, labels; line style, steps and bends; zones. */
export function propertyActions(set: SetDrill, _get: GetDrill): Pick<DrillState, 'setItemShape' | 'setItemsLook' | 'setSymbolStyle' | 'setGoalView' | 'setItemLean' | 'setItemPose' | 'setItemFacing' | 'removeLinePoint' | 'clearLineBends' | 'setLineStep' | 'setLinesStepStyle' | 'renumberLineSteps' | 'setLineStyle' | 'setLinesType' | 'setLinesHeight' | 'setLineSmooth' | 'updateZone' | 'setItemLabel' | 'setItemName' | 'setZoneLive' | 'setLinePoint' | 'insertLinePoint'> {
  return {
  setItemShape: (id, shape) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { shape }) })),
    })),
  setItemsLook: (ids, change) =>
    set((s) => {
      // Each setting only reaches the kinds of objects that have it (like in the single view).
      const look = (item: Item, current: boolean): Item => {
        if (!ids.includes(item.id)) return item
        let next = item
        if (current && change.shape && item.type === 'player') next = { ...next, shape: change.shape }
        if (current && change.pose && item.type === 'figure') next = { ...next, pose: change.pose }
        if (current && change.facing !== undefined && item.type === 'player') {
          const { facing: _old, ...rest } = next
          next = change.facing ? rest : { ...rest, facing: false }
        }
        if (current && change.symbol !== undefined && SYMBOL_TYPES.includes(item.type)) {
          const { symbol: _old, ...rest } = next
          next = change.symbol ? { ...rest, symbol: change.symbol } : rest
        }
        // Highlight counts in every scene (the glow stays through the animation).
        if (change.highlight !== undefined && (item.type === 'player' || item.type === 'figure')) next = { ...next, highlight: change.highlight }
        return next
      }
      if (change.symbol !== undefined) {
        for (const item of currentScene(s).items)
          if (ids.includes(item.id) && SYMBOL_TYPES.includes(item.type)) rememberStyle(item, { symbol: change.symbol })
      }
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene, i) => ({ ...scene, items: scene.items.map((item) => look(item, i === s.sceneIndex)) })),
      }
    }),
  setSymbolStyle: (id, symbol) =>
    set((s) => {
      const item = currentScene(s).items.find((i) => i.id === id)
      if (item) rememberStyle(item, { symbol })
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          items: scene.items.map((i) => {
            if (i.id !== id) return i
            const { symbol: _old, ...rest } = i
            return symbol ? { ...rest, symbol } : rest
          }),
        })),
      }
    }),
  setGoalView: (id, view) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { view }) })),
    })),
  setItemLean: (id, lean) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { lean }) })),
    })),
  setItemPose: (id, pose) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { pose }) })),
    })),
  setItemFacing: (id, facing) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { facing: facing ? undefined : false }) })),
    })),
  removeLinePoint: (id, index) =>
    set((s) => {
      const line = currentScene(s).lines.find((l) => l.id === id)
      if (!line || index <= 0 || index >= line.points.length - 1) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          lines: updateLine(scene.lines, id, (l) => withoutArc({ ...l, points: l.points.filter((_, i) => i !== index) })),
        })),
      }
    }),
  clearLineBends: (id) =>
    set((s) => {
      const line = currentScene(s).lines.find((l) => l.id === id)
      if (!line || line.points.length <= 2) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          lines: updateLine(scene.lines, id, (l) => withoutArc({ ...l, points: [l.points[0], l.points[l.points.length - 1]] })),
        })),
      }
    }),
  setLineStep: (id, step) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, step: step === null ? null : clampStep(step) })),
      })),
    })),
  setLinesStepStyle: (ids, change, live = false) =>
    set((s) => ({
      ...(live ? {} : recorded(s)),
      scenes: s.scenes.map((scene) => ({
        ...scene,
        lines: scene.lines.map((l) => (ids === 'all' || ids.includes(l.id) ? withStepStyle(l, change) : l)),
      })),
    })),
  renumberLineSteps: () =>
    set((s) => {
      const lines = currentScene(s).lines
      const renumbered = renumberSteps(lines)
      if (renumbered.every((l, i) => l.step === lines[i].step)) return {}
      return { ...recorded(s), scenes: editScene(s, () => ({ lines: renumbered })) }
    }),
  setLineStyle: (id, style) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, ...style })),
      })),
    })),
  setLinesType: (ids, type) =>
    set((s) => {
      const lines = currentScene(s).lines
      if (!lines.some((l) => ids.includes(l.id) && changeLineType(l, type) !== l)) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({ lines: scene.lines.map((l) => (ids.includes(l.id) ? changeLineType(l, type) : l)) })),
      }
    }),
  setLinesHeight: (ids, height) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: scene.lines.map((line) => {
          if (!ids.includes(line.id) || !hasBallHeight(line.type)) return line
          const next: Line = { ...line, height }
          if (height === 'flat') delete next.height
          return next
        }),
      })),
    })),
  setLineSmooth: (id, smooth) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (l) => ({ ...l, smooth })),
      })),
    })),
  updateZone: (id, change) =>
    set((s) => {
      const clamped = { ...change }
      if (clamped.width !== undefined) clamped.width = clampZoneSize(clamped.width)
      if (clamped.height !== undefined) clamped.height = clampZoneSize(clamped.height)
      if (clamped.rotation !== undefined) clamped.rotation = normalizeAngle(clamped.rotation)
      if (clamped.fillOpacity !== undefined) clamped.fillOpacity = clampFillOpacity(clamped.fillOpacity)
      // Border and fill color are the same in every scene; position, size and shape stay per scene.
      const colors: Partial<Zone> = {}
      if (clamped.color !== undefined) colors.color = clamped.color
      if (clamped.fillColor !== undefined) colors.fillColor = clamped.fillColor
      // A spotlight zone stays one in every scene.
      if (clamped.spot !== undefined) colors.spot = clamped.spot
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene, i) => ({
          ...scene,
          zones: scene.zones.map((z) => (z.id !== id ? z : i === s.sceneIndex ? { ...z, ...clamped } : { ...z, ...colors })),
        })),
      }
    }),
  setItemLabel: (id, label) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { label }) })),
    })),
  setItemName: (id, name) =>
    set((s) => ({ scenes: editScene(s, (scene) => ({ items: updateItem(scene.items, id, { name }) })) })),
  setZoneLive: (id, change) =>
    set((s) => {
      const clamped = { ...change }
      if (clamped.fillOpacity !== undefined) clamped.fillOpacity = clampFillOpacity(clamped.fillOpacity)
      return {
        scenes: editScene(s, (scene) => ({
          zones: scene.zones.map((z) => (z.id === id ? { ...z, ...clamped } : z)),
        })),
      }
    }),
  setLinePoint: (id, index, point) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => {
          const points = [...line.points]
          points[index] = point
          return { ...line, points }
        }),
      })),
    })),
  insertLinePoint: (id, index, point) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => {
          if (index <= 0 || index >= line.points.length) return line
          const points = [...line.points]
          points.splice(index, 0, point)
          return withoutArc({ ...line, points })
        }),
      })),
    })),
  }
}

/** An arc needs exactly three points; with more or fewer the line is a normal line again. */
function withoutArc(line: Line): Line {
  if (!line.arc || line.points.length === 3) return line
  const next = { ...line }
  delete next.arc
  return next
}
