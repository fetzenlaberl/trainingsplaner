import { describe, expect, it } from 'vitest'
import { TEXT_BOX_WIDTH, TEXT_SIZE, textExtent, textWrapWidth } from './textExtent'

describe('textExtent', () => {
  it('grows with the letters and wraps long lines', () => {
    expect(textExtent('Hi').height).toBe(TEXT_SIZE)
    expect(textExtent('Hallo').width).toBeGreaterThan(textExtent('Hi').width)
    const long = textExtent('Ein sehr langer Text quer über das Feld')
    expect(long.width).toBe(TEXT_BOX_WIDTH)
    expect(long.height).toBeGreaterThan(TEXT_SIZE)
    expect(textExtent('A\nB').height).toBe(2 * TEXT_SIZE)
  })
})

describe('textWrapWidth', () => {
  it('keeps long single words in one line and widens heavy capitals', () => {
    expect(textWrapWidth('Hi')).toBe(TEXT_BOX_WIDTH)
    const heavy = { textFamily: 'heavy' as const, textCaps: true }
    expect(textWrapWidth('VORBEREITUNG', heavy)).toBeGreaterThan(TEXT_BOX_WIDTH)
    expect(textExtent('VORBEREITUNG', heavy).height).toBe(TEXT_SIZE)
    expect(textExtent('Abc', { textFamily: 'narrow' }).width).toBeLessThan(textExtent('Abc', heavy).width)
    expect(textExtent('Abc', { textSpacing: 0.5 }).width).toBeGreaterThan(textExtent('Abc').width)
  })
})
