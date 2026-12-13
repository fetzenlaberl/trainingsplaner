import { describe, expect, it } from 'vitest'
import type { Item, Scene } from './types'
import { showcaseLook } from './showcase'
import { templateDrill } from './templates'

function item(id: string, type: Item['type'], extra: Partial<Item> = {}): Item {
  return { id, type, x: 0, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: '', name: '', highlight: false, ...extra }
}

describe('showcase look (AB5)', () => {
  it('lays players, texts and labels on the grass and lights highlighted players', () => {
    const drill = templateDrill('perspective')
    const scene: Scene = {
      durationMs: 1000,
      lines: [],
      zones: [],
      items: [
        item('p', 'player', { highlight: true }),
        item('q', 'player'),
        item('t', 'text'),
        item('l', 'textbox', { box: { shape: 'label' } }),
        item('b', 'textbox'),
        item('c', 'cone'),
      ],
    }
    const { pitch, scenes } = showcaseLook({ ...drill.pitch, color: 'green' as typeof drill.pitch.color }, [scene])
    expect(pitch.color).toBe('grassPro')
    const by = (id: string) => scenes[0].items.find((i) => i.id === id)!
    expect(by('p')).toMatchObject({ flat: true, spot: true })
    expect(by('q').flat).toBe(true)
    expect(by('q').spot).toBeUndefined()
    expect(by('t').textFlat).toBe(true)
    expect(by('l')).toMatchObject({ flat: true, typeIn: true })
    expect(by('b').flat).toBeUndefined()
    expect(by('c').flat).toBeUndefined()
  })

  it('keeps a stadium grass variant that was already chosen', () => {
    const drill = templateDrill('perspective')
    const { pitch } = showcaseLook({ ...drill.pitch, color: 'grassProCheck' as typeof drill.pitch.color }, [])
    expect(pitch.color).toBe('grassProCheck')
  })
})
