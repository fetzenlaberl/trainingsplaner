import { describe, expect, it } from 'vitest'
import { FULL_LAYOUT_MIN_WIDTH, parseLayoutMode, viewportContent } from './layoutMode'

describe('layout mode', () => {
  it('reads the stored choice, unknown values mean automatic', () => {
    expect(parseLayoutMode('phone')).toBe('phone')
    expect(parseLayoutMode('full')).toBe('full')
    expect(parseLayoutMode('tablet')).toBe('auto')
    expect(parseLayoutMode(null)).toBe('auto')
  })

  it('zooms the full layout out on narrow screens only', () => {
    expect(viewportContent('full', 412)).toBe(`width=${FULL_LAYOUT_MIN_WIDTH}`)
    expect(viewportContent('full', 1280)).toBe('width=device-width, initial-scale=1.0')
    expect(viewportContent('auto', 412)).toBe('width=device-width, initial-scale=1.0')
    expect(viewportContent('phone', 412)).toBe('width=device-width, initial-scale=1.0')
  })
})
