import { describe, expect, it } from 'vitest'
import { spotStops, withAlpha, SPOT_TYPES } from './spotlight'
import { parseDrill, serializeDrill, emptyDrill } from '../model/serialize'

describe('spotlights', () => {
  it('fades from full strength in the middle to nothing at the edge', () => {
    const stops = spotStops(0.5)
    expect(stops[0]).toEqual([0, 0.5])
    expect(stops.at(-1)).toEqual([1, 0])
    for (let i = 1; i < stops.length; i++) expect(stops[i][1]).toBeLessThanOrEqual(stops[i - 1][1])
  })

  it('writes colors with alpha', () => {
    expect(withAlpha('#0b1220', 0.5)).toBe('rgba(11,18,32,0.5)')
    expect(withAlpha('red', 0.5)).toBe('red')
  })

  it('keeps spotlights of players and zones in the file, not of other items', () => {
    expect(SPOT_TYPES).toContain('player')
    const drill = emptyDrill()
    drill.scenes[0].items = [
      { id: 'p', type: 'player', x: 10, y: 10, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '9', name: '', highlight: false, spot: true },
      { id: 'c', type: 'cone', x: 12, y: 10, rotation: 0, size: 1, shape: 'circle', color: '#f97316', label: '', name: '', highlight: false, spot: true },
    ]
    drill.scenes[0].zones = [
      { id: 'z', shape: 'ellipse', x: 20, y: 20, width: 12, height: 10, rotation: 0, color: '#ffffff', fillColor: '#0b1220', fillOpacity: 0.5, dashed: false, label: 'FALLE', goals: 0, corners: null, spot: true },
    ]
    const back = parseDrill(serializeDrill(drill))
    expect(back.scenes[0].items.find((i) => i.id === 'p')?.spot).toBe(true)
    expect(back.scenes[0].items.find((i) => i.id === 'c')?.spot).toBeUndefined()
    expect(back.scenes[0].zones[0].spot).toBe(true)
  })
})
