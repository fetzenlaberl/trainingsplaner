import { describe, expect, it } from 'vitest'
import { newPage, pageSize, type BoardPage } from './board'
import { type BoardSymbol } from './elements'
import { formationSlots, LINEUP_FORMATIONS, lineupElements } from './lineup'

let n = 0
const id = () => `e${n++}`
const symbols = (page: BoardPage, formation: string, opponent: string | null) => lineupElements(page, { formation, opponent }, id) as BoardSymbol[]

describe('line-ups', () => {
  it('spreads small formations into lines behind a keeper', () => {
    expect(formationSlots('2-3-1')).toHaveLength(7)
    expect(formationSlots('4-4-2')).toHaveLength(11)
    for (const size of [9, 7, 5] as const) for (const f of LINEUP_FORMATIONS[size]) expect(formationSlots(f)).toHaveLength(size)
  })

  it('puts the own team in the left half and the opponent in the right half', () => {
    const page = newPage({ kind: 'pitch', fieldType: 'full', color: 'grass' })
    const all = symbols(page, '4-3-3', '4-4-2')
    expect(all).toHaveLength(22)
    const { width } = pageSize('landscape')
    const red = all.filter((s) => s.symbol === 'player-red')
    const blue = all.filter((s) => s.symbol === 'player-blue')
    expect(red).toHaveLength(10)
    expect(red.every((s) => s.x < width / 2)).toBe(true)
    expect(blue.every((s) => s.x > width / 2)).toBe(true)
    expect(all.filter((s) => s.symbol === 'keeper').map((s) => s.color)).toEqual(['#facc15', '#16a34a'])
    expect(red.map((s) => s.label)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
  })

  it('stays on the page for portrait pages, half fields and paper', () => {
    const pages = [
      newPage({ kind: 'pitch', fieldType: 'full', color: 'grass' }, 'portrait'),
      newPage({ kind: 'pitch', fieldType: 'half', color: 'grass' }),
      newPage({ kind: 'grid' }),
    ]
    for (const page of pages) {
      const { width, height } = pageSize(page.orientation)
      for (const s of symbols(page, '3-3-2', '3-3-2')) {
        expect(s.x).toBeGreaterThan(0)
        expect(s.x).toBeLessThan(width)
        expect(s.y).toBeGreaterThan(0)
        expect(s.y).toBeLessThan(height)
      }
    }
  })
})
