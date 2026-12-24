import { expect, it } from 'vitest'
import type { Item, Line, Zone } from '../model/types'
import { cropArea, type Drawn } from './cropArea'

const FIELD = { x: -3, y: -3, width: 111, height: 74 }
const item = (x: number, y: number, more = {}) => ({ id: `${x}-${y}`, type: 'player', x, y, size: 1, label: '', name: '', rotation: 0, ...more }) as Item
const line = (points: { x: number; y: number }[], more = {}) => ({ id: 'l', type: 'run', points, smooth: false, ...more }) as Line
const zone = (x: number, y: number, width: number, height: number, more = {}) => ({ id: 'z', shape: 'rect', x, y, width, height, rotation: 0, corners: null, ...more }) as Zone
const scene = (items: Item[], lines: Line[] = [], zones: Zone[] = []): Drawn => ({ items, lines, zones })
const crop = (scenes: Drawn[], orientation: 'landscape' | 'portrait' = 'landscape') => cropArea(scenes, FIELD, orientation, () => 5)

it('shows everything drawn, in all scenes', () => {
  const c = crop([scene([item(40, 30)], [line([{ x: 40, y: 30 }, { x: 60, y: 20 }])]), scene([item(62, 35)], [], [zone(50, 40, 10, 10)])])!
  expect(c.x).toBeLessThan(38)
  expect(c.x + c.width).toBeGreaterThan(64)
  expect(c.y).toBeLessThan(20)
  expect(c.y + c.height).toBeGreaterThan(45)
  expect(c.width).toBeLessThan(50)
})

it('stays inside the field, also in a corner, with a sensible shape', () => {
  for (const [x, y] of [[0, 0], [105, 68], [50, 0]]) {
    const c = crop([scene([item(x, y)])])!
    expect(c.x).toBeGreaterThanOrEqual(FIELD.x)
    expect(c.y).toBeGreaterThanOrEqual(FIELD.y)
    expect(c.x + c.width).toBeLessThanOrEqual(FIELD.x + FIELD.width)
    expect(c.y + c.height).toBeLessThanOrEqual(FIELD.y + FIELD.height)
    expect(c.width / c.height).toBeCloseTo(1)
  }
  const wide = crop([scene([item(10, 30), item(70, 30)])])!
  expect(wide.width / wide.height).toBeCloseTo(16 / 9)
})

it('turns with an upright field', () => {
  const c = crop([scene([item(20, 10)])], 'portrait')!
  expect(c.x + c.width / 2).toBeCloseTo(10)
  expect(c.y + c.height / 2).toBeCloseTo(-20)
})

it('counts bends, texts and turned zones, but not fixed markings', () => {
  const bend = crop([scene([], [line([{ x: 40, y: 30 }, { x: 45, y: 10 }, { x: 50, y: 30 }], { smooth: true })])])!
  expect(bend.y).toBeLessThan(10)
  const text = crop([scene([item(50, 30, { type: 'textbox', size: 2 })])])!
  expect(text.width).toBeGreaterThanOrEqual(20)
  const turned = crop([scene([], [], [zone(50, 34, 30, 4, { rotation: 90 })])])!
  expect(turned.height).toBeGreaterThanOrEqual(30)
  const fixed = crop([scene([item(20, 20)], [line([{ x: 0, y: 0 }, { x: 105, y: 68 }], { locked: true })], [zone(52, 34, 105, 68, { locked: true })])])
  expect(fixed!.width).toBeLessThan(20)
})

it('gives nothing for an empty field or a drill over the whole field', () => {
  expect(crop([scene([])])).toBeNull()
  expect(crop([scene([item(2, 2), item(103, 66)])])).toBeNull()
})
