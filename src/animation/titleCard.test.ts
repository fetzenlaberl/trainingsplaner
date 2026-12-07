import { describe, expect, it } from 'vitest'
import { cardShownIn, changeLook, newInfoCard, parseCardLook, titleCardShownIn, withCardLook } from './titleCard'
import type { TitleCard } from '../model/types'

const card: TitleCard = {
  kicker: 'Funktion',
  accent: '#38bdf8',
  cards: [{ id: 'a', heading: 'Ziel', body: 'Tiefe', accent: '#facc15' }],
}

describe('title and info cards', () => {
  it('are shown in all scenes, chosen scenes or not at all', () => {
    expect(cardShownIn({}, 3)).toBe(true)
    expect(cardShownIn({ scenes: [1, 3] }, 3)).toBe(true)
    expect(cardShownIn({ scenes: [1, 3] }, 2)).toBe(false)
    expect(cardShownIn({ hidden: true }, 1)).toBe(false)
    expect(titleCardShownIn(null, 1)).toBe(false)
    expect(titleCardShownIn(card, 1)).toBe(true)
  })

  it('keep place, size, turn and opacity in range; undefined goes back to the usual look', () => {
    const look = changeLook({}, { x: 2, y: -1, scale: 9, rotation: 270, opacity: 1.5 })
    expect(look).toEqual({ x: 0.98, y: -0.3, scale: 3, rotation: -90, opacity: 1 })
    expect(changeLook(look, { scale: undefined, x: undefined })).toEqual({ y: -0.3, rotation: -90, opacity: 1 })
  })

  it('change one card at a time', () => {
    const moved = withCardLook(card, 'a', { x: 0.5 })
    expect(moved.cards![0].x).toBe(0.5)
    expect(moved.x).toBeUndefined()
    expect(withCardLook(card, 'title', { rotation: 10 }).rotation).toBe(10)
  })

  it('read a stored look leniently', () => {
    expect(parseCardLook({ x: 0.2, scale: 'big', background: '#ffffff', text: 'red', scenes: [3, 1, 1, 0, 2.5], hidden: true })).toEqual({
      x: 0.2,
      background: '#ffffff',
      scenes: [1, 3],
      hidden: true,
    })
  })

  it('place new info cards below each other on the right', () => {
    const first = newInfoCard('x', [], '#fff000')
    const second = newInfoCard('y', [first], '#fff000')
    expect(first.x).toBeGreaterThan(0.5)
    expect(second.y!).toBeGreaterThan(first.y!)
  })
})
