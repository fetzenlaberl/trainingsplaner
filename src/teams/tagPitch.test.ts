import { describe, expect, it } from 'vitest'
import { clampPoint, inBox, pitchZone, placeText, screenDirection, toScreen, toStored } from './tagPitch'

describe('direction of play', () => {
  it('turns at half-time and again in extra time', () => {
    expect(screenDirection('right', 1)).toBe('right')
    expect(screenDirection('right', 2)).toBe('left')
    expect(screenDirection('left', 1)).toBe('left')
    expect(screenDirection('left', 2)).toBe('right')
    expect(screenDirection('right', 3)).toBe('right')
    expect(screenDirection('right', 4)).toBe('left')
  })
})

describe('screen and stored places', () => {
  const p = { x: 90, y: 10 }

  it('keeps the place when the own team plays to the right on screen', () => {
    expect(toStored(p, 'right', 1)).toEqual(p)
    expect(toStored(p, 'left', 2)).toEqual(p)
    expect(toStored(p, 'right', 3)).toEqual(p)
  })

  it('turns the pitch by 180° when the own team plays to the left', () => {
    // On screen near the left goal at the top = in front of the opponent's goal on our right wing.
    expect(toStored({ x: 15, y: 10 }, 'left', 1)).toEqual({ x: 90, y: 58 })
    expect(toStored({ x: 15, y: 10 }, 'right', 2)).toEqual({ x: 90, y: 58 })
    expect(toStored({ x: 15, y: 10 }, 'right', 4)).toEqual({ x: 90, y: 58 })
  })

  it('goes back to the same screen place for every half and direction', () => {
    for (const direction of ['right', 'left'] as const) {
      for (const half of [1, 2, 3, 4] as const) {
        expect(toScreen(toStored(p, direction, half), direction, half)).toEqual(p)
      }
    }
  })

  it('keeps places on the pitch and rounds to 10 cm', () => {
    expect(clampPoint({ x: -3, y: 70.04 })).toEqual({ x: 0, y: 68 })
    expect(toStored({ x: 52.567, y: 33.333 }, 'right', 1)).toEqual({ x: 52.6, y: 33.3 })
  })
})

describe('zones and penalty area', () => {
  it('finds thirds and channels from the view of the acting team', () => {
    expect(pitchZone({ x: 34.9, y: 22.6 }, 'own')).toEqual({ third: 'defence', channel: 'left' })
    expect(pitchZone({ x: 35, y: 22.67 }, 'own')).toEqual({ third: 'middle', channel: 'centre' })
    expect(pitchZone({ x: 70, y: 45.34 }, 'own')).toEqual({ third: 'attack', channel: 'right' })
    // The opponent attacks to the left: near our goal is their attacking third, our top is their right.
    expect(pitchZone({ x: 5, y: 5 }, 'opponent')).toEqual({ third: 'attack', channel: 'right' })
  })

  it('counts the lines of the penalty area as inside', () => {
    expect(inBox({ x: 88.5, y: 34 }, 'own')).toBe(true)
    expect(inBox({ x: 88.4, y: 34 }, 'own')).toBe(false)
    expect(inBox({ x: 100, y: 13.84 }, 'own')).toBe(true)
    expect(inBox({ x: 100, y: 13.8 }, 'own')).toBe(false)
    expect(inBox({ x: 100, y: 54.16 }, 'own')).toBe(true)
    expect(inBox({ x: 100, y: 54.2 }, 'own')).toBe(false)
    expect(inBox({ x: 10, y: 34 }, 'opponent')).toBe(true)
    expect(inBox({ x: 10, y: 34 }, 'own')).toBe(false)
  })

  it('describes the place, for shots with the penalty area', () => {
    expect(placeText({ side: 'own', action: 'shot', x: 95, y: 30 })).toBe('Angriff zentral · Strafraum')
    expect(placeText({ side: 'own', action: 'shot', x: 80, y: 30 })).toBe('Angriff zentral · außerhalb')
    expect(placeText({ side: 'own', action: 'duel', x: 50, y: 60 })).toBe('Mitte rechts')
    expect(placeText({ side: 'own', action: 'duel' })).toBe('')
  })
})
