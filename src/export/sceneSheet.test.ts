import { describe, expect, it } from 'vitest'
import { SCENE_SHEET, sceneRows, sceneSheetLayout } from './sceneSheet'

const bottom = SCENE_SHEET.height - SCENE_SHEET.margin

describe('"Ablauf in Bildern" pages', () => {
  it('shows every scene once, at most 6 per page, inside the margins and without overlap', () => {
    for (const ratio of [0.65, 1, 1.5, 2.4])
      for (const count of [2, 3, 6, 7, 13]) {
        const { pages } = sceneSheetLayout(count, ratio, 0)
        expect(pages.map((p) => p.first)).toEqual(Array.from({ length: Math.ceil(count / 6) }, (_, i) => i * 6))
        expect(pages.reduce((n, p) => n + p.pictures.length, 0)).toBe(count)
        for (const { pictures } of pages)
          for (const [i, b] of pictures.entries()) {
            expect(b.width / b.height).toBeCloseTo(ratio)
            expect(b.x).toBeGreaterThanOrEqual(SCENE_SHEET.margin - 0.01)
            expect(b.x + b.width).toBeLessThanOrEqual(SCENE_SHEET.width - SCENE_SHEET.margin + 0.01)
            expect(b.y + b.height + 10).toBeLessThanOrEqual(bottom + 0.01)
            for (const o of pictures.slice(i + 1)) expect(o.x >= b.x + b.width || o.y >= b.y + b.height + 10).toBe(true)
          }
      }
  })

  it('puts a short description below the pictures and a long one on a new page', () => {
    const short = sceneSheetLayout(4, 1.5, 40).text!
    expect(short.newPage).toBe(false)
    expect(short.maxHeight).toBeGreaterThanOrEqual(40)
    const long = sceneSheetLayout(6, 1.5, 200).text!
    expect(long.newPage).toBe(true)
    expect(long.maxHeight).toBeGreaterThan(200)
    expect(sceneSheetLayout(4, 1.5, 0).text).toBeNull()
  })
})

describe('pictures in rows (home programme)', () => {
  it('shows every scene once inside the width, also for portrait fields', () => {
    for (const ratio of [0.65, 1, 1.5])
      for (const count of [2, 3, 4, 5, 7]) {
        const rows = sceneRows(count, ratio, 182)
        expect(rows.flatMap((r) => r.pictures)).toHaveLength(count)
        for (const { height, pictures } of rows)
          for (const [i, b] of pictures.entries()) {
            expect(b.width / b.height).toBeCloseTo(ratio)
            expect(b.height + 10).toBeCloseTo(height)
            expect(b.x + b.width).toBeLessThanOrEqual(182.01)
            if (i > 0) expect(b.x).toBeGreaterThan(pictures[i - 1].x + pictures[i - 1].width)
          }
      }
    expect(sceneRows(4, 1.5, 182).map((r) => r.pictures.length)).toEqual([2, 2])
    expect(sceneRows(5, 1.5, 182).map((r) => r.pictures.length)).toEqual([3, 2])
  })
})
