import { describe, expect, it } from 'vitest'
import { canBeMono, grayBox, toGray } from './mono'

describe('black and white', () => {
  it('turns colors into greys of the same brightness', () => {
    expect(toGray('#ffffff')).toBe('#ffffff')
    expect(toGray('#000')).toBe('#000000')
    expect(toGray('#dc2626')).toBe('#4d4d4d')
    expect(toGray('#facc15')).toBe('#c9c9c9')
    expect(toGray('rgba(220,38,38,0.5)')).toBe('rgba(77,77,77,0.5)')
    expect(toGray('linear-gradient(red, blue)')).toBe('linear-gradient(red, blue)')
    expect(toGray(undefined)).toBeUndefined()
  })

  it('knows which objects can be black and white and greys a text box', () => {
    expect(['text', 'textbox', 'crest', 'image', 'player'].map(canBeMono)).toEqual([true, true, true, true, false])
    expect(grayBox({ border: '#2563eb', textColor: '#16a34a' })).toEqual({ border: '#606060', textColor: '#7f7f7f' })
    expect(grayBox(undefined)).toBeUndefined()
  })
})
