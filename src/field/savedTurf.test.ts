import { describe, expect, it } from 'vitest'
import { DEFAULT_PITCH_STYLE, withTurf, type OwnTurf, type PitchStyle } from './pitchStyle'
import { savedTurfFrom, savedTurfFromData, showsSavedTurf, withSavedTurf } from './savedTurf'

const LOGO = 'data:image/png;base64,AAAA'
const turf: OwnTurf = { pattern: 'diagonal', light: '#4f8f3a', dark: '#2f6a2b', band: 6, angle: 45, soft: 0.4, contrast: 1, blades: 0.5, patches: 0.5, wear: 0.2 }
const picture = { image: 'img-1', mode: 'mow' as const, x: 52.5, y: 34, size: 30, strength: 0.8 }
const pitch: PitchStyle = { ...withTurf({ ...DEFAULT_PITCH_STYLE, orientation: 'landscape', lighting: 'strong', lightSource: 'left' }, { ...turf, picture }) }
const images = { 'img-1': LOGO, other: 'data:image/png;base64,BBBB' }
const saved = savedTurfFrom(pitch, images, '  Heim  platz ', 't1', 5)

describe('saved turfs', () => {
  it('takes turf, picture and light along, but nothing of the drill', () => {
    expect(saved).toEqual({ id: 't1', name: 'Heim platz', turf: { ...turf, picture: { ...picture, image: 'saved' } }, image: LOGO, lighting: 'strong', lightSource: 'left', createdAt: 5, updatedAt: 5 })
    // Also a usual design can be saved; a picture that is missing is left out
    expect(savedTurfFrom({ ...DEFAULT_PITCH_STYLE, color: 'grassPro' }, {}, 'x', 'a', 1).turf.pattern).toBe('across')
    expect(savedTurfFrom(pitch, {}, 'x', 'a', 1).turf.picture).toBeUndefined()
  })

  it('puts it on another drill with the picture id of that drill', () => {
    const blue: PitchStyle = { ...DEFAULT_PITCH_STYLE, orientation: 'landscape', color: 'blue', grid: 'thirds', lightKind: 'vignette' }
    const out = withSavedTurf(blue, 'full', saved, 'img-9')
    expect(out.turf).toEqual({ ...turf, picture: { ...picture, image: 'img-9' } })
    expect(out).toMatchObject({ grid: 'thirds', lighting: 'strong', lightSource: 'left' })
    expect(out.lightKind).toBeUndefined()
    // The saved one stays as it was
    expect(saved.turf.picture?.image).toBe('saved')
  })

  it('keeps the picture upright in portrait and on a smaller pitch', () => {
    const portrait: PitchStyle = { ...DEFAULT_PITCH_STYLE, orientation: 'portrait' }
    const turned = withSavedTurf(portrait, 'full', saved, 'a')
    expect(turned.turf?.picture?.turn).toBe(90)
    // Saved in portrait and used in landscape again: back to the start
    const again = savedTurfFrom(turned, { a: LOGO }, 'y', 'b', 1)
    expect(again.portrait).toBe(true)
    expect(withSavedTurf(pitch, 'full', again, 'a').turf?.picture?.turn).toBeUndefined()
    const small = withSavedTurf(pitch, 'futsal', saved, 'a').turf!.picture!
    expect(small).toMatchObject({ x: 20, y: 10, size: 12 })
  })

  it('knows whether it is on the pitch', () => {
    expect(showsSavedTurf(pitch, 'full', images, saved)).toBe(true)
    const small = withSavedTurf(DEFAULT_PITCH_STYLE, 'futsal', saved, 'img-1')
    expect(showsSavedTurf(small, 'futsal', images, saved)).toBe(true)
    expect(showsSavedTurf(withTurf(pitch, { ...pitch.turf!, wear: 0.5 }), 'full', images, saved)).toBe(false)
    expect(showsSavedTurf({ ...pitch, lighting: 'none' }, 'full', images, saved)).toBe(false)
    expect(showsSavedTurf(pitch, 'full', { 'img-1': images.other }, saved)).toBe(false)
    expect(showsSavedTurf(DEFAULT_PITCH_STYLE, 'full', images, saved)).toBe(false)
  })

  it('reads its own data back and leaves out broken records', () => {
    expect(savedTurfFromData(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    for (const bad of [null, 'x', { ...saved, id: '' }, { ...saved, name: ' ' }, { ...saved, turf: { pattern: 'x' } }, { ...saved, updatedAt: 'now' }]) expect(savedTurfFromData(bad)).toBeNull()
    // Without its picture the turf itself stays
    expect(savedTurfFromData({ ...saved, image: 'https://example.org/logo.png' })).toEqual({ ...saved, image: undefined, turf })
  })
})
