import { describe, expect, it } from 'vitest'
import { MAX_UNDO, pushStep, restore, type UndoStep } from './tipUndo'
import type { TipGame } from './tipGame'

const g = (id: string, name: string) => ({ id, name }) as unknown as TipGame
const step = (id: string, before: TipGame | null, after: TipGame | null, at: number): UndoStep => ({ id, before, after, at })

describe('pushStep', () => {
  it('merges quick changes of the same tip game', () => {
    let s = pushStep([], step('a', g('a', '1'), g('a', '2'), 0))
    s = pushStep(s, step('a', g('a', '2'), g('a', '3'), 500))
    expect(s).toHaveLength(1)
    expect(s[0].before).toEqual(g('a', '1'))
    expect(s[0].after).toEqual(g('a', '3'))
  })
  it('keeps separate steps apart', () => {
    let s = pushStep([], step('a', g('a', '1'), g('a', '2'), 0))
    s = pushStep(s, step('a', g('a', '2'), g('a', '3'), 500), true)
    s = pushStep(s, step('a', g('a', '3'), g('a', '4'), 5000))
    s = pushStep(s, step('b', g('b', '1'), g('b', '2'), 5100))
    expect(s).toHaveLength(4)
  })
  it('never merges creating or deleting', () => {
    let s = pushStep([], step('a', null, g('a', '1'), 0))
    s = pushStep(s, step('a', g('a', '1'), null, 100))
    expect(s).toHaveLength(2)
  })
  it('keeps only the last steps', () => {
    let s: UndoStep[] = []
    for (let i = 0; i < MAX_UNDO + 5; i++) s = pushStep(s, step('a', g('a', `${i}`), g('a', `${i + 1}`), i * 10000))
    expect(s).toHaveLength(MAX_UNDO)
    expect(s[0].before).toEqual(g('a', '5'))
  })
})

describe('restore', () => {
  it('replaces, re-adds and removes a tip game', () => {
    const games = [g('a', '1'), g('b', '1')]
    expect(restore(games, 'a', g('a', '0'))).toEqual([g('a', '0'), g('b', '1')])
    expect(restore(games, 'c', g('c', '1'))).toEqual([g('c', '1'), ...games])
    expect(restore(games, 'a', null)).toEqual([g('b', '1')])
  })
})
