import { describe, expect, it } from 'vitest'
import { DEFAULT_FIGURES3D, parseFigures3dSettings } from './figures3dStore'

describe('parseFigures3dSettings', () => {
  it('reads saved settings', () => {
    expect(parseFigures3dSettings('{"light":"flutlicht","size":1.8,"nums":false}')).toEqual({ light: 'flutlicht', size: 1.8, nums: false })
  })

  it('keeps the defaults for missing, broken or unknown values', () => {
    expect(parseFigures3dSettings(null)).toEqual(DEFAULT_FIGURES3D)
    expect(parseFigures3dSettings('kaputt')).toEqual(DEFAULT_FIGURES3D)
    expect(parseFigures3dSettings('{"light":"mond","size":7,"nums":"ja"}')).toEqual(DEFAULT_FIGURES3D)
  })
})
