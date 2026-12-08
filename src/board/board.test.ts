import { describe, expect, it } from 'vitest'
import { addPoint, backgroundPitches, MAX_PAGE_IMAGE, pageFromTemplate, pageTemplateFromData, templateFromPage, withLayout, withPitch, fitInPage, newNotebook, notebookFromData, pageSize, PAGE_LONG, strokeHit, widthAt, type Stroke } from './board'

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

  it('reads several pitches and line colors, repairs broken ones and changes the layout', () => {
    const nb = notebookFromData({
      id: 'n', title: 'T', createdAt: 1, updatedAt: 1,
      pages: [
        { id: 'p1', strokes: [], background: { kind: 'pitches', layout: 'four', fields: [{ fieldType: 'hall', color: 'wood', lineColor: '#111827' }, { fieldType: 'x', color: 'nope', lineColor: 'red' }] } },
        { id: 'p2', strokes: [], background: { kind: 'pitch', fieldType: 'corridor', color: 'white', lineColor: '#111827' } },
      ],
    })!
    const bg = nb.pages[0].background
    expect(bg.kind).toBe('pitches')
    const fields = backgroundPitches(bg)
    expect(fields).toHaveLength(4)
    expect(fields[0]).toEqual({ fieldType: 'hall', color: 'wood', lineColor: '#111827' })
    expect(fields[1]).toEqual({ fieldType: 'full', color: 'grass' })
    expect(fields[3]).toEqual(fields[0])
    expect(nb.pages[1].background).toEqual({ kind: 'pitch', fieldType: 'corridor', color: 'white', lineColor: '#111827' })

    const two = withLayout(bg, 'stacked')
    expect(backgroundPitches(two)).toEqual(fields.slice(0, 2))
    expect(withLayout(two, 'single')).toEqual({ kind: 'pitch', ...fields[0] })
    expect(backgroundPitches(withPitch(two, 1, { fieldType: 'half', color: 'blue' }))[1]).toEqual({ fieldType: 'half', color: 'blue' })
    expect(withLayout({ kind: 'grid' }, 'four')).toMatchObject({ kind: 'pitches', layout: 'four' })
  })

  it('keeps picture backgrounds and drops broken ones', () => {
    const page = (background: unknown) => notebookFromData({ id: 'n', title: 'T', createdAt: 1, updatedAt: 1, pages: [{ id: 'p', strokes: [], background }] })!.pages[0].background
    expect(page({ kind: 'image', name: 'Taktikblatt', src: 'data:image/jpeg;base64,AAAA' })).toEqual({ kind: 'image', name: 'Taktikblatt', src: 'data:image/jpeg;base64,AAAA' })
    expect(page({ kind: 'image', name: 'x', src: 'https://example.com/a.png' }).kind).toBe('pitch')
    expect(page({ kind: 'image', name: 'x', src: 'data:image/jpeg;base64,' + 'A'.repeat(MAX_PAGE_IMAGE) }).kind).toBe('pitch')
  })

  it('saves a page as a template and makes fresh pages from it', () => {
    const page = { ...newNotebook('H', 1).pages[0], strokes: [stroke], background: { kind: 'grid' as const } }
    const t = templateFromPage(page, '  Taktikblatt  ', 5)
    expect(t).toMatchObject({ name: 'Taktikblatt', createdAt: 5, updatedAt: 5 })
    expect(t.page.id).not.toBe(page.id)
    const a = pageFromTemplate(t)
    const b = pageFromTemplate(t)
    expect(a.id).not.toBe(b.id)
    expect(a.strokes[0].id).not.toBe(b.strokes[0].id)
    expect(a.background).toEqual({ kind: 'grid' })
    expect(pageTemplateFromData(JSON.parse(JSON.stringify(t)))).toEqual(t)
    expect(pageTemplateFromData({ ...t, page: null })).toBeNull()
    expect(templateFromPage(page, '   ', 1).name).toBe('Vorlage')
  })
})


describe('managing notebooks', () => {
  it('copies a notebook with fresh ids and the same content', async () => {
    const { copyNotebook } = await import('./board')
    const nb = newNotebook('Taktik', 1)
    nb.pages[0].strokes.push(stroke)
    const copy = copyNotebook(nb, 9)
    expect(copy.title).toBe('Taktik (Kopie)')
    expect(copy.id).not.toBe(nb.id)
    expect(copy.pages[0].id).not.toBe(nb.pages[0].id)
    expect(copy.pages[0].strokes[0].id).not.toBe('s1')
    expect(copy.pages[0].strokes[0].points).toEqual(stroke.points)
    expect(copy.createdAt).toBe(9)
  })

  it('makes a notebook of ready backgrounds', async () => {
    const { notebookFromBackgrounds } = await import('./board')
    expect(notebookFromBackgrounds('X', [], 1)).toBeNull()
    const nb = notebookFromBackgrounds('  ', [{ background: { kind: 'blank' }, orientation: 'portrait' }, { background: { kind: 'grid' }, orientation: 'landscape' }], 1)!
    expect(nb.title).toBe('Heft')
    expect(nb.pages.map((p) => [p.background.kind, p.orientation])).toEqual([['blank', 'portrait'], ['grid', 'landscape']])
  })
})
