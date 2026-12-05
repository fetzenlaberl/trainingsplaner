import { describe, expect, it } from 'vitest'
import { snapToItem } from './snap'
import type { Item } from './types'

const item = (id: string, x: number, y: number, extra: Partial<Item> = {}): Item =>
  ({ id, type: 'player', x, y, rotation: 0, color: '#f00', label: '', size: 1, ...extra }) as Item

describe('snapToItem', () => {
  const radius = () => 1.5

  it('starts a line at the centre of the player under the pointer', () => {
    expect(snapToItem([item('a', 10, 10)], { x: 10.8, y: 9.6 }, radius)).toEqual({ x: 10, y: 10 })
  })

  it('takes the nearest player when two are in reach', () => {
    expect(snapToItem([item('a', 10, 10), item('b', 12, 10)], { x: 11.3, y: 10 }, radius)).toEqual({ x: 12, y: 10 })
  })

  it('ignores fixed items and text boxes, and points outside every item', () => {
    const items = [item('goal', 0, 34, { locked: true }), item('t', 20, 20, { type: 'textbox' })]
    expect(snapToItem(items, { x: 0.5, y: 34 }, radius)).toBeNull()
    expect(snapToItem(items, { x: 20, y: 20 }, radius)).toBeNull()
    expect(snapToItem([item('a', 10, 10)], { x: 14, y: 10 }, radius)).toBeNull()
  })
})
