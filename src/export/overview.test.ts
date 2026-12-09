import { describe, expect, it } from 'vitest'
import { cellLayout, overviewCells, overviewPages } from './overview'

describe('overview pages', () => {
  it('places 4 drills as 2 × 2 and 6 as 2 × 3 inside the margins, row by row', () => {
    const four = overviewCells(4)
    expect(four).toHaveLength(4)
    expect(four[1].x).toBeGreaterThan(four[0].x)
    expect(four[2].y).toBeGreaterThan(four[0].y)
    expect(four[3].x + four[3].width).toBeCloseTo(198)
    const six = overviewCells(6)
    expect(six[5].y + six[5].height).toBeCloseTo(297 - 12 - 6)
    expect(six[0].height).toBeLessThan(four[0].height)
  })

  it('splits drills into pages and keeps the picture to half a cell', () => {
    expect(overviewPages([1, 2, 3, 4, 5], 4)).toEqual([[1, 2, 3, 4], [5]])
    expect(overviewPages([], 6)).toEqual([])
    const cell = overviewCells(4)[0]
    const layout = cellLayout(cell, 680, 1050)
    expect(layout.image.height).toBeCloseTo(cell.height / 2)
    expect(layout.text.y + layout.text.maxHeight).toBeCloseTo(cell.y + cell.height)
  })
})
