import { describe, expect, it } from 'vitest'
import { labelVisibility, placeLabels, type LabelBox } from './labelPlace'

const FIELD = { x0: 0, x1: 105, width: 68 }
const box = (x: number, y: number, more: Partial<LabelBox> = {}): LabelBox => ({ x, y, w: 10, h: 3, ...more })
const free = (a: LabelBox, b: LabelBox) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2

describe('labels on the 3D turf', () => {
  it('leaves free labels alone', () => {
    const boxes = [box(20, 34), box(40, 34), box(20, 40)]
    expect(placeLabels(boxes, FIELD)).toEqual(boxes.map(({ x, y }) => ({ x, y })))
  })

  it('moves the later label across until it is free', () => {
    expect(placeLabels([box(20, 34), box(22, 35)], FIELD)[1]).toEqual({ x: 22, y: expect.closeTo(37.3) })
    expect(placeLabels([box(20, 34), box(22, 33)], FIELD)[1]).toEqual({ x: 22, y: expect.closeTo(30.7) })
  })

  it('moves along the pitch when the text lies across (camera behind the goal)', () => {
    const turned = { w: 3, h: 14 }
    expect(placeLabels([box(20, 34, turned), box(20.5, 34, turned)], FIELD)[1]).toEqual({ x: expect.closeTo(23.3), y: 34 })
  })

  it('keeps many labels at one point apart', () => {
    const boxes = Array.from({ length: 6 }, () => box(20, 34))
    const placed = placeLabels(boxes, FIELD).map((p, i) => ({ ...boxes[i], ...p }))
    placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => expect(free(a, b)).toBe(true)))
  })

  it('keeps fixed labels, also when they come later', () => {
    const [a, b] = placeLabels([box(20, 34), box(20, 34, { fixed: true })], FIELD)
    expect(b).toEqual({ x: 20, y: 34 })
    expect(Math.abs(a.y - 34)).toBeGreaterThanOrEqual(3)
    expect(placeLabels([box(20, 34, { fixed: true }), box(20, 34, { fixed: true })], FIELD)[1]).toEqual({ x: 20, y: 34 })
  })

  it('stays on the visible part of the field', () => {
    const [, b] = placeLabels([box(47, 2, { fixed: true }), box(47, 1.6)], { x0: 0, x1: 52.5, width: 68 })
    expect(b).toEqual({ x: 47, y: expect.closeTo(5.3) })
  })

  it('keeps the name of a zone inside its zone, even if it is not quite free there', () => {
    const [, p] = placeLabels([box(20, 34), box(20, 34.5, { reachX: 2, reachY: 1.5 })], FIELD)
    expect(Math.abs(p.y - 34.5)).toBeLessThanOrEqual(1.5)
    expect(Math.abs(p.x - 20)).toBeLessThanOrEqual(2)
  })

  it('hides labels in a very flat view only', () => {
    expect(labelVisibility(1.9, 40)).toBe(0)
    expect(labelVisibility(40, 85)).toBe(1)
    const half = labelVisibility(10.5, 100)
    expect(half).toBeGreaterThan(0.3)
    expect(half).toBeLessThan(0.7)
  })
})
