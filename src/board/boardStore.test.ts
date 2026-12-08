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
    store().eraseMarks([page().strokes[0].id], before)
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

  it('inserts imported pages after the current one in one undo step', () => {
    store().addPage({ kind: 'grid' })
    useBoardStore.setState({ pageIndex: 0 })
    const img = (n: number) => ({ background: { kind: 'image' as const, name: `S${n}`, src: `data:image/jpeg;base64,${n}` }, orientation: 'portrait' as const })
    store().addPages([img(1), img(2)])
    const pages = store().notebook!.pages
    expect(pages.map((p) => (p.background.kind === 'image' ? p.background.name : p.background.kind))).toEqual(['pitch', 'S1', 'S2', 'grid'])
    expect(store().pageIndex).toBe(1)
    expect(page().orientation).toBe('portrait')
    store().undo()
    expect(store().notebook!.pages).toHaveLength(2)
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
    store().moveMarks([id], 10, -5)
    expect(page().strokes[0].points).toEqual([10, -5, 1, 60, 45, 1])
    store().recolorMarks([id], '#dc2626')
    expect(page().strokes[0].color).toBe('#dc2626')
    store().duplicateMarks([id])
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

describe('texts and symbols', () => {
  it('adds, edits, moves, copies, resizes and erases elements', () => {
    store().addElement({ id: 't1', kind: 'text', x: 10, y: 10, text: 'Hallo', color: '#111827', size: 44, bold: true })
    store().addElement({ id: 's1', kind: 'symbol', symbol: 'ball', x: 50, y: 50, color: '#ffffff', label: '', size: 1 })
    store().setText('t1', 'Abwehr')
    expect(page().elements[0]).toMatchObject({ text: 'Abwehr' })
    store().moveMarks(['s1'], 5, 5)
    expect(page().elements[1]).toMatchObject({ x: 55, y: 55 })
    store().resizeMarks(['t1', 's1'], 2)
    expect(page().elements.map((e) => e.size)).toEqual([88, 2])
    store().duplicateMarks(['s1'])
    expect(page().elements).toHaveLength(3)
    store().eraseMarks([store().selection[0]])
    expect(page().elements).toHaveLength(2)
    store().setText('t1', '   ')
    expect(page().elements.map((e) => e.id)).toEqual(['s1'])
    store().clearPage()
    expect(page().elements).toHaveLength(0)
  })
})

describe('tactics board', () => {
  it('clears the drawing but keeps symbols, and replaces players with a new line-up', () => {
    store().addStroke(line)
    store().addElement({ id: 't', kind: 'text', x: 1, y: 1, text: 'x', color: '#111827', size: 44, bold: false })
    store().addElement({ id: 'p', kind: 'symbol', symbol: 'player-red', x: 5, y: 5, color: '#dc2626', label: '1', size: 1 })
    store().addElement({ id: 'c', kind: 'symbol', symbol: 'cone', x: 9, y: 9, color: '#f97316', label: '', size: 1 })
    store().clearPage(true)
    expect(page().strokes).toHaveLength(0)
    expect(page().elements.map((e) => e.id)).toEqual(['p', 'c'])
    store().placeLineup([{ id: 'n', kind: 'symbol', symbol: 'keeper', x: 0, y: 0, color: '#facc15', label: 'TM', size: 1 }], true)
    expect(page().elements.map((e) => e.id)).toEqual(['c', 'n'])
    store().placeLineup([{ id: 'm', kind: 'symbol', symbol: 'player-blue', x: 0, y: 0, color: '#2563eb', label: '1', size: 1 }], false)
    expect(page().elements).toHaveLength(3)
    store().clearPage()
    expect(page().elements).toHaveLength(0)
  })
})
