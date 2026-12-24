import { describe, expect, it } from 'vitest'
import type { Item } from '../model/types'
import { hasOwnTail, isSign, signFoot, signLean, signLook } from './signs'

const item = (more: Partial<Item>): Item => ({ id: 'a', type: 'text', x: 10, y: 10, rotation: 0, size: 1, shape: 'circle', color: '#ffffff', label: 'Hallo', name: '', highlight: false, ...more })

describe('signs in the 3D figure view', () => {
  it('knows texts, text boxes, crests and pictures', () => {
    expect((['text', 'textbox', 'crest', 'image', 'player', 'cone'] as const).map((type) => isSign({ type }))).toEqual([true, true, true, true, false, false])
  })

  it('uses one picture for the same look, wherever it is', () => {
    const look = signLook(item({}))
    expect(signLook(item({ id: 'b', x: 50, rotation: 30, alpha: 0.4, tilt: 45 }))).toBe(look)
    for (const change of [{ label: 'Neu' }, { color: '#000000' }, { mono: true }, { textBand: '#ff0000' }, { type: 'textbox' }, { size: 3 }] as Partial<Item>[]) expect(signLook(item(change))).not.toBe(look)
  })

  it('draws a dragged tail in 3D only for a standing bubble', () => {
    const box = { tail: 's', tailTip: { x: 2, y: 5 } } as const
    expect(hasOwnTail(item({ type: 'textbox', box }))).toBe(true)
    expect(hasOwnTail(item({ type: 'textbox', box, flat: true }))).toBe(false)
    expect(hasOwnTail(item({ type: 'textbox', box: { tail: 's' } }))).toBe(false)
  })

  it('leans from facing the camera to lying on the grass', () => {
    expect(signLean(0.5)).toBeCloseTo(0.5)
    expect(signLean(0.5, 90)).toBeCloseTo(Math.PI / 2)
    expect(signLean(-0.2, 0)).toBe(0)
    expect(signLean(0, 45)).toBeCloseTo(Math.PI / 4)
  })

  it('finds the lowest corner, also of a turned sign', () => {
    const p = { x: -4, y: -1, width: 8, height: 2 }
    expect(signFoot(p, 0)).toBeCloseTo(1)
    expect(signFoot(p, 90)).toBeCloseTo(4)
    expect(signFoot(p, 180)).toBeCloseTo(1)
  })
})
