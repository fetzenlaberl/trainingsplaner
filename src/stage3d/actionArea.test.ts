import { describe, expect, it } from 'vitest'
import type { Item } from '../model/types'
import { actionArea } from './actionArea'

const item = (id: string, type: Item['type'], x: number, y: number): Item => ({ id, type, x, y, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false })

describe('camera "Nah"', () => {
  it('shows the ways of everything that moves, with room around', () => {
    const keeper = item('k', 'player', 1, 34)
    const area = actionArea([
      { items: [keeper, item('a', 'player', 60, 20), item('b', 'ball', 61, 20), item('c', 'cone', 5, 5)] },
      { items: [keeper, item('a', 'player', 80, 20), item('b', 'ball', 90, 44), item('c', 'cone', 9, 9)] },
    ])
    expect(area).toEqual({ x1: 55, y1: 15, x2: 95, y2: 49 })
  })

  it('shows everybody when nothing moves and does not get too close', () => {
    expect(actionArea([{ items: [item('a', 'coach', 10, 10), item('b', 'player', 40, 10)] }])).toEqual({ x1: 5, y1: 2, x2: 45, y2: 18 })
    expect(actionArea([{ items: [item('a', 'player', 50, 30)] }])).toEqual({ x1: 42, y1: 22, x2: 58, y2: 38 })
    expect(actionArea([{ items: [item('c', 'cone', 5, 5)] }])).toBeNull()
  })
})
