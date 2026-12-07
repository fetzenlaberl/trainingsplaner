import { describe, expect, it } from 'vitest'
import { addPoint, fitInPage, newNotebook, notebookFromData, pageSize, PAGE_LONG, strokeHit, widthAt, type Stroke } from './board'

const stroke: Stroke = { id: 's1', tool: 'pen', color: '#111827', width: 4, points: [0, 0, 1, 100, 0, 1] }

describe('drawing board', () => {
  it('starts a notebook with one pitch page and knows the A4 page size', () => {
    const nb = newNotebook('Heft', 5)
    expect(nb.pages).toHaveLength(1)
    expect(nb.pages[0].background).toEqual({ kind: 'pitch', fieldType: 'full', color: 'grass' })
    expect(pageSize('landscape').width).toBe(PAGE_LONG)
    expect(pageSize('portrait').height).toBe(PAGE_LONG)
  })

  it('adds points with pressure, skipping tiny steps', () => {
    let p = addPoint([], 10, 10, 0.5)
    p = addPoint(p, 10.2, 10.1, 0.6)
    expect(p).toHaveLength(3)
    p = addPoint(p, 20, 10, 1.4)
    expect(p.slice(3)).toEqual([20, 10, 1])
  })

  it('makes the pen thinner with less pressure, the marker not', () => {
    expect(widthAt(stroke, 1)).toBe(4)
    expect(widthAt(stroke, 0)).toBeCloseTo(1.4)
    expect(widthAt({ tool: 'marker', width: 20 }, 0.1)).toBe(20)
  })

  it('finds strokes under the eraser', () => {
    expect(strokeHit(stroke, 50, 5, 4)).toBe(true)
    expect(strokeHit(stroke, 50, 20, 4)).toBe(false)
    expect(strokeHit({ ...stroke, points: [5, 5, 1] }, 7, 5, 2)).toBe(true)
  })

  it('fits a pitch into the page with a margin', () => {
    const fit = fitInPage({ width: 105, height: 68 }, { width: 1600, height: 1131 })
    expect(fit.scale).toBeCloseTo(1500 / 105)
    expect(fit.x).toBeCloseTo(50)
  })

  it('reads stored notebooks, leaves out broken strokes and rejects broken notebooks', () => {
    const nb = newNotebook('Heft', 1)
    nb.pages[0].strokes = [stroke, { ...stroke, id: 'bad', points: [1, 2] } as Stroke]
    const back = notebookFromData(JSON.parse(JSON.stringify(nb)))!
    expect(back.pages[0].strokes.map((s) => s.id)).toEqual(['s1'])
    expect(notebookFromData({ ...nb, pages: [] })).toBeNull()
    expect(notebookFromData({ id: 1 })).toBeNull()
    expect(notebookFromData({ ...nb, pages: [{ ...nb.pages[0], background: { kind: 'pitch', fieldType: 'moon' } }] })!.pages[0].background).toEqual({ kind: 'pitch', fieldType: 'full', color: 'grass' })
  })
})

describe('lasso', () => {
  it('catches strokes mostly inside the lasso and measures their box', async () => {
    const { strokesInLasso, strokesBounds } = await import('./board')
    const inner: Stroke = { id: 'in', tool: 'pen', color: '#111827', width: 4, points: [20, 20, 1, 40, 40, 1] }
    const outer: Stroke = { ...inner, id: 'out', points: [20, 20, 1, 200, 200, 1, 300, 300, 1] }
    expect(strokesInLasso([inner, outer], [0, 0, 100, 0, 100, 100, 0, 100])).toEqual(['in'])
    expect(strokesBounds([inner])).toEqual({ x: 18, y: 18, width: 24, height: 24 })
    expect(strokesBounds([])).toBeNull()
  })
})

describe('pitch backgrounds', () => {
  it('keeps any pitch color and grid, and drops unknown ones', () => {
    const nb = newNotebook('Heft', 1)
    nb.pages[0].background = { kind: 'pitch', fieldType: 'half', color: 'anthracite', grid: 'thirds' }
    expect(notebookFromData(JSON.parse(JSON.stringify(nb)))!.pages[0].background).toEqual({ kind: 'pitch', fieldType: 'half', color: 'anthracite', grid: 'thirds' })
    const broken = { ...nb, pages: [{ ...nb.pages[0], background: { kind: 'pitch', fieldType: 'full', color: 'pink', grid: 'custom' } }] }
    expect(notebookFromData(broken)!.pages[0].background).toEqual({ kind: 'pitch', fieldType: 'full', color: 'grass' })
  })
})
