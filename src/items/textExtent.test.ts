import { describe, expect, it } from 'vitest'
import { TEXT_BOX_WIDTH, TEXT_SIZE, textExtent } from './textExtent'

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
