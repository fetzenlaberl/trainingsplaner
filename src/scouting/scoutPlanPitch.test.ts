import { describe, expect, it } from 'vitest'
import { createScout } from './scout'
import { occupancyOf, pitchSpots } from './scoutPlanPitch'

describe('scoutPlanPitch', () => {
  it('rates the occupancy', () => {
    expect(occupancyOf('IV', 0)).toBe('empty')
    expect(occupancyOf('IV', 2)).toBe('thin')
    expect(occupancyOf('LV', 1)).toBe('ok')
  })
  it('lists candidates per exact position and skips dropped ones', () => {
    const a = { ...createScout('a', 1), positions: ['ST' as const] }
    const b = { ...createScout('b', 1), positions: ['ST' as const], status: 'dropped' as const }
    const c = { ...createScout('c', 1), positions: ['LA' as const] }
    const spots = pitchSpots(null, [a, b, c], {})
    expect(spots.find((s) => s.position === 'ST')!.candidates.map((x) => x.player.id)).toEqual(['a'])
    expect(spots.find((s) => s.position === 'LA')!.candidates).toHaveLength(1)
    expect(spots.find((s) => s.position === 'TW')!.occupancy).toBe('empty')
  })
})
