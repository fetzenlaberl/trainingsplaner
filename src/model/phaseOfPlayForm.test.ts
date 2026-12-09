import { describe, expect, it } from 'vitest'
import { defaultPhaseOptions, phaseOfPlayDrill } from './phaseOfPlay'
import { changePhaseArea, clampTargetCount, gameFormLine, targetHasCount } from './phaseOfPlayForm'
import { fullText } from './phaseOfPlayTestText'

describe('Phase-of-Play dialog rules', () => {
  it('takes the starting values of the new part of the pitch but keeps both teams, labels and names', () => {
    const chosen = {
      ...defaultPhaseOptions('twoThirds'),
      title: 'Mein Aufbau',
      attack: { formation: '4-3-3', color: '#16a34a', players: 8 },
      defence: { formation: '5-3-2', color: '#111827', players: 6 },
      jokers: 2,
      jokerPlace: 'wide' as const,
      ballSide: 'right' as const,
      buildUp: 'box' as const,
      sequence: true,
      phases: 5,
      rules: ['twoTouch' as const],
      zones: 'lanes' as const,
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
    expect([next.title, next.jokers, next.jokerPlace, next.ballSide, next.buildUp, next.sequence, next.phases, next.rules, next.zones]).toEqual(['Mein Aufbau', 2, 'wide', 'right', 'box', true, 5, ['twoTouch'], 'lanes'])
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

  it('finds the game form line of the description', () => {
    const options = { ...defaultPhaseOptions('twoThirds'), jokers: 2 }
    options.attack = { ...options.attack, players: 8 }
    options.defence = { ...options.defence, players: 6 }
    const line = gameFormLine(fullText(phaseOfPlayDrill(options)))
    expect(line).toMatch(/^Spielform: 8 \+ TW gegen 6 plus 2 Joker/)
    expect(gameFormLine('nur Text')).toBe('')
  })
})
