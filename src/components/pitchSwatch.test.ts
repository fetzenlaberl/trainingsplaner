import { describe, expect, it } from 'vitest'
import { MOW_PATTERNS } from '../field/pitchStyle'
import { swatchBackground } from './pitchSwatch'

describe('swatch of a pitch design', () => {
  it('shows the own pattern of the design, or the chosen one for every color', () => {
    expect(swatchBackground('grass', {}, 'landscape')).toContain('linear-gradient(90deg')
    expect(swatchBackground('grassProAlong', {}, 'landscape')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grassKaro', {}, 'landscape')).toContain('conic-gradient')
    expect(swatchBackground('firGreen', {}, 'landscape')).toBe('#173f26')
    for (const color of ['firGreen', 'grass', 'grey'] as const) expect(swatchBackground(color, { mowing: 'alongWide' }, 'landscape')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grass', { mowing: 'none' }, 'landscape')).toBe('#2f7d32')
  })

  it('turns with the pitch in portrait', () => {
    expect(swatchBackground('grass', { mowing: 'across' }, 'portrait')).toContain('linear-gradient(0deg')
    expect(swatchBackground('grass', { mowing: 'along' }, 'portrait')).toContain('linear-gradient(90deg')
    expect(swatchBackground('grass', { mowPattern: 'diagonal' }, 'portrait')).not.toBe(swatchBackground('grass', { mowPattern: 'diagonal' }, 'landscape'))
  })

  it('has its own picture for every special pattern', () => {
    const pictures = MOW_PATTERNS.map((p) => swatchBackground('grass', { mowing: p.mowing, mowPattern: p.value }, 'landscape'))
    pictures.push(swatchBackground('grass', { mowing: 'across' }, 'landscape'), swatchBackground('grass', { mowing: 'check' }, 'landscape'))
    expect(new Set(pictures).size).toBe(MOW_PATTERNS.length + 2)
  })
})
