import { describe, expect, it } from 'vitest'
import { mergeValues } from './recordMerge'

describe('mergeValues', () => {
  it('newer wins for single values, older fills gaps', () => {
    expect(mergeValues({ a: 1, b: 2 }, { a: 9, c: 3 })).toEqual({ a: 1, b: 2, c: 3 })
  })
  it('joins lists with ids and merges equal ids', () => {
    expect(mergeValues({ l: [{ id: 'x', v: 1 }] }, { l: [{ id: 'x', v: 0, w: 2 }, { id: 'y', v: 5 }] })).toEqual({ l: [{ id: 'x', v: 1, w: 2 }, { id: 'y', v: 5 }] })
  })
  it('takes the newer plain list', () => {
    expect(mergeValues({ l: ['a'] }, { l: ['b'] })).toEqual({ l: ['a'] })
  })
})
