import { describe, expect, it } from 'vitest'
import { BALL_LOOK_STYLES, ballLookOf } from './ballLooks'
import { BALL_STYLES } from './palette'
import { PITCH_COLORS, PITCH_COLOR_ORDER, displayColor, isLightPitch, ON_WHITE_PITCH_COLOR } from '../field/pitchStyle'

describe('ball designs of the tip game', () => {
  it('knows eras and logos, nothing else', () => {
    expect(ballLookOf('ball:ballRag')).toBe('ballRag')
    expect(ballLookOf('ball:logo08')).toBe('logo08')
    expect(ballLookOf('ball:unknown')).toBeNull()
    expect(ballLookOf('#ffffff')).toBeNull()
    expect(ballLookOf('training')).toBeNull()
  })
  it('lists all of them in the ball picker, after the old designs', () => {
    expect(BALL_LOOK_STYLES).toHaveLength(16)
    expect(BALL_STYLES.slice(0, 5).map((s) => s.value)).toContain('training')
    for (const s of BALL_LOOK_STYLES) expect(BALL_STYLES).toContainEqual(s)
  })
})

describe('paper pitch designs', () => {
  const paper = PITCH_COLOR_ORDER.filter((c) => c.startsWith('paper'))
  it('has five designs with a paper texture and dark markings', () => {
    expect(paper).toHaveLength(5)
    for (const c of paper) {
      expect(PITCH_COLORS[c].texture).toMatch(/^paper/)
      expect(PITCH_COLORS[c].line).toBe('#3b3429')
      expect(isLightPitch(c)).toBe(true)
    }
  })
  it('draws white elements dark on paper', () => {
    expect(displayColor('#ffffff', 'paperGrid')).toBe(ON_WHITE_PITCH_COLOR)
    expect(displayColor('#dc2626', 'paperGrid')).toBe('#dc2626')
  })
})
