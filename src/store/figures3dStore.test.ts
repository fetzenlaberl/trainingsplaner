import { describe, expect, it } from 'vitest'
import { DEFAULT_FIGURES3D, parseFigures3dSettings } from './figures3dStore'

describe('parseFigures3dSettings', () => {
  it('reads saved settings', () => {
    expect(parseFigures3dSettings('{"light":"flutlicht","size":1.8,"nums":false,"turf":"stadium","pattern":"check","marks":false,"markLabels":false,"texts":false}')).toEqual({
      light: 'flutlicht', size: 1.8, nums: false, turf: 'stadium', pattern: 'check', marks: false, markLabels: false, texts: false, faceBall: true,
    })
  })

  it('fills in the turf and marks for settings saved before they existed', () => {
    expect(parseFigures3dSettings('{"light":"abend","size":1,"nums":false}')).toEqual({ ...DEFAULT_FIGURES3D, light: 'abend', size: 1, nums: false })
  })

  it('keeps the defaults for missing, broken or unknown values', () => {
    expect(parseFigures3dSettings(null)).toEqual(DEFAULT_FIGURES3D)
    expect(parseFigures3dSettings('kaputt')).toEqual(DEFAULT_FIGURES3D)
    expect(parseFigures3dSettings('{"light":"mond","size":7,"nums":"ja","turf":"beton","pattern":3,"marks":"aus","markLabels":null,"texts":1}')).toEqual(DEFAULT_FIGURES3D)
  })
})
