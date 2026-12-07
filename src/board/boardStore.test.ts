import { beforeEach, describe, expect, it } from 'vitest'
import { newNotebook } from './board'
import { useBoardStore } from './boardStore'

const store = () => useBoardStore.getState()
const page = () => store().notebook!.pages[store().pageIndex]
const line = { tool: 'pen' as const, color: '#111827', width: 4, points: [0, 0, 1, 50, 50, 1] }

beforeEach(() => store().open(newNotebook('Heft', 1)))

describe('drawing board store', () => {
  it('adds and erases strokes with undo and redo', () => {
    store().addStroke(line)
    store().addStroke({ ...line, color: '#dc2626' })
    expect(page().strokes).toHaveLength(2)
    const before = store().notebook!.pages
    store().eraseStrokes([page().strokes[0].id], before)
    expect(page().strokes.map((s) => s.color)).toEqual(['#dc2626'])
    store().undo()
    expect(page().strokes).toHaveLength(2)
    store().redo()
    expect(page().strokes).toHaveLength(1)
    expect(store().revision).toBeGreaterThan(0)
  })

  it('adds pages like the current one, moves and deletes them, keeps at least one', () => {
    store().setBackground({ kind: 'grid' })
    store().addPage()
    expect(store().notebook!.pages).toHaveLength(2)
    expect(store().pageIndex).toBe(1)
    expect(page().background).toEqual({ kind: 'grid' })
    store().addPage({ kind: 'lined' }, 'portrait')
    expect(page()).toMatchObject({ background: { kind: 'lined' }, orientation: 'portrait' })
    store().movePage(2, 0)
    expect(store().notebook!.pages[0].background).toEqual({ kind: 'lined' })
    store().deletePage(0)
    store().deletePage(0)
    store().deletePage(0)
    expect(store().notebook!.pages).toHaveLength(1)
  })

  it('duplicates a page with new ids and clears a page', () => {
    store().addStroke(line)
    store().duplicatePage()
    const [a, b] = store().notebook!.pages
    expect(b.strokes).toHaveLength(1)
    expect(b.id).not.toBe(a.id)
    expect(b.strokes[0].id).not.toBe(a.strokes[0].id)
    store().clearPage()
    expect(page().strokes).toHaveLength(0)
  })

  it('stores a thumbnail without an undo step', () => {
    const rev = store().revision
    store().setThumbnail(page().id, 'data:image/jpeg;base64,xx')
    expect(page().thumbnail).toBe('data:image/jpeg;base64,xx')
    expect(store().past).toHaveLength(0)
    expect(store().revision).toBe(rev)
  })
})

describe('lasso actions', () => {
  it('moves, recolors and duplicates selected strokes as undo steps', () => {
    store().addStroke(line)
    const id = page().strokes[0].id
    store().setSelection([id])
    store().moveStrokes([id], 10, -5)
    expect(page().strokes[0].points).toEqual([10, -5, 1, 60, 45, 1])
    store().recolorStrokes([id], '#dc2626')
    expect(page().strokes[0].color).toBe('#dc2626')
    store().duplicateStrokes([id])
    expect(page().strokes).toHaveLength(2)
    expect(store().selection).toEqual([page().strokes[1].id])
    store().undo()
    expect(page().strokes).toHaveLength(1)
    expect(store().selection).toEqual([])
  })

  it('clears the selection when the page changes or the tool is not the lasso', () => {
    store().addStroke(line)
    store().setSelection([page().strokes[0].id])
    store().addPage()
    expect(store().selection).toEqual([])
    store().setPageIndex(0)
    store().setSelection([page().strokes[0].id])
    store().setSettings({ tool: 'pen' })
    expect(store().selection).toEqual([])
  })
})
