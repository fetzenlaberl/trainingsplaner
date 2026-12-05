import { describe, expect, it } from 'vitest'
import type { Item, Line, Scene } from '../model/types'
import { ghostOpacity, ghostsFor } from './ghosts'

const item = (id: string, x: number, extra: Partial<Item> = {}): Item => ({
  id, type: 'player', x, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: '', name: '', highlight: true, ...extra,
})
const line = (id: string, extra: Partial<Line> = {}): Line => ({
  id, type: 'run', points: [{ x: 0, y: 0 }, { x: 5, y: 0 }], smooth: true, color: '#fff', pattern: 'dashed', weight: 'thin', step: null, ...extra,
})
const scene = (items: Item[], lines: Line[] = []): Scene => ({ durationMs: 2000, items, lines, zones: [] })

describe('ghostOpacity', () => {
  it('rises evenly up to the current scene', () => {
    expect([0, 1, 2].map((i) => ghostOpacity(i, 3))).toEqual([0.25, 0.5, 0.75])
    expect(ghostOpacity(0, 1)).toBe(0.5)
  })
})

describe('ghostsFor', () => {
  it('shows nothing in the first scene', () => {
    expect(ghostsFor([scene([item('p', 0)])], 0)).toEqual({ items: [], lines: [] })
  })

  it('shows moved items and free lines of earlier scenes, faded', () => {
    const scenes = [
      scene([item('p', 0), item('c', 9), item('g', 3, { locked: true })], [line('a'), line('m', { locked: true }), line('h', { alpha: 0.5 })]),
      scene([item('p', 10), item('c', 9), item('g', 3, { locked: true })], [line('b')]),
      scene([item('p', 20), item('c', 9), item('g', 3, { locked: true })]),
    ]
    const ghosts = ghostsFor(scenes, 2)
    expect(ghosts.items.map((g) => [g.id, g.x, g.opacity, g.highlight])).toEqual([
      ['ghost-0-p', 0, 1 / 3, false],
      ['ghost-1-p', 10, 2 / 3, false],
    ])
    expect(ghosts.lines.map((l) => [l.id, l.alpha])).toEqual([
      ['ghost-0-a', 0.33],
      ['ghost-0-h', 0.17],
      ['ghost-1-b', 0.67],
    ])
  })
})
