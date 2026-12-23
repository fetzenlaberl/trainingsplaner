import { LYING_TYPES } from '../perspective/upright'
import { polygonZoneGeometry } from '../items/zoneDrawing'
import { defaultPattern } from '../lines/styles'
import { hasBallHeight } from '../lines/ballHeight'
import { nextStep, sameStep } from '../lines/steps'
import { clampItemSize, DEFAULT_PLAYER_SIZE, MARKER_LETTERS, MARKER_NUMBERS, NEXT_LETTER_LABEL, NEXT_NUMBER_LABEL } from '../items/palette'
import { clampZoneSize, DEFAULT_ZONE_COLOR, DEFAULT_ZONE_FILL_OPACITY } from '../items/zones'
import type { Item, Line, Scene, Zone } from '../model/types'
import { createId, nextPlayerNumber, nextMarkerValue, nextPlayerLetter, isLine, isZone, currentScene, findElement, normalizeAngle, recorded, editScene, updateItem, updateLine, shift, selection, copyOf, followMoves, type ItemMove, type SetDrill, type GetDrill } from './drillHelpers'
import { useFollowStore } from './followStore'
import type { DrillState } from './drillStore'

/** Inserting, deleting, moving, turning, duplicating and ordering items, lines and zones. */
export function elementActions(set: SetDrill, get: GetDrill): Pick<DrillState, 'moveElements' | 'deleteElements' | 'insertCopies' | 'reorder' | 'addItem' | 'addItems' | 'placeItems' | 'moveItem' | 'rotateItem' | 'addLine' | 'addStrokeLine' | 'moveLine' | 'addZone' | 'addPolygonZone' | 'insertCopy' | 'deleteElement' | 'setItemRotation'> {
  return {
  moveElements: (ids, dx, dy, follow = useFollowStore.getState().on) =>
    set((s) => {
      if (ids.length === 0 || (dx === 0 && dy === 0)) return {}
      const moved = new Set(ids)
      const scenes = editScene(s, (scene) => ({
        items: scene.items.map((i) => (moved.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i)),
        lines: scene.lines.map((l) => (moved.has(l.id) ? { ...l, points: l.points.map((p) => shift(p, dx, dy)) } : l)),
        zones: scene.zones.map((z) => (moved.has(z.id) ? { ...z, x: z.x + dx, y: z.y + dy } : z)),
      }))
      const moves: ItemMove[] = follow
        ? currentScene(s).items.filter((i) => moved.has(i.id)).map((i) => ({ id: i.id, from: { x: i.x, y: i.y }, to: { x: i.x + dx, y: i.y + dy } }))
        : []
      return { ...recorded(s), scenes: followMoves(scenes, s.sceneIndex, moves) }
    }),
  deleteElements: (ids) =>
    set((s) => {
      const gone = new Set(ids.filter((id) => findElement(currentScene(s), id)))
      if (gone.size === 0) return {}
      return {
        ...recorded(s),
        scenes: editScene(s, (scene) => ({
          items: scene.items.filter((i) => !gone.has(i.id)),
          lines: scene.lines.filter((l) => !gone.has(l.id)),
          zones: scene.zones.filter((z) => !gone.has(z.id)),
        })),
        ...selection(s.selectedIds.filter((id) => !gone.has(id))),
      }
    }),
  insertCopies: (elements) => {
    const s = get()
    const items = [...currentScene(s).items]
    const copies = elements.map((element) => {
      const copy = copyOf(element, items)
      if (!isLine(copy) && !isZone(copy)) items.push(copy)
      return copy
    })
    set({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        items: [...scene.items, ...copies.filter((c): c is Item => !isLine(c) && !isZone(c))],
        lines: [...scene.lines, ...copies.filter(isLine)],
        zones: [...scene.zones, ...copies.filter(isZone)],
      })),
      ...selection(copies.map((c) => c.id)),
    })
    return copies.map((c) => c.id)
  },
  reorder: (ids, where) =>
    set((s) => {
      const move = <T extends { id: string }>(list: T[]): T[] => {
        const chosen = list.filter((e) => ids.includes(e.id))
        if (chosen.length === 0) return list
        const rest = list.filter((e) => !ids.includes(e.id))
        return where === 'front' ? [...rest, ...chosen] : [...chosen, ...rest]
      }
      return {
        ...recorded(s),
        scenes: s.scenes.map((scene) => ({
          ...scene,
          items: move(scene.items),
          lines: move(scene.lines),
          zones: move(scene.zones),
        })),
      }
    }),
  addItem: (item, x, y) => get().addItems([{ item, x, y }])[0],
  addItems: (entries, replaceIds = []) => {
    const s = get()
    const gone = new Set(replaceIds)
    const items = currentScene(s).items.filter((i) => !gone.has(i.id))
    const created = entries.map(({ item, x, y }) => {
      const label =
        item.type === 'marker' && (item.label === NEXT_LETTER_LABEL || item.label === NEXT_NUMBER_LABEL)
          ? nextMarkerValue(items, item.label === NEXT_LETTER_LABEL ? MARKER_LETTERS : MARKER_NUMBERS)
          : item.label === NEXT_LETTER_LABEL
          ? nextPlayerLetter(items, item.color, item.shape ?? 'circle', item.type)
          : item.label === NEXT_NUMBER_LABEL
          ? String(nextPlayerNumber(items, item.color, item.shape ?? 'circle', item.type))
          : (item.label ??
            (item.type === 'player' ? String(nextPlayerNumber(items, item.color, item.shape ?? 'circle')) : ''))
      const newItem: Item = {
        id: createId('item'),
        type: item.type,
        x,
        y,
        rotation: item.rotation ?? 0,
        size: clampItemSize(item.size ?? (item.type === 'player' ? DEFAULT_PLAYER_SIZE : 1), item.type),
        shape: item.shape ?? 'circle',
        name: item.name ?? '',
        highlight: item.highlight ?? false,
        color: item.color,
        label,
        ...(item.facing === false ? { facing: false } : {}),
        ...(item.pose ? { pose: item.pose } : {}),
        ...(item.real ? { real: { ...item.real } } : {}),
        ...(item.box ? { box: { ...item.box } } : {}),
        ...(item.lean ? { lean: item.lean } : {}),
        ...(item.view ? { view: item.view } : {}),
        ...(item.symbol ? { symbol: item.symbol } : {}),
        ...(item.kit ? { kit: { ...item.kit } } : {}),
        ...(item.type === 'player' && item.position ? { position: item.position } : {}),
        // New texts, crests and pictures lie on the grass: in 3D they run with the perspective
        // ("▯ Aufrecht" stands them up).
        ...(item.type === 'text' ? { textFlat: true as const } : {}),
        ...(item.type === 'crest' || item.type === 'image' || (item.flat && LYING_TYPES.includes(item.type)) ? { flat: true as const } : {}),
      }
      // Later items of the same call see the earlier ones when numbering.
      items.push(newItem)
      return newItem
    })
    set({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ items: [...scene.items.filter((i) => !gone.has(i.id)), ...created] })),
      ...(gone.size > 0 ? selection(s.selectedIds.filter((id) => !gone.has(id))) : {}),
    })
    return created.map((i) => i.id)
  },
  placeItems: (moves, newScene) =>
    set((s) => {
      if (moves.length === 0) return {}
      const byId = new Map(moves.map((m) => [m.id, m]))
      const moved = (scene: Scene): Scene => ({
        ...scene,
        items: scene.items.map((item) => {
          const m = byId.get(item.id)
          return m ? { ...item, x: m.x, y: m.y, rotation: normalizeAngle(m.rotation) } : item
        }),
      })
      const current = currentScene(s)
      if (!newScene) {
        return { ...recorded(s), scenes: s.scenes.map((scene, i) => (i === s.sceneIndex ? moved(scene) : scene)) }
      }
      // A plain copy (no lines), so only the new places differ from the current scene.
      const scenes = [...s.scenes]
      scenes.splice(s.sceneIndex + 1, 0, moved({ durationMs: current.durationMs, items: current.items, lines: [], zones: current.zones }))
      return { ...recorded(s), scenes, sceneIndex: s.sceneIndex + 1, ...selection([]) }
    }),
  moveItem: (id, x, y, follow = useFollowStore.getState().on) =>
    set((s) => {
      const old = currentScene(s).items.find((i) => i.id === id)
      const scenes = editScene(s, (scene) => ({ items: updateItem(scene.items, id, { x, y }) }))
      const moves: ItemMove[] = follow && old ? [{ id, from: { x: old.x, y: old.y }, to: { x, y } }] : []
      return { ...recorded(s), scenes: followMoves(scenes, s.sceneIndex, moves) }
    }),
  rotateItem: (id, rotation) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        items: updateItem(scene.items, id, { rotation: normalizeAngle(rotation) }),
      })),
    })),
  addLine: (type, start, end, color, style = {}) => get().addStrokeLine(type, [start, end], color, style),
  addStrokeLine: (type, points, color, style = {}) => {
    const line: Line = {
      id: createId('line'),
      type,
      points,
      smooth: true,
      color,
      pattern: style.pattern ?? defaultPattern(type),
      weight: style.weight ?? 'medium',
      step: style.numbered
        ? (style.sameStep ? sameStep : nextStep)(currentScene(get()).lines)
        : null,
      ...(style.head !== undefined ? { head: style.head } : {}),
      ...(style.tail !== undefined && style.tail !== 'none' ? { tail: style.tail } : {}),
      ...(style.height && style.height !== 'flat' && hasBallHeight(type) ? { height: style.height } : {}),
    }
    // A numbered line looks like the numbers already restyled in this scene.
    const styled = currentScene(get()).lines.findLast((l) => l.stepStyle)
    if (line.step !== null && styled?.stepStyle) line.stepStyle = styled.stepStyle
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({ lines: [...scene.lines, line] })),
    }))
    return line.id
  },
  moveLine: (id, dx, dy) =>
    set((s) => ({
      ...recorded(s),
      scenes: editScene(s, (scene) => ({
        lines: updateLine(scene.lines, id, (line) => ({
          ...line,
          points: line.points.map((p) => shift(p, dx, dy)),
        })),
      })),
    })),
  addZone: ({ shape, goals, width, height, corners }, x, y) => {
    const zone: Zone = {
      id: createId('zone'),
      shape,
      x,
      y,
      width: clampZoneSize(width),
      height: clampZoneSize(height),
      goals,
      corners: corners ? corners.map((p) => ({ ...p })) : null,
      rotation: 0,
      color: DEFAULT_ZONE_COLOR,
      fillColor: DEFAULT_ZONE_COLOR,
      fillOpacity: DEFAULT_ZONE_FILL_OPACITY,
      dashed: false,
      label: '',
    }
    set((s) => ({ ...recorded(s), scenes: editScene(s, (scene) => ({ zones: [...scene.zones, zone] })) }))
    return zone.id
  },
  addPolygonZone: (points, { color, rounded }) => {
    const { x, y, width, height, corners } = polygonZoneGeometry(points)
    const zone: Zone = {
      id: createId('zone'),
      shape: 'rect',
      x,
      y,
      width: clampZoneSize(width),
      height: clampZoneSize(height),
      goals: 0,
      corners,
      rotation: 0,
      color,
      fillColor: color,
      fillOpacity: DEFAULT_ZONE_FILL_OPACITY,
      dashed: false,
      label: '',
      ...(rounded ? { rounded: true } : {}),
    }
    set((s) => ({ ...recorded(s), scenes: editScene(s, (scene) => ({ zones: [...scene.zones, zone] })) }))
    return zone.id
  },
  insertCopy: (element) => get().insertCopies([element])[0],
  deleteElement: (id) => get().deleteElements([id]),
  setItemRotation: (id, rotation) =>
    set((s) => ({
      scenes: editScene(s, (scene) => ({
        items: updateItem(scene.items, id, { rotation: normalizeAngle(rotation) }),
      })),
    })),
  }
}
