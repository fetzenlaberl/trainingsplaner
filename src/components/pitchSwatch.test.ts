import { describe, expect, it } from 'vitest'
import { swatchBackground } from './pitchSwatch'

describe('swatch of a pitch design', () => {
  it('shows the own pattern of the design, or the chosen one for every color', () => {
    expect(swatchBackground('grass', undefined, 'landscape')).toContain('linear-gradient(90deg')
    expect(swatchBackground('grassProAlong', undefined, 'landscape')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grassKaro', undefined, 'landscape')).toContain('conic-gradient')
    expect(swatchBackground('firGreen', undefined, 'landscape')).toBe('#173f26')
    for (const color of ['firGreen', 'grass', 'grey'] as const) expect(swatchBackground(color, 'alongWide', 'landscape')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grass', 'none', 'landscape')).toBe('#2f7d32')
  })

  it('turns with the pitch in portrait', () => {
    expect(swatchBackground('grass', 'across', 'portrait')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grass', 'along', 'portrait')).toContain('linear-gradient(90deg')
  })
})
