import { describe, expect, it } from 'vitest'
import { HOLD_END_MS, HOLD_START_MS, VIDEO_FPS } from '../video/plan'
import { figureFrameTimes, pictureSize } from './framePlan'

describe('3D figure video frames', () => {
  const holdStart = (HOLD_START_MS / 1000) * VIDEO_FPS
  const holdEnd = (HOLD_END_MS / 1000) * VIDEO_FPS

  it('holds still at the start and the end and plays the whole motion in between', () => {
    const times = figureFrameTimes(3000, 1)
    expect(times.slice(0, holdStart).every((t) => t === 0)).toBe(true)
    expect(times.slice(-holdEnd).every((t) => t === 3000)).toBe(true)
    // 3 s at 30 fps: 90 steps plus the first frame
    expect(times.length).toBe(holdStart + 91 + holdEnd)
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThanOrEqual(times[i - 1])
  })

  it('follows the playback speed', () => {
    const slow = figureFrameTimes(3000, 0.5).length - holdStart - holdEnd
    const fast = figureFrameTimes(3000, 2).length - holdStart - holdEnd
    expect(slow).toBe(181)
    expect(fast).toBe(46)
    expect(figureFrameTimes(3000, 2)[holdStart + 1]).toBeCloseTo((1000 / VIDEO_FPS) * 2)
  })

  it('ends exactly at the end of the motion (outro included)', () => {
    const times = figureFrameTimes(4100, 1)
    expect(times[times.length - holdEnd - 1]).toBe(4100)
    expect(Math.max(...times)).toBe(4100)
  })

  it('copes with no motion and a wrong speed', () => {
    expect(figureFrameTimes(0, 1)).toEqual(new Array(holdStart + 1 + holdEnd).fill(0))
    expect(figureFrameTimes(1000, 0).length).toBe(figureFrameTimes(1000, 1).length)
  })
})

describe('3D figure picture size', () => {
  it('keeps the aspect with the longer side 2400 and even sides', () => {
    expect(pictureSize(16 / 9)).toEqual({ width: 2400, height: 1350 })
    expect(pictureSize(0.5)).toEqual({ width: 1200, height: 2400 })
    const odd = pictureSize(1.37)
    expect(odd.width % 2).toBe(0)
    expect(odd.height % 2).toBe(0)
    expect(pictureSize(NaN)).toEqual({ width: 2400, height: 1350 })
  })
})
