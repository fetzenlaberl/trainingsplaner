import { describe, expect, it } from 'vitest'
import type { Item, Line, Zone } from '../model/types'
import { alignSelection, distributeSelection, layoutItems, mirrorSelection, repeatSelection, selectionExtent, type Selection } from './arrange'

function item(id: string, x: number, y: number, rotation = 0, type: Item['type'] = 'player'): Item {
  return { id, type, x, y, rotation, size: 1, shape: 'circle', color: '#fff', label: '', name: '', highlight: false }
}

function line(id: string, points: { x: number; y: number }[]): Line {
  return { id, type: 'run', points, smooth: false, color: '#fff', pattern: 'dashed', weight: 'medium', step: null } as unknown as Line
}

function zone(id: string, x: number, y: number, rotation = 0, corners: Zone['corners'] = null): Zone {
  return { id, shape: 'rect', x, y, width: 4, height: 2, rotation, color: '#fff', fillColor: '#fff', fillOpacity: 0, dashed: false, label: '', goals: 0, corners }
}

const sel = (items: Item[], lines: Line[] = [], zones: Zone[] = []): Selection => ({ items, lines, zones })
const pos = (s: Selection) => s.items.map((i) => [i.x, i.y])

describe('align and distribute', () => {
  const s = sel([item('a', 10, 5), item('b', 20, 8), item('c', 40, 2)], [line('l', [{ x: 0, y: 0 }, { x: 4, y: 2 }])])

  it('aligns on the screen axes in landscape', () => {
    const left = alignSelection(s, 'left', 'landscape')
    expect(pos(left)).toEqual([[2, 5], [2, 8], [2, 2]])
    expect(left.lines[0].points).toEqual([{ x: 0, y: 0 }, { x: 4, y: 2 }])
    expect(pos(alignSelection(s, 'top', 'landscape')).map((p) => p[1])).toEqual([1, 1, 1])
  })

  it('aligns along the field width in portrait (screen x = field y)', () => {
    const left = alignSelection(sel([item('a', 10, 5), item('b', 20, 8)]), 'left', 'portrait')
    expect(pos(left)).toEqual([[10, 5], [20, 5]])
    // Top of the screen is the far end of the field (largest x).
    const top = alignSelection(sel([item('a', 10, 5), item('b', 20, 8)]), 'top', 'portrait')
    expect(pos(top)).toEqual([[20, 5], [20, 8]])
  })

  it('spreads evenly between the outermost two', () => {
    const d = distributeSelection(sel([item('a', 0, 0), item('b', 3, 1), item('c', 10, 2)]), 'horizontal', 'landscape')
    expect(pos(d)).toEqual([[0, 0], [5, 1], [10, 2]])
    const two = sel([item('a', 0, 0), item('b', 3, 0)])
    expect(distributeSelection(two, 'horizontal', 'landscape')).toBe(two)
  })
})

describe('mirror', () => {
  it('swaps left and right, turns objects and keeps texts readable', () => {
    const s = sel(
      [item('a', 10, 5, 0), item('b', 20, 5, 45), item('t', 12, 5, 10, 'text')],
      [line('l', [{ x: 10, y: 0 }, { x: 14, y: 0 }])],
      [zone('z', 18, 5, 30, [{ x: 1, y: 2 }])],
    )
    const m = mirrorSelection(s, 'horizontal', 'landscape')
    expect(m.items.map((i) => [i.x, i.rotation])).toEqual([[20, 180], [10, 135], [18, 10]])
    expect(m.lines[0].points).toEqual([{ x: 20, y: 0 }, { x: 16, y: 0 }])
    expect(m.zones[0]).toMatchObject({ x: 12, rotation: 330, corners: [{ x: -1, y: 2 }] })
  })

  it('swaps top and bottom; in portrait left/right is the field width', () => {
    const v = mirrorSelection(sel([item('a', 0, 2, 90), item('b', 0, 6)]), 'vertical', 'landscape')
    expect(v.items.map((i) => [i.y, i.rotation])).toEqual([[6, 270], [2, 0]])
    const p = mirrorSelection(sel([item('a', 0, 2), item('b', 0, 6)]), 'horizontal', 'portrait')
    expect(p.items.map((i) => i.y)).toEqual([6, 2])
  })
})

describe('layout', () => {
  const items = [item('a', 0, 0), item('b', 10, 3), item('c', 4, 9), item('d', 7, 1)]

  it('makes a row around the common centre, keeping the order', () => {
    const row = layoutItems(items, { kind: 'row', axis: 'horizontal', spacing: 2 }, 'landscape')
    const byId = Object.fromEntries(row.map((i) => [i.id, [i.x, i.y]]))
    expect(byId).toEqual({ a: [2.25, 3.25], c: [4.25, 3.25], d: [6.25, 3.25], b: [8.25, 3.25] })
  })

  it('makes a circle with the given diameter and a grid row by row', () => {
    const circle = layoutItems(items, { kind: 'circle', diameter: 10 }, 'landscape')
    for (const i of circle) expect(Math.hypot(i.x - 5.25, i.y - 3.25)).toBeCloseTo(5, 2)
    const grid = layoutItems(items, { kind: 'grid', columns: 2, spacing: 4 }, 'landscape')
    const xs = new Set(grid.map((i) => i.x))
    const ys = new Set(grid.map((i) => i.y))
    expect([xs.size, ys.size]).toEqual([2, 2])
    expect(layoutItems([items[0]], { kind: 'circle', diameter: 10 }, 'landscape')).toEqual([items[0]])
  })
})

describe('repeat and mirrored copies', () => {
  const s = sel([item('a', 10, 5), item('b', 14, 5)], [line('l', [{ x: 10, y: 5 }, { x: 14, y: 5 }])])

  it('measures the selection and moves each copy one more step', () => {
    expect(selectionExtent(s, 'right', 'landscape')).toBe(4)
    const copies = repeatSelection(s, 2, 'right', 9, 'landscape')
    expect(copies.map(pos)).toEqual([
      [[19, 5], [23, 5]],
      [[28, 5], [32, 5]],
    ])
    expect(copies[1].lines[0].points).toEqual([{ x: 28, y: 5 }, { x: 32, y: 5 }])
    // Down on the screen in portrait is towards the goal at x = 0.
    expect(pos(repeatSelection(s, 1, 'down', 3, 'portrait')[0])).toEqual([[7, 5], [11, 5]])
  })

  it('mirrors at the middle of the field instead of the selection', () => {
    const m = mirrorSelection(s, 'horizontal', 'landscape', { x: 52.5, y: 34 })
    expect(pos(m)).toEqual([[95, 5], [91, 5]])
    expect(pos(mirrorSelection(s, 'vertical', 'landscape', { x: 52.5, y: 34 }))).toEqual([[10, 63], [14, 63]])
  })
})
