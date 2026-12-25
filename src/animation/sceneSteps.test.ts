import { describe, expect, it } from 'vitest'
import type { Scene } from '../model/types'
import { locateTime } from './interpolate'
import { nextStop, previousStop } from './sceneSteps'

const scenes = [1000.1, 700.7, 333.3, 2000].map((durationMs, i) => ({ id: `${i}`, durationMs, items: [], lines: [], zones: [] }) as unknown as Scene)

describe('scene by scene', () => {
  it('stops exactly on every scene, forwards and back', () => {
    const seen = [0]
    let time = 0
    for (let next = nextStop(scenes, time); next !== null; next = nextStop(scenes, time)) {
      time = next
      seen.push(locateTime(scenes, time).index)
    }
    expect(seen).toEqual([0, 1, 2, 3])
    for (let previous = previousStop(scenes, time); previous !== null; previous = previousStop(scenes, time)) {
      time = previous
      seen.push(locateTime(scenes, time).index)
    }
    expect(seen).toEqual([0, 1, 2, 3, 2, 1, 0])
  })

  it('goes from the middle of a movement to its end or back to its start', () => {
    expect(nextStop(scenes, 1300)).toBeCloseTo(1700.8)
    expect(previousStop(scenes, 1300)).toBeCloseTo(1000.1)
  })
})
