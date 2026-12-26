import { describe, expect, it } from 'vitest'
import { parsePresentationSettings, DEFAULT_PRESENTATION, textFactor } from './devices'
import { presentationAction } from './keys'
import { stepSlide } from './slides'

describe('presentation', () => {
  it('maps remote and keyboard keys', () => {
    expect(presentationAction('ArrowRight')).toBe('next')
    expect(presentationAction('MediaTrackPrevious')).toBe('previous')
    expect(presentationAction('Enter')).toBe('toggle')
    expect(presentationAction('GoBack')).toBe('exit')
    expect(presentationAction('x')).toBeNull()
  })

  it('keeps the slide index inside the list', () => {
    expect(stepSlide(0, 3, -1)).toBe(0)
    expect(stepSlide(2, 3, 1)).toBe(2)
    expect(stepSlide(1, 3, 1)).toBe(2)
    expect(stepSlide(5, 0, 1)).toBe(0)
  })

  it('reads settings safely', () => {
    expect(parsePresentationSettings(null)).toEqual(DEFAULT_PRESENTATION)
    const s = parsePresentationSettings({ device: 'firetv', animate: false, clock: true, points: true, textStep: 9 })
    expect(s).toEqual({ device: 'firetv', animate: false, clock: true, points: true, textStep: 3 })
    expect(parsePresentationSettings({ device: 'toaster' }).device).toBe('laptop')
  })

  it('makes TV text bigger than tablet text', () => {
    expect(textFactor({ ...DEFAULT_PRESENTATION, device: 'appletv' })).toBeGreaterThan(textFactor({ ...DEFAULT_PRESENTATION, device: 'ipad' }))
  })
})
