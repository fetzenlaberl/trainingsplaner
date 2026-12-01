import { describe, expect, it } from 'vitest'
import { defaultPhaseOptions, phaseOfPlayDrill } from './phaseOfPlay'
import { changePhaseArea, clampTargetCount, targetHasCount } from './phaseOfPlayForm'

describe('Phase-of-Play dialog rules', () => {
  it('takes the starting values of the new part of the pitch but keeps both teams, labels and names', () => {
    const chosen = {
      ...defaultPhaseOptions('twoThirds'),
      attack: { formation: '4-3-3', color: '#16a34a' },
      defence: { formation: '5-3-2', color: '#111827' },
      labels: 'numbers' as const,
      nameStyle: 'initials' as const,
      block: 'low' as const,
    }
    const next = changePhaseArea(chosen, 'finalThird')
    const defaults = defaultPhaseOptions('finalThird')
    expect(next.area).toBe('finalThird')
    expect([next.block, next.ballStart, next.target, next.counter]).toEqual([defaults.block, defaults.ballStart, defaults.target, defaults.counter])
    expect(next.attack).toBe(chosen.attack)
    expect(next.defence).toBe(chosen.defence)
    expect([next.labels, next.nameStyle]).toEqual(['numbers', 'initials'])
  })

  it('offers a number only for mini goals and cone goals, from 2 to 4', () => {
    expect(targetHasCount('miniGoals')).toBe(true)
    expect(targetHasCount('coneGoals')).toBe(true)
    expect(targetHasCount('goal')).toBe(false)
    expect(targetHasCount('endZone')).toBe(false)
    expect([clampTargetCount(1), clampTargetCount(3), clampTargetCount(7)]).toEqual([2, 3, 4])
  })

  it('builds a drill for every part of the pitch after switching to it', () => {
    let options = defaultPhaseOptions()
    for (const area of ['twoThirds', 'finalThird', 'attackHalf', 'full'] as const) {
      options = changePhaseArea(options, area)
      const drill = phaseOfPlayDrill(options)
      expect(drill.scenes).toHaveLength(1)
      expect(drill.scenes[0].items.filter((i) => i.type === 'player').length).toBeGreaterThan(10)
    }
  })
})
