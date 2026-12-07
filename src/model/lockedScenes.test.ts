import { describe, expect, it } from 'vitest'
import { unifyLocked } from './lockedScenes'
import type { Item, Line, Scene, Zone } from './types'

const item = (x: number, locked?: boolean): Item =>
  ({ id: 'i', type: 'cone', x, y: 5, rotation: 0, color: '#f00', label: '', size: 1, ...(locked ? { locked: true } : {}) }) as Item
const line = (x: number, locked?: boolean): Line =>
  ({ id: 'l', type: 'line', points: [{ x, y: 0 }, { x, y: 10 }], smooth: false, color: '#fff', pattern: 'solid', weight: 'thin', step: null, ...(locked ? { locked: true } : {}) }) as Line
const zone = (x: number, locked?: boolean): Zone =>
  ({ id: 'z', shape: 'rect', x, y: 5, width: 4, height: 4, rotation: 0, color: '#fff', fillColor: '#fff', fillOpacity: 0, dashed: false, label: '', goals: 0, corners: null, ...(locked ? { locked: true } : {}) }) as Zone
const scene = (items: Item[], lines: Line[] = [], zones: Zone[] = []): Scene => ({ durationMs: 2000, items, lines, zones })

describe('unifyLocked', () => {
  it('fixes an element in every scene at the place of its first fixed scene', () => {
    const scenes = unifyLocked([scene([item(10)], [line(3)], [zone(7)]), scene([item(20, true)], [line(4, true)], [zone(8, true)]), scene([item(30)], [line(5)], [zone(9)])])
    expect(scenes.map((s) => [s.items[0].locked, s.items[0].x])).toEqual([[true, 20], [true, 20], [true, 20]])
    expect(scenes.map((s) => s.lines[0].points[0].x)).toEqual([4, 4, 4])
    expect(scenes.every((s) => s.lines[0].locked && s.zones[0].locked && s.zones[0].x === 8)).toBe(true)
  })

  it('leaves drills without fixed elements as they are', () => {
    const scenes = [scene([item(10)]), scene([item(20)])]
    expect(unifyLocked(scenes)).toBe(scenes)
  })
})
