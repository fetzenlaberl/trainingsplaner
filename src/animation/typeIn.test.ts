import { describe, expect, it } from 'vitest'
import type { Item, Scene } from '../model/types'
import { parseDrill, serializeDrill } from '../model/serialize'
import { templateDrill } from '../model/templates'
import { frameAt, interpolateScenes } from './interpolate'
import { blockRows, canTypeIn, revealRows, typeInProgress } from './typeIn'

function text(id: string, label: string, typeIn = true): Item {
  return { id, type: 'textbox', x: 0, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#fff', label, name: '', highlight: false, ...(typeIn ? { typeIn: true as const } : {}) }
}

function scene(items: Item[]): Scene {
  return { durationMs: 1000, items, lines: [], zones: [] }
}

describe('type in (AB4)', () => {
  it('only for texts and text boxes', () => {
    expect(canTypeIn('text')).toBe(true)
    expect(canTypeIn('textbox')).toBe(true)
    expect(canTypeIn('player')).toBe(false)
  })

  it('reveals rows one after the other in steps', () => {
    const rows = blockRows(0, 0, 10, 2, 2)
    expect(rows).toEqual([
      { x: 0, y: 0, w: 10, h: 1 },
      { x: 0, y: 1, w: 10, h: 1 },
    ])
    expect(revealRows(rows, 0, 0.5)).toEqual([])
    expect(revealRows(rows, 0.25, 0.5)).toEqual([{ x: 0, y: 0, w: 5, h: 1 }])
    expect(revealRows(rows, 0.74, 1)).toEqual([
      { x: 0, y: 0, w: 10, h: 1 },
      { x: 0, y: 1, w: 4, h: 1 },
    ])
    expect(typeInProgress(0.375)).toBeCloseTo(0.5)
    expect(typeInProgress(0.9)).toBe(1)
  })

  it('types a new text box, and a text that changes', () => {
    const from = scene([text('a', 'Alt')])
    const to = scene([text('a', 'Neu'), text('b', 'Hallo'), text('c', 'Ohne', false)])
    const frame = interpolateScenes(from, to, 0.3)
    const a = frame.find((i) => i.id === 'a')!
    expect(a.label).toBe('Neu')
    expect(a.typed).toBeCloseTo(0.4)
    const b = frame.find((i) => i.id === 'b')!
    expect(b.typed).toBeCloseTo(0.4)
    expect(b.opacity).toBe(1)
    const c = frame.find((i) => i.id === 'c')!
    expect(c.typed).toBeUndefined()
    expect(c.opacity).toBeCloseTo(0.3)
  })

  it('types texts of the first scene at the start, and not later', () => {
    const scenes = [scene([text('a', 'Start')]), scene([text('a', 'Start')])]
    expect(frameAt(scenes, 300).items[0].typed).toBeCloseTo(0.4)
    expect(frameAt(scenes, 1500).items[0].typed).toBeUndefined()
  })

  it('keeps typeIn when saving and loading', () => {
    const drill = templateDrill('perspective')
    drill.scenes[0].items.push(text('t', 'Tipp'))
    const loaded = parseDrill(serializeDrill(drill))
    expect(loaded.scenes[0].items.find((i) => i.id === 't')?.typeIn).toBe(true)
  })
})
