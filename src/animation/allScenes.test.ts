import { describe, expect, it } from 'vitest'
import type { Item, Line, Scene, Zone } from '../model/types'
import { applyLookToAllScenes, idsInOtherScenes } from './allScenes'

const item = (x: number, extra: Partial<Item> = {}): Item => ({
  id: 'p', type: 'player', x, y: x, rotation: x, size: 1, shape: 'circle', color: '#fff', label: '7', name: '', highlight: false, ...extra,
})
const line = (x: number, extra: Partial<Line> = {}): Line => ({
  id: 'l', type: 'run', points: [{ x, y: 0 }, { x: x + 5, y: 0 }], smooth: true, color: '#fff', pattern: 'dashed', weight: 'thin', step: x, ...extra,
})
const zone = (x: number, extra: Partial<Zone> = {}): Zone => ({
  id: 'z', shape: 'rect', x, y: x, width: 10, height: 10, rotation: 0, color: '#fff', fillColor: '#fff', fillOpacity: 0, dashed: false, label: '', goals: 0, corners: null, ...extra,
})
const scene = (items: Item[], lines: Line[] = [], zones: Zone[] = []): Scene => ({ durationMs: 2000, items, lines, zones })

describe('applyLookToAllScenes', () => {
  it('copies the look of a free line but keeps its waypoints and step per scene', () => {
    const scenes = [scene([], [line(1)]), scene([], [line(20, { type: 'pass', weight: 'thick', head: 'dot' })])]
    const result = applyLookToAllScenes(scenes, 1, ['l'])
    expect(result[0].lines[0]).toMatchObject({ type: 'pass', weight: 'thick', head: 'dot', step: 1 })
    expect(result[0].lines[0].points).toEqual(scenes[0].lines[0].points)
    expect(result[1]).toBe(scenes[1])
  })

  it('copies a fixed line completely, including its place', () => {
    const scenes = [scene([], [line(1, { locked: true })]), scene([], [line(20, { locked: true, color: '#f00' })])]
    const result = applyLookToAllScenes(scenes, 1, ['l'])
    expect(result[0].lines[0]).toEqual(scenes[1].lines[0])
  })

  it('keeps the position and rotation of free items, copies shape and pose', () => {
    const scenes = [scene([item(1)]), scene([item(9, { shape: 'triangle', facing: false })])]
    const result = applyLookToAllScenes(scenes, 1, ['p'])
    expect(result[0].items[0]).toMatchObject({ x: 1, y: 1, rotation: 1, shape: 'triangle', facing: false })
  })

  it('copies a fixed zone completely and leaves other elements alone', () => {
    const other = { ...zone(3), id: 'other' }
    const scenes = [scene([], [], [zone(1, { locked: true }), other]), scene([], [], [zone(5, { locked: true, width: 30 })])]
    const result = applyLookToAllScenes(scenes, 1, ['z'])
    expect(result[0].zones[0]).toEqual(scenes[1].zones[0])
    expect(result[0].zones[1]).toBe(other)
  })
})

describe('idsInOtherScenes', () => {
  it('lists only ids that also exist in another scene', () => {
    const scenes = [scene([item(1)]), scene([item(2), { ...item(3), id: 'new' }])]
    expect(idsInOtherScenes(scenes, 1, ['p', 'new'])).toEqual(['p'])
  })
})
