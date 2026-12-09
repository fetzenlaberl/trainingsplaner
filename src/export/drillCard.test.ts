import { describe, expect, it } from 'vitest'
import { cardLayout, cardPage } from './drillCard'

describe('drill card', () => {
  it('has one A5 card or two cards on A4 landscape with a cutting line', () => {
    expect(cardPage('a5')).toMatchObject({ orientation: 'portrait', format: 'a5', cutX: null })
    const two = cardPage('a4x2')
    expect(two.frames).toHaveLength(2)
    expect(two.frames[1].x).toBe(148.5)
    expect(two.cutX).toBe(148.5)
  })

  it('keeps the picture in proportion, at most about 40 % of the card, and gives the rest to the text', () => {
    const frame = cardPage('a5').frames[0]
    // A wide field (105 × 68): the width limits it.
    const wide = cardLayout(frame, 1050, 680)
    expect(wide.image.width).toBeCloseTo(130)
    expect(wide.image.height / wide.image.width).toBeCloseTo(680 / 1050)
    // A tall field: the height limit applies and the picture is centered.
    const tall = cardLayout(frame, 680, 1050)
    expect(tall.image.height).toBeCloseTo(210 * 0.42)
    expect(tall.image.x + tall.image.width / 2).toBeCloseTo(74)
    expect(tall.text.y).toBeGreaterThan(tall.image.y + tall.image.height)
    expect(tall.text.y + tall.text.maxHeight).toBeCloseTo(201)
    // The second card on A4 sits in the right half.
    expect(cardLayout(cardPage('a4x2').frames[1], 1050, 680).title.x).toBeCloseTo(157.5)
  })
})
